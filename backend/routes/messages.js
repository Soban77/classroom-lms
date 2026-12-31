import express from 'express';
import pool from '../config/database.js';
import { authenticateToken } from '../middleware/auth.js';
import cacheManager from '../utils/cache.js';

const router = express.Router();

// Post message
router.post('/', authenticateToken, async (req, res) => {
    try {
        const { course_id, content, attachments } = req.body || {};

        if (!/^\d+$/.test(String(course_id))) {
            return res.status(400).json({ message: 'Valid course ID is required' });
        }
        if (!content || !String(content).trim()) {
            return res.status(400).json({ message: 'Message content is required' });
        }

        const courseId = Number(course_id);
        const inserted = await pool.query(
            `INSERT INTO messages (course_id, user_id, content, attachments) 
             VALUES ($1, $2, $3, $4) 
             RETURNING id`,
            [courseId, req.user.id, String(content).trim(), JSON.stringify(attachments || [])]
        );

        await cacheManager.invalidateCourseCache(courseId);

        const result = await pool.query(
            `SELECT m.*, u.first_name, u.last_name, u.profile_picture, 0::int AS comment_count
             FROM messages m
             JOIN users u ON m.user_id = u.id
             WHERE m.id = $1`,
            [inserted.rows[0].id]
        );

        res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error('[messages] Create error:', error.message);
        res.status(500).json({ message: 'Failed to post message' });
    }
});

// Get course messages/feed
router.get('/course/:course_id', authenticateToken, async (req, res) => {
    try {
        if (!/^\d+$/.test(String(req.params.course_id))) {
            return res.status(400).json({ message: 'Invalid course ID' });
        }

        const courseId = Number(req.params.course_id);
        const cacheKey = `course:${courseId}:messages`;
        const cached = await cacheManager.get(cacheKey);

        if (Array.isArray(cached)) {
            return res.json(cached);
        }

        const result = await pool.query(
            `SELECT m.*, u.first_name, u.last_name, u.profile_picture,
                    (SELECT COUNT(*)::int FROM message_comments WHERE message_id = m.id) as comment_count
             FROM messages m
             JOIN users u ON m.user_id = u.id
             WHERE m.course_id = $1
             ORDER BY m.created_at DESC
             LIMIT 50`,
            [courseId]
        );

        await cacheManager.set(cacheKey, result.rows, 300);

        res.json(result.rows);
    } catch (error) {
        console.error('[messages] List error:', error.message);
        res.status(500).json({ message: 'Failed to load messages' });
    }
});

// Post comment
router.post('/:message_id/comments', authenticateToken, async (req, res) => {
    try {
        if (!/^\d+$/.test(String(req.params.message_id))) {
            return res.status(400).json({ message: 'Invalid message ID' });
        }

        const { content } = req.body || {};
        if (!content || !String(content).trim()) {
            return res.status(400).json({ message: 'Comment content is required' });
        }

        const messageId = Number(req.params.message_id);
        const msgRes = await pool.query('SELECT course_id FROM messages WHERE id = $1', [messageId]);
        if (msgRes.rows.length === 0) {
            return res.status(404).json({ message: 'Message not found' });
        }

        const inserted = await pool.query(
            `INSERT INTO message_comments (message_id, user_id, content) 
             VALUES ($1, $2, $3) 
             RETURNING id`,
            [messageId, req.user.id, String(content).trim()]
        );

        await cacheManager.invalidateCourseCache(msgRes.rows[0].course_id);

        const result = await pool.query(
            `SELECT mc.*, u.first_name, u.last_name, u.profile_picture
             FROM message_comments mc
             JOIN users u ON mc.user_id = u.id
             WHERE mc.id = $1`,
            [inserted.rows[0].id]
        );

        res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error('[messages] Comment error:', error.message);
        res.status(500).json({ message: 'Failed to post comment' });
    }
});

// Get comments for a message
router.get('/:message_id/comments', authenticateToken, async (req, res) => {
    try {
        if (!/^\d+$/.test(String(req.params.message_id))) {
            return res.status(400).json({ message: 'Invalid message ID' });
        }

        const result = await pool.query(
            `SELECT mc.*, u.first_name, u.last_name, u.profile_picture FROM message_comments mc
             JOIN users u ON mc.user_id = u.id
             WHERE mc.message_id = $1
             ORDER BY mc.created_at ASC`,
            [Number(req.params.message_id)]
        );

        res.json(result.rows);
    } catch (error) {
        console.error('[messages] Comments list error:', error.message);
        res.status(500).json({ message: 'Failed to load comments' });
    }
});

export default router;
