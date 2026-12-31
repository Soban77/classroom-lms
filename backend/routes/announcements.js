import express from 'express';
import pool from '../config/database.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import cacheManager from '../utils/cache.js';

const router = express.Router();

// Create announcement (instructor / admin only)
router.post('/', authenticateToken, authorizeRole('instructor', 'admin'), async (req, res) => {
    try {
        const { course_id, title, content, attachments } = req.body || {};

        if (!/^\d+$/.test(String(course_id))) {
            return res.status(400).json({ message: 'Valid course ID is required' });
        }
        if (!title || !String(title).trim() || !content || !String(content).trim()) {
            return res.status(400).json({ message: 'Title and content are required' });
        }

        const courseId = Number(course_id);
        const inserted = await pool.query(
            `INSERT INTO announcements (course_id, user_id, title, content, attachments) 
             VALUES ($1, $2, $3, $4, $5) 
             RETURNING id`,
            [courseId, req.user.id, String(title).trim(), String(content).trim(), JSON.stringify(attachments || [])]
        );

        await cacheManager.invalidateCourseCache(courseId);

        const result = await pool.query(
            `SELECT a.*, u.first_name, u.last_name, u.profile_picture
             FROM announcements a
             JOIN users u ON a.user_id = u.id
             WHERE a.id = $1`,
            [inserted.rows[0].id]
        );

        res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error('[announcements] Create error:', error.message);
        res.status(500).json({ message: 'Failed to create announcement' });
    }
});

// Get announcements for a course
router.get('/course/:course_id', authenticateToken, async (req, res) => {
    try {
        if (!/^\d+$/.test(String(req.params.course_id))) {
            return res.status(400).json({ message: 'Invalid course ID' });
        }

        const courseId = Number(req.params.course_id);
        const cacheKey = `course:${courseId}:announcements`;
        const cached = await cacheManager.get(cacheKey);

        if (Array.isArray(cached)) {
            return res.json(cached);
        }

        const result = await pool.query(
            `SELECT a.*, u.first_name, u.last_name, u.profile_picture FROM announcements a
             JOIN users u ON a.user_id = u.id
             WHERE a.course_id = $1
             ORDER BY a.created_at DESC`,
            [courseId]
        );

        await cacheManager.set(cacheKey, result.rows, 1800);

        res.json(result.rows);
    } catch (error) {
        console.error('[announcements] List error:', error.message);
        res.status(500).json({ message: 'Failed to load announcements' });
    }
});

// Update announcement
router.put('/:id', authenticateToken, async (req, res) => {
    try {
        if (!/^\d+$/.test(String(req.params.id))) {
            return res.status(400).json({ message: 'Invalid announcement ID' });
        }

        const { title, content, attachments } = req.body || {};

        const result = await pool.query(
            `UPDATE announcements 
             SET title = COALESCE($1, title), content = COALESCE($2, content), attachments = COALESCE($3, attachments), updated_at = NOW()
             WHERE id = $4 AND (user_id = $5 OR $6 = 'admin')
             RETURNING *`,
            [
                title ?? null,
                content ?? null,
                attachments ? JSON.stringify(attachments) : null,
                Number(req.params.id),
                req.user.id,
                req.user.role,
            ]
        );

        if (result.rows.length === 0) {
            return res.status(403).json({ message: 'Not authorized' });
        }

        await cacheManager.invalidateCourseCache(result.rows[0].course_id);
        res.json(result.rows[0]);
    } catch (error) {
        console.error('[announcements] Update error:', error.message);
        res.status(500).json({ message: 'Failed to update announcement' });
    }
});

// Delete announcement
router.delete('/:id', authenticateToken, async (req, res) => {
    try {
        if (!/^\d+$/.test(String(req.params.id))) {
            return res.status(400).json({ message: 'Invalid announcement ID' });
        }

        const result = await pool.query(
            `DELETE FROM announcements WHERE id = $1 AND (user_id = $2 OR $3 = 'admin') RETURNING course_id`,
            [Number(req.params.id), req.user.id, req.user.role]
        );

        if (result.rows.length === 0) {
            return res.status(403).json({ message: 'Not authorized' });
        }

        await cacheManager.invalidateCourseCache(result.rows[0].course_id);
        res.json({ message: 'Announcement deleted' });
    } catch (error) {
        console.error('[announcements] Delete error:', error.message);
        res.status(500).json({ message: 'Failed to delete announcement' });
    }
});

export default router;
