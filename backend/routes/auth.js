import express from 'express';
import passport from 'passport';
import dotenv from 'dotenv';
import { OAuth2Client } from 'google-auth-library';
import { generateToken } from '../utils/jwt.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { sendOtpEmail } from '../utils/email.js';
import {
    getEmail2FADecision,
    createOtpChallenge,
    discardOtpChallenge,
    resendOtpChallenge,
    verifyOtpChallenge,
} from '../utils/otp.js';
import { VALID_ROLES, isValidRole, resolveAllowlistedRole } from '../utils/roles.js';
import cacheManager from '../utils/cache.js';
import pool from '../config/database.js';

dotenv.config();

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const router = express.Router();

const USER_COLUMNS = 'id, google_id, email, first_name, last_name, profile_picture, role';

const formatUser = (row) => ({
    ...row,
    name: [row.first_name, row.last_name].filter(Boolean).join(' ') || row.email,
});

const upsertGoogleUser = async ({ googleId, email, firstName, lastName, profilePicture }) => {
    const allowlistedRole = resolveAllowlistedRole(email);
    const initialRole = allowlistedRole || 'student';

    const existingByGoogleId = await pool.query(
        `SELECT ${USER_COLUMNS} FROM users WHERE google_id = $1`,
        [googleId]
    );

    if (existingByGoogleId.rows.length > 0) {
        const current = existingByGoogleId.rows[0];
        const nextRole = allowlistedRole || current.role;
        const updated = await pool.query(
            `UPDATE users
             SET first_name = COALESCE($1, first_name),
                 last_name = COALESCE($2, last_name),
                 profile_picture = COALESCE($3, profile_picture),
                 role = $4,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $5
             RETURNING ${USER_COLUMNS}`,
            [firstName || null, lastName || null, profilePicture || null, nextRole, current.id]
        );
        return updated.rows[0];
    }

    const upserted = await pool.query(
        `INSERT INTO users (google_id, email, first_name, last_name, profile_picture, role)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (email) DO UPDATE SET
             google_id = COALESCE(users.google_id, EXCLUDED.google_id),
             first_name = COALESCE(EXCLUDED.first_name, users.first_name),
             last_name = COALESCE(EXCLUDED.last_name, users.last_name),
             profile_picture = COALESCE(EXCLUDED.profile_picture, users.profile_picture),
             role = COALESCE($7, users.role),
             updated_at = CURRENT_TIMESTAMP
         RETURNING ${USER_COLUMNS}`,
        [googleId, email, firstName || null, lastName || null, profilePicture || null, initialRole, allowlistedRole]
    );
    return upserted.rows[0];
};

router.post('/google-verify', async (req, res) => {
    const { token } = req.body || {};

    if (!token || typeof token !== 'string') {
        return res.status(400).json({ message: 'Google ID token is required' });
    }

    if (!process.env.GOOGLE_CLIENT_ID) {
        console.error('[auth] GOOGLE_CLIENT_ID is not configured on the backend');
        return res.status(500).json({ message: 'Server Google OAuth configuration is missing' });
    }

    let payload;
    try {
        const ticket = await client.verifyIdToken({
            idToken: token,
            audience: process.env.GOOGLE_CLIENT_ID,
        });
        payload = ticket.getPayload();
    } catch (error) {
        console.error('[auth] Google ID token verification failed:', error.message);
        return res.status(401).json({ message: 'Invalid or expired Google token' });
    }

    if (!payload?.sub || !payload?.email) {
        return res.status(401).json({ message: 'Google account payload is missing required fields' });
    }

    if (payload.email_verified === false) {
        return res.status(401).json({ message: 'Google email address is not verified' });
    }

    try {
        const dbUser = await upsertGoogleUser({
            googleId: payload.sub,
            email: payload.email,
            firstName: payload.given_name,
            lastName: payload.family_name,
            profilePicture: payload.picture,
        });

        const otpDecision = getEmail2FADecision(dbUser);
        if (otpDecision.enabled) {
            const challenge = await createOtpChallenge(dbUser);
            const ttlMinutes = Math.max(1, Math.round(challenge.expiresIn / 60));
            const emailResult = await sendOtpEmail(
                dbUser.email,
                dbUser.first_name || payload.given_name,
                challenge.code,
                ttlMinutes
            );

            if (!emailResult?.ok) {
                await discardOtpChallenge(challenge.challengeToken, dbUser.id).catch(() => {});
                return res.status(502).json({
                    message: 'Failed to send verification code email. Please check SMTP configuration and try again.',
                    code: emailResult?.code || 'SMTP_SEND_FAILED',
                    ...(emailResult?.devNote ? { devNote: emailResult.devNote } : {}),
                });
            }

            console.log(
                `[auth] 2FA triggered (reason=${otpDecision.reason}) for user id=${dbUser.id} to ${challenge.maskedEmail} (expires in ${challenge.expiresIn}s)`
            );
            return res.json({
                requiresOtp: true,
                challengeToken: challenge.challengeToken,
                expiresIn: challenge.expiresIn,
                resendAfter: challenge.resendAfter,
                maskedEmail: challenge.maskedEmail,
            });
        }

        const userToken = generateToken(dbUser);
        console.log(
            `[auth] 2FA skipped (reason=${otpDecision.reason}) for user id=${dbUser.id} email=${dbUser.email} role=${dbUser.role}`
        );
        return res.json({ token: userToken, user: formatUser(dbUser) });
    } catch (error) {
        console.error('[auth] Failed to sign in Google user:', error.message);
        return res.status(500).json({ message: 'Server error while signing in' });
    }
});

