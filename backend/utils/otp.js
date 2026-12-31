import crypto from 'crypto';
import redis from '../config/redis.js';

const getTtlSeconds = () => {
    const parsed = Number.parseInt(process.env.OTP_TTL_SECONDS || '300', 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 300;
};

const getMaxAttempts = () => {
    const parsed = Number.parseInt(process.env.OTP_MAX_ATTEMPTS || '5', 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 5;
};

const getResendCooldownSeconds = () => {
    const parsed = Number.parseInt(process.env.OTP_RESEND_COOLDOWN_SECONDS || '60', 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 60;
};

const getOtpSecret = () => {
    const secret = process.env.OTP_SECRET || process.env.JWT_SECRET;
    if (!secret) {
        throw new Error('OTP_SECRET or JWT_SECRET must be configured');
    }
    return secret;
};

const challengeKey = (challengeToken) => `otp:challenge:${challengeToken}`;
const cooldownKey = (userId) => `otp:cooldown:${userId}`;

const generateCode = () => crypto.randomInt(100000, 1000000).toString();
const generateChallengeToken = () => crypto.randomBytes(32).toString('hex');

const hashCode = (challengeToken, code) =>
    crypto
        .createHmac('sha256', getOtpSecret())
        .update(`${challengeToken}:${code}`)
        .digest('hex');

const safeCompareHex = (a, b) => {
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
        return false;
    }
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
};

export const maskEmail = (email = '') => {
    const [local, domain] = String(email).split('@');
    if (!local || !domain) return '***';
    const visible = local.length <= 2 ? local[0] : local.slice(0, 2);
    return `${visible}${'*'.repeat(Math.max(local.length - visible.length, 2))}@${domain}`;
};

export const getEmail2FADecision = (user) => {
    const envFlag = String(process.env.EMAIL_2FA_ENABLED ?? '').trim().toLowerCase();
    if (envFlag === 'true' || envFlag === '1' || envFlag === 'yes') {
        return { enabled: true, reason: `env EMAIL_2FA_ENABLED=${envFlag}` };
    }
    if (envFlag === 'false' || envFlag === '0' || envFlag === 'no') {
        return { enabled: false, reason: `env EMAIL_2FA_ENABLED=${envFlag}` };
    }
    if (user?.two_factor_enabled === true) {
        return { enabled: true, reason: 'user.two_factor_enabled=true' };
    }
    return {
        enabled: false,
        reason: envFlag
            ? `unrecognized EMAIL_2FA_ENABLED=${envFlag}`
            : 'EMAIL_2FA_ENABLED is unset and user.two_factor_enabled is not enabled',
    };
};

export const isEmail2FAEnabled = (user) => getEmail2FADecision(user).enabled;

export const discardOtpChallenge = async (challengeToken, userId) => {
    if (challengeToken) {
        await redis.del(challengeKey(challengeToken));
    }
    if (userId !== undefined && userId !== null) {
        await redis.del(cooldownKey(userId));
    }
};

export const createOtpChallenge = async (user) => {
    const ttlSeconds = getTtlSeconds();
    const maxAttempts = getMaxAttempts();
    const resendAfter = getResendCooldownSeconds();
    const challengeToken = generateChallengeToken();
    const code = generateCode();
    const codeHash = hashCode(challengeToken, code);

    const record = {
        userId: user.id,
        email: user.email,
        name: [user.first_name, user.last_name].filter(Boolean).join(' ') || user.email,
        codeHash,
        attempts: 0,
        maxAttempts,
        createdAt: Date.now(),
    };

    await redis.setEx(challengeKey(challengeToken), ttlSeconds, JSON.stringify(record));
    if (resendAfter > 0) {
        await redis.setEx(cooldownKey(user.id), resendAfter, '1');
    }

    return {
        challengeToken,
        code,
        expiresIn: ttlSeconds,
        resendAfter,
        maskedEmail: maskEmail(user.email),
    };
};

export const resendOtpChallenge = async (challengeToken) => {
    if (!challengeToken || typeof challengeToken !== 'string') {
        const error = new Error('Challenge token is required');
        error.status = 400;
        throw error;
    }

    const key = challengeKey(challengeToken);
    const raw = await redis.get(key);
    if (!raw) {
        const error = new Error('Verification session expired. Please sign in again.');
        error.status = 401;
        throw error;
    }

    const record = JSON.parse(raw);
    const remainingCooldown = await redis.ttl(cooldownKey(record.userId));
    if (remainingCooldown > 0) {
        const error = new Error(`Please wait ${remainingCooldown}s before requesting a new code.`);
        error.status = 429;
        error.retryAfter = remainingCooldown;
        throw error;
    }

    const ttlSeconds = getTtlSeconds();
    const resendAfter = getResendCooldownSeconds();
    const code = generateCode();
    record.codeHash = hashCode(challengeToken, code);
    record.attempts = 0;
    record.maxAttempts = getMaxAttempts();

    await redis.setEx(key, ttlSeconds, JSON.stringify(record));
    if (resendAfter > 0) {
        await redis.setEx(cooldownKey(record.userId), resendAfter, '1');
    }

    return {
        challengeToken,
        code,
        userId: record.userId,
        email: record.email,
        name: record.name,
        expiresIn: ttlSeconds,
        resendAfter,
        maskedEmail: maskEmail(record.email),
    };
};

export const verifyOtpChallenge = async (challengeToken, code) => {
    if (!challengeToken || typeof challengeToken !== 'string') {
        const error = new Error('Challenge token is required');
        error.status = 400;
        throw error;
    }

    const normalizedCode = String(code ?? '').trim();
    if (!/^\d{6}$/.test(normalizedCode)) {
        const error = new Error('Please enter a valid 6-digit verification code.');
        error.status = 400;
        throw error;
    }

    const key = challengeKey(challengeToken);
    const raw = await redis.get(key);
    if (!raw) {
        const error = new Error('Verification code expired or invalid. Please sign in again.');
        error.status = 401;
        throw error;
    }

    const record = JSON.parse(raw);
    const expectedHash = hashCode(challengeToken, normalizedCode);

    if (!safeCompareHex(record.codeHash, expectedHash)) {
        record.attempts = (record.attempts || 0) + 1;
        const maxAttempts = record.maxAttempts || getMaxAttempts();
        if (record.attempts >= maxAttempts) {
            await redis.del(key);
            await redis.del(cooldownKey(record.userId));
            const error = new Error('Too many incorrect attempts. Please sign in again.');
            error.status = 429;
            throw error;
        }

        const remainingTtl = await redis.ttl(key);
        const nextTtl = remainingTtl > 0 ? remainingTtl : getTtlSeconds();
        await redis.setEx(key, nextTtl, JSON.stringify(record));

        const remainingAttempts = maxAttempts - record.attempts;
        const error = new Error(
            `Incorrect verification code. ${remainingAttempts} attempt${remainingAttempts === 1 ? '' : 's'} remaining.`
        );
        error.status = 401;
        error.remainingAttempts = remainingAttempts;
        throw error;
    }

    // Consume OTP challenge atomically-ish on success so it cannot be reused
    await redis.del(key);
    await redis.del(cooldownKey(record.userId));

    return {
        userId: record.userId,
        email: record.email,
    };
};
