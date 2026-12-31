import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

const parseSmtpSettings = () => {
    const host = String(process.env.SMTP_HOST || '').trim();
    const port = Number(process.env.SMTP_PORT) || 587;
    const user = String(process.env.SMTP_USER || '').trim();
    const pass = String(process.env.SMTP_PASS || '').trim();
    const secure = port === 465;
    const requireTLS = port === 587;
    const from = String(process.env.SMTP_FROM || user || '').trim();

    return { host, port, user, pass, secure, requireTLS, from };
};

const createTransporter = () => {
    const { host, port, user, pass, secure, requireTLS } = parseSmtpSettings();
    return nodemailer.createTransport({
        host,
        port,
        secure,
        requireTLS,
        auth: user && pass ? { user, pass } : undefined,
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
    });
};

const transporter = createTransporter();

const maskEmailAddress = (email = '') => {
    const [local, domain] = String(email).split('@');
    if (!local || !domain) return '(unset)';
    const visible = local.length <= 2 ? local[0] : local.slice(0, 2);
    return `${visible}***@${domain}`;
};

const isDev = () => process.env.NODE_ENV !== 'production';

const buildSafeDevNote = (error, settings) => {
    if (!isDev()) return undefined;
    const code = error?.code || error?.responseCode || 'UNKNOWN';
    const target = `${settings.host || '(no host)'}:${settings.port} (${settings.secure ? 'SSL/TLS' : settings.requireTLS ? 'STARTTLS' : 'plain'})`;

    if (code === 'SMTP_NOT_CONFIGURED') {
        return `Set SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS in backend/.env.`;
    }
    if (code === 'EAUTH' || Number(error?.responseCode) === 535) {
        return `SMTP authentication failed against ${target}. For Gmail, enable 2-Step Verification and use a 16-character App Password (no spaces).`;
    }
    if (code === 'ETIMEDOUT' || code === 'ECONNECTION' || code === 'ESOCKET' || code === 'ENOTFOUND') {
        return `Could not connect to SMTP server ${target}. Check host, port (587 STARTTLS vs 465 SSL), firewall, or network access.`;
    }
    return `SMTP error (${code}) talking to ${target}. Check backend console logs for details.`;
};

export const getSmtpConfigSummary = () => {
    const settings = parseSmtpSettings();
    const configured = Boolean(settings.host && settings.user && settings.pass);
    const raw2fa = process.env.EMAIL_2FA_ENABLED;
    return {
        configured,
        host: settings.host || '(unset)',
        port: settings.port,
        tlsMode: settings.secure ? 'SSL/TLS (465)' : settings.requireTLS ? 'STARTTLS (587)' : 'plain',
        userMasked: maskEmailAddress(settings.user),
        passConfigured: Boolean(settings.pass),
        passLength: settings.pass.length,
        email2faEnv: raw2fa === undefined ? '(unset — defaults to user toggle/off)' : String(raw2fa).trim(),
    };
};

export const verifySmtpConfig = async () => {
    const summary = getSmtpConfigSummary();
    console.log(
        `[smtp] config host=${summary.host} port=${summary.port} tls=${summary.tlsMode} user=${summary.userMasked} passSet=${summary.passConfigured} passLen=${summary.passLength} EMAIL_2FA_ENABLED=${summary.email2faEnv}`
    );

    if (!summary.configured) {
        console.warn('[smtp] ⚠ SMTP is incomplete (missing SMTP_HOST, SMTP_USER, or SMTP_PASS). Email OTP delivery will fail until configured.');
        return { ok: false, code: 'SMTP_NOT_CONFIGURED' };
    }

    const settings = parseSmtpSettings();
    try {
        await transporter.verify();
        console.log('[smtp] ✓ SMTP connection & authentication verified');
        return { ok: true };
    } catch (error) {
        const code = error?.code || String(error?.responseCode || 'SMTP_VERIFY_FAILED');
        const note = buildSafeDevNote(error, settings);
        console.error(`[smtp] ✗ SMTP verify failed (${code}): ${error.message}`);
        if (note) {
            console.error(`[smtp]   hint: ${note}`);
        }
        return { ok: false, code, error: error.message, devNote: note };
    }
};

export const sendEmail = async (to, subject, html) => {
    const settings = parseSmtpSettings();
    if (!settings.host || !settings.user || !settings.pass) {
        const error = { code: 'SMTP_NOT_CONFIGURED', message: 'SMTP credentials are not configured.' };
        const devNote = buildSafeDevNote(error, settings);
        console.error(`[smtp] Send skipped (${error.code}): ${error.message}`);
        return { ok: false, code: error.code, error: error.message, devNote };
    }

    try {
        const info = await transporter.sendMail({
            from: settings.from,
            to,
            subject,
            html,
        });
        return { ok: true, messageId: info?.messageId };
    } catch (error) {
        const code = error?.code || String(error?.responseCode || 'SMTP_SEND_FAILED');
        const devNote = buildSafeDevNote(error, settings);
        console.error(`[smtp] Email send error (${code}) to ${maskEmailAddress(to)}: ${error.message}`);
        if (devNote) {
            console.error(`[smtp]   hint: ${devNote}`);
        }
        return { ok: false, code, error: error.message, devNote };
    }
};

export const sendOtpEmail = async (to, name, code, ttlMinutes = 5) => {
    const safeName = name ? String(name).replace(/[<>]/g, '') : 'there';
    const html = `
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px;">
            <h2 style="color: #1f2937; margin-top: 0;">Your Classroom verification code</h2>
            <p style="color: #4b5563;">Hi ${safeName},</p>
            <p style="color: #4b5563;">Use the 6-digit code below to finish signing in to Classroom. It expires in <strong>${ttlMinutes} minutes</strong>.</p>
            <div style="margin: 24px 0; padding: 16px; text-align: center; background: #eff6ff; border-radius: 8px; letter-spacing: 8px; font-size: 32px; font-weight: 700; color: #1d4ed8;">
                ${code}
            </div>
            <p style="color: #6b7280; font-size: 13px;">If you did not request this sign-in, you can safely ignore this email.</p>
        </div>
    `;
    return sendEmail(to, 'Classroom Sign-In Verification Code', html);
};

export const sendAssignmentNotification = async (studentEmail, studentName, assignmentTitle, courseCode) => {
    const html = `
        <h2>New Assignment: ${assignmentTitle}</h2>
        <p>Hi ${studentName},</p>
        <p>A new assignment has been posted in <strong>${courseCode}</strong>.</p>
        <p>Please log in to your Classroom account to view the details and submit your work.</p>
    `;
    return sendEmail(studentEmail, `New Assignment: ${assignmentTitle}`, html);
};

export const sendSubmissionGradedNotification = async (studentEmail, studentName, assignmentTitle, grade) => {
    const html = `
        <h2>Assignment Graded</h2>
        <p>Hi ${studentName},</p>
        <p>Your submission for <strong>${assignmentTitle}</strong> has been graded.</p>
        <p><strong>Grade: ${grade}</strong></p>
        <p>Please log in to your Classroom account to view feedback.</p>
    `;
    return sendEmail(studentEmail, `Assignment Graded: ${assignmentTitle}`, html);
};
