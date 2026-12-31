import pool from '../config/database.js';
import { verifyToken } from '../utils/jwt.js';

export const authenticateToken = async (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ message: 'Access token required' });
    }

    const decoded = verifyToken(token);
    if (!decoded?.id) {
        return res.status(403).json({ message: 'Invalid or expired token' });
    }

    try {
        const result = await pool.query(
            'SELECT id, email, role FROM users WHERE id = $1',
            [decoded.id]
        );
        if (result.rows.length === 0) {
            return res.status(401).json({ message: 'User account no longer exists' });
        }
        req.user = result.rows[0];
        return next();
    } catch (error) {
        console.error('[auth] Failed to hydrate user from database:', error.message);
        return res.status(500).json({ message: 'Failed to verify authentication state' });
    }
};

export const authorizeRole = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ message: 'Authentication required' });
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({ message: 'Insufficient permissions' });
        }

        next();
    };
};

export const errorHandler = (error, req, res, next) => {
    console.error(error);
    res.status(error.status || 500).json({
        message: error.message || 'Internal server error',
        error: process.env.NODE_ENV === 'development' ? error : {},
    });
};
