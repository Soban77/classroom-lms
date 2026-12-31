import express from 'express';
import pool from '../config/database.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import cacheManager from '../utils/cache.js';
import { sendAssignmentNotification } from '../utils/email.js';

const router = express.Router();

const isPositiveInt = (value) => /^\d+$/.test(String(value));

// Get upcoming assignments across all user's courses (for Calendar / To-do)
router.get('/upcoming', authenticateToken, async (req, res) => {
    try {
        let query;
        let params = [];

        if (req.user.role === 'admin') {
            query = `
                SELECT a.*, c.name AS course_name, c.code AS course_code,
                       u.first_name, u.last_name,
                       (SELECT COUNT(*)::int FROM submissions s WHERE s.assignment_id = a.id) AS submission_count
                FROM assignments a
                JOIN courses c ON a.course_id = c.id
                JOIN users u ON a.created_by = u.id
                ORDER BY a.due_date ASC
                LIMIT 100
            `;
        } else if (req.user.role === 'instructor') {
            query = `
                SELECT a.*, c.name AS course_name, c.code AS course_code,
                       u.first_name, u.last_name,
                       (SELECT COUNT(*)::int FROM submissions s WHERE s.assignment_id = a.id) AS submission_count
                FROM assignments a
                JOIN courses c ON a.course_id = c.id
                JOIN users u ON a.created_by = u.id
                WHERE c.instructor_id = $1
                ORDER BY a.due_date ASC
                LIMIT 100
            `;
            params = [req.user.id];
        } else {
            query = `
                SELECT a.*, c.name AS course_name, c.code AS course_code,
                       u.first_name, u.last_name,
                       s.id AS submission_id,
                       s.submitted_at,
                       s.grade AS my_grade,
                       s.is_late
                FROM assignments a
                JOIN courses c ON a.course_id = c.id
                JOIN course_enrollments ce ON ce.course_id = c.id AND ce.student_id = $1
                JOIN users u ON a.created_by = u.id
                LEFT JOIN submissions s ON s.assignment_id = a.id AND s.student_id = $1
                ORDER BY a.due_date ASC
                LIMIT 100
            `;
            params = [req.user.id];
        }

        const result = await pool.query(query, params);
        return res.json(result.rows);
    } catch (error) {
        console.error('[assignments] Upcoming error:', error.message);
        return res.status(500).json({ message: 'Failed to load upcoming assignments' });
    }
});

// Create assignment (instructor / admin only)
router.post('/', authenticateToken, authorizeRole('instructor', 'admin'), async (req, res) => {
    try {
        const { course_id, title, description, due_date, points } = req.body || {};

        if (!isPositiveInt(course_id)) {
            return res.status(400).json({ message: 'Valid course ID is required' });
        }
        if (!title || !String(title).trim()) {
            return res.status(400).json({ message: 'Assignment title is required' });
        }
        if (!due_date || Number.isNaN(new Date(due_date).getTime())) {
            return res.status(400).json({ message: 'A valid due date is required' });
        }

        const courseId = Number(course_id);
        const courseRes = await pool.query('SELECT id, code, instructor_id FROM courses WHERE id = $1', [courseId]);
        if (courseRes.rows.length === 0) {
            return res.status(404).json({ message: 'Course not found' });
        }

        if (req.user.role !== 'admin' && courseRes.rows[0].instructor_id !== req.user.id) {
            return res.status(403).json({ message: 'Not authorized to add assignments to this course' });
        }

        const parsedPoints = Number.isFinite(Number(points)) && Number(points) >= 0 ? Number(points) : 100;

        const result = await pool.query(
            `INSERT INTO assignments (course_id, title, description, due_date, points, created_by)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING *`,
            [courseId, String(title).trim(), description ? String(description).trim() : null, due_date, parsedPoints, req.user.id]
        );

        await cacheManager.invalidateCourseCache(courseId);

        // Non-blocking student notifications
        pool.query(
            `SELECT u.email, u.first_name FROM users u
             JOIN course_enrollments ce ON u.id = ce.student_id
             WHERE ce.course_id = $1`,
            [courseId]
        )
            .then((students) => {
                students.rows.forEach((student) => {
                    sendAssignmentNotification(
                        student.email,
                        student.first_name || 'Student',
                        result.rows[0].title,
                        courseRes.rows[0].code
                    ).catch(() => {});
                });
            })
            .catch(() => {});

        return res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error('[assignments] Create error:', error.message);
        return res.status(500).json({ message: 'Failed to create assignment' });
    }
});