// Verify 6-digit email OTP and complete sign-in
router.post('/verify-otp', async (req, res) => {
    const { challengeToken, code } = req.body || {};

    try {
        const verified = await verifyOtpChallenge(challengeToken, code);
        const result = await pool.query(
            `SELECT ${USER_COLUMNS} FROM users WHERE id = $1`,
            [verified.userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'User account not found' });
        }

        const dbUser = result.rows[0];
        const userToken = generateToken(dbUser);
        console.log(`[auth] verify-otp succeeded for user id=${dbUser.id} email=${dbUser.email} role=${dbUser.role}`);
        return res.json({ token: userToken, user: formatUser(dbUser) });
    } catch (error) {
        const status = error.status || 500;
        if (status >= 500) {
            console.error('[auth] verify-otp error:', error.message);
        }
        return res.status(status).json({
            message: status >= 500 ? 'Failed to verify code' : error.message,
            ...(typeof error.remainingAttempts === 'number'
                ? { remainingAttempts: error.remainingAttempts }
                : {}),
        });
    }
});

// Resend 6-digit email OTP (enforces Redis cooldown)
router.post('/resend-otp', async (req, res) => {
    const { challengeToken } = req.body || {};

    try {
        const challenge = await resendOtpChallenge(challengeToken);
        const ttlMinutes = Math.max(1, Math.round(challenge.expiresIn / 60));
        const emailResult = await sendOtpEmail(
            challenge.email,
            challenge.name,
            challenge.code,
            ttlMinutes
        );

        if (!emailResult?.ok) {
            return res.status(502).json({
                message: 'Failed to resend verification email. Please try again shortly.',
                code: emailResult?.code || 'SMTP_SEND_FAILED',
                ...(emailResult?.devNote ? { devNote: emailResult.devNote } : {}),
            });
        }

        console.log(
            `[auth] OTP challenge resent to ${challenge.maskedEmail} (expires in ${challenge.expiresIn}s)`
        );
        return res.json({
            challengeToken: challenge.challengeToken,
            expiresIn: challenge.expiresIn,
            resendAfter: challenge.resendAfter,
            maskedEmail: challenge.maskedEmail,
        });
    } catch (error) {
        const status = error.status || 500;
        if (status >= 500) {
            console.error('[auth] resend-otp error:', error.message);
        }
        return res.status(status).json({
            message: status >= 500 ? 'Failed to resend verification code' : error.message,
            ...(typeof error.retryAfter === 'number' ? { retryAfter: error.retryAfter } : {}),
        });
    }
});

// Google OAuth routes (Passport redirect flow)
router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'], session: false }));

router.get(
    '/google/callback',
    passport.authenticate('google', {
        session: false,
        failureRedirect: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/login?error=oauth_failed`,
    }),
    (req, res) => {
        const token = generateToken(req.user);
        const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
        res.redirect(`${frontendUrl}/dashboard?token=${token}`);
    }
);

// Get current user (JWT-authenticated)
router.get('/me', authenticateToken, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT ${USER_COLUMNS} FROM users WHERE id = $1`,
            [req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'User not found' });
        }

        return res.json(formatUser(result.rows[0]));
    } catch (error) {
        console.error('[auth] Failed to fetch current user:', error.message);
        return res.status(500).json({ message: 'Failed to load user profile' });
    }
});

// Logout
router.post('/logout', (req, res) => {
    if (req.session && typeof req.logout === 'function') {
        return req.logout((err) => {
            if (err) {
                return res.status(500).json({ message: 'Logout failed' });
            }
            return res.json({ message: 'Logged out successfully' });
        });
    }
    return res.json({ message: 'Logged out successfully' });
});

// Admin-only: list users for role management
router.get('/users', authenticateToken, authorizeRole('admin'), async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id, email, first_name, last_name, role, created_at
             FROM users
             ORDER BY id ASC`
        );
        return res.json(result.rows.map(formatUser));
    } catch (error) {
        console.error('[auth] Failed to list users:', error.message);
        return res.status(500).json({ message: 'Failed to list users' });
    }
});

// Admin-only: update a user's role (takes effect immediately via DB hydration in authenticateToken)
router.patch('/users/:id/role', authenticateToken, authorizeRole('admin'), async (req, res) => {
    try {
        if (!/^\d+$/.test(String(req.params.id))) {
            return res.status(400).json({ message: 'Invalid user ID' });
        }

        const targetId = Number(req.params.id);
        const nextRole = String(req.body?.role || '').trim().toLowerCase();

        if (!isValidRole(nextRole)) {
            return res.status(400).json({
                message: `Invalid role. Allowed roles: ${VALID_ROLES.join(', ')}`,
            });
        }

        if (targetId === req.user.id && nextRole !== 'admin') {
            return res.status(400).json({
                message: 'Admins cannot remove their own admin role via this endpoint',
            });
        }

        const result = await pool.query(
            `UPDATE users
             SET role = $1, updated_at = CURRENT_TIMESTAMP
             WHERE id = $2
             RETURNING ${USER_COLUMNS}`,
            [nextRole, targetId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'User not found' });
        }

        await cacheManager.invalidateUserCache(targetId);
        console.log(
            `[auth] Role updated by admin id=${req.user.id}: user id=${targetId} -> role=${nextRole}`
        );
        return res.json({ user: formatUser(result.rows[0]) });
    } catch (error) {
        console.error('[auth] Failed to update user role:', error.message);
        return res.status(500).json({ message: 'Failed to update user role' });
    }
});

// Get user by ID
router.get('/user/:id', async (req, res) => {
    try {
        const result = await pool.query('SELECT id, email, first_name, last_name, profile_picture, role FROM users WHERE id = $1', [req.params.id]);
        
        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'User not found' });
        }
        
        res.json(result.rows[0]);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

export default router;
