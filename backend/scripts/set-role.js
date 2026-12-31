import 'dotenv/config';
import pool from '../config/database.js';
import { VALID_ROLES, isValidRole } from '../utils/roles.js';

const [, , emailArg, roleArg] = process.argv;

const printUsage = () => {
    console.log(`Usage: npm run set-role -- <email> <${VALID_ROLES.join('|')}>`);
};

if (!emailArg || !roleArg) {
    printUsage();
    process.exit(1);
}

const email = String(emailArg).trim().toLowerCase();
const role = String(roleArg).trim().toLowerCase();

if (!isValidRole(role)) {
    console.error(`Invalid role "${roleArg}". Allowed roles: ${VALID_ROLES.join(', ')}`);
    process.exit(1);
}

try {
    const result = await pool.query(
        `UPDATE users
         SET role = $1, updated_at = CURRENT_TIMESTAMP
         WHERE LOWER(email) = $2
         RETURNING id, email, first_name, last_name, role`,
        [role, email]
    );

    if (result.rows.length === 0) {
        console.error(`No user found with email "${email}". Sign in once with Google first so the account exists.`);
        process.exit(1);
    }

    const updated = result.rows[0];
    console.log(`✓ Updated user id=${updated.id} email=${updated.email} -> role=${updated.role}`);
    console.log('Changes apply immediately on the next API request (refresh browser or click "Refresh access").');
} catch (error) {
    console.error('✗ Failed to update role:', error.message);
    process.exit(1);
} finally {
    await pool.end();
}