// Get assignments for a course (with user-specific submission status)
router.get('/course/:course_id', authenticateToken, async (req, res) => {
    try {
        if (!isPositiveInt(req.params.course_id)) {
            return res.status(400).json({ message: 'Invalid course ID' });
        }

        const courseId = Number(req.params.course_id);
        let query;
        let params;

        if (req.user.role === 'instructor' || req.user.role === 'admin') {
            query = `
                SELECT a.*, u.first_name, u.last_name,
                       (SELECT COUNT(*)::int FROM submissions s WHERE s.assignment_id = a.id) AS submission_count
                FROM assignments a
                JOIN users u ON a.created_by = u.id
                WHERE a.course_id = $1
                ORDER BY a.due_date ASC
            `;
            params = [courseId];
        } else {
            query = `
                SELECT a.*, u.first_name, u.last_name,
                       s.id AS submission_id,
                       s.submitted_at,
                       s.grade AS my_grade,
                       s.is_late
                FROM assignments a
                JOIN users u ON a.created_by = u.id
                LEFT JOIN submissions s ON s.assignment_id = a.id AND s.student_id = $2
                WHERE a.course_id = $1
                ORDER BY a.due_date ASC
            `;
            params = [courseId, req.user.id];
        }

        const result = await pool.query(query, params);
        return res.json(result.rows);
    } catch (error) {
        console.error('[assignments] Course list error:', error.message);
        return res.status(500).json({ message: 'Failed to load assignments' });
    }
});

// Get assignment by ID with submission details
router.get('/:id', authenticateToken, async (req, res) => {
    try {
        if (!isPositiveInt(req.params.id)) {
            return res.status(400).json({ message: 'Invalid assignment ID' });
        }

        const assignmentId = Number(req.params.id);
        const assignment = await pool.query(
            `SELECT a.*, c.name AS course_name, c.code AS course_code,
                    u.first_name, u.last_name
             FROM assignments a
             JOIN courses c ON a.course_id = c.id
             JOIN users u ON a.created_by = u.id
             WHERE a.id = $1`,
            [assignmentId]
        );

        if (assignment.rows.length === 0) {
            return res.status(404).json({ message: 'Assignment not found' });
        }

        let submission = null;
        if (req.user.role === 'student') {
            const submissionResult = await pool.query(
                'SELECT * FROM submissions WHERE assignment_id = $1 AND student_id = $2',
                [assignmentId, req.user.id]
            );
            submission = submissionResult.rows[0] || null;
        }

        return res.json({
            ...assignment.rows[0],
            submission,
        });
    } catch (error) {
        console.error('[assignments] Get by ID error:', error.message);
        return res.status(500).json({ message: 'Failed to load assignment' });
    }
});

// Update assignment (instructor creator / admin only)
router.put('/:id', authenticateToken, authorizeRole('instructor', 'admin'), async (req, res) => {
    try {
        if (!isPositiveInt(req.params.id)) {
            return res.status(400).json({ message: 'Invalid assignment ID' });
        }

        const assignmentId = Number(req.params.id);
        const { title, description, due_date, points } = req.body || {};

        const whereClause =
            req.user.role === 'admin'
                ? 'WHERE id = $5'
                : 'WHERE id = $5 AND created_by = $6';
        const params =
            req.user.role === 'admin'
                ? [title ?? null, description ?? null, due_date ?? null, points ?? null, assignmentId]
                : [title ?? null, description ?? null, due_date ?? null, points ?? null, assignmentId, req.user.id];

        const result = await pool.query(
            `UPDATE assignments
             SET title = COALESCE($1, title),
                 description = COALESCE($2, description),
                 due_date = COALESCE($3, due_date),
                 points = COALESCE($4, points),
                 updated_at = NOW()
             ${whereClause}
             RETURNING *`,
            params
        );

        if (result.rows.length === 0) {
            return res.status(403).json({ message: 'Not authorized' });
        }

        await cacheManager.invalidateCourseCache(result.rows[0].course_id);
        return res.json(result.rows[0]);
    } catch (error) {
        console.error('[assignments] Update error:', error.message);
        return res.status(500).json({ message: 'Failed to update assignment' });
    }
});

export default router;
