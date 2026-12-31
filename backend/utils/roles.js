export const VALID_ROLES = ['student', 'instructor', 'admin'];

const parseCsvList = (value = '') =>
    String(value)
        .split(',')
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean);

/**
 * Resolves an optional server-side allowlisted role for a verified email.
 * Returns null if the email is not explicitly allowlisted so sign-in defaults to 'student'.
 */
export const resolveAllowlistedRole = (email) => {
    const normalized = String(email || '').trim().toLowerCase();
    if (!normalized || !normalized.includes('@')) return null;

    const adminEmails = parseCsvList(process.env.ADMIN_EMAILS);
    if (adminEmails.includes(normalized)) {
        return 'admin';
    }

    const instructorEmails = parseCsvList(process.env.INSTRUCTOR_EMAILS);
    if (instructorEmails.includes(normalized)) {
        return 'instructor';
    }

    const domain = normalized.split('@')[1];
    const instructorDomains = parseCsvList(process.env.INSTRUCTOR_DOMAINS).map((d) =>
        d.replace(/^@+/, '')
    );
    if (domain && instructorDomains.includes(domain)) {
        return 'instructor';
    }

    return null;
};

export const isValidRole = (role) => VALID_ROLES.includes(String(role || '').trim().toLowerCase());
