import express from 'express';
import pool from '../config/database.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import cacheManager from '../utils/cache.js';
import { sendSubmissionGradedNotification } from '../utils/email.js';

const router = express.Router();

const isPositiveInt = (value) => /^\d+$/.test(String(value));

// Submit assignment
router.post('/', authenticateToken, authorizeRole('student'), async (req, res) => {
    try {
        const { assignment_id, submission_text, attachments } = req.body || {};

        if (!isPositiveInt(assignment_id)) {
            return res.status(400).json({ message: 'Valid assignment ID is required' });
        }
        if (!submission_text || !String(submission_text).trim()) {
            return res.status(400).json({ message: 'Submission text is required' });
        }

        const assignmentId = Number(assignment_id);
        const assignmentCheck = await pool.query(
            'SELECT course_id, due_date FROM assignments WHERE id = $1',
            [assignmentId]
        );

        if (assignmentCheck.rows.length === 0) {
            return res.status(404).json({ message: 'Assignment not found' });
        }

        const is_late = new Date() > new Date(assignmentCheck.rows[0].due_date);

        const result = await pool.query(
            `INSERT INTO submissions (assignment_id, student_id, submission_text, attachments, is_late) 
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (assignment_id, student_id) 
             DO UPDATE SET submission_text = $3, attachments = $4, submitted_at = NOW(), is_late = $5
             RETURNING *`,
            [assignmentId, req.user.id, String(submission_text).trim(), JSON.stringify(attachments || []), is_late]
        );

        await cacheManager.invalidateCourseCache(assignmentCheck.rows[0].course_id);
        res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error('[submissions] Submit error:', error.message);
        res.status(500).json({ message: 'Failed to submit assignment' });
    }
});

// Get submissions for an assignment (instructor / admin)
router.get('/assignment/:assignment_id', authenticateToken, authorizeRole('instructor', 'admin'), async (req, res) => {
    try {
        if (!isPositiveInt(req.params.assignment_id)) {
            return res.status(400).json({ message: 'Invalid assignment ID' });
        }

        const result = await pool.query(
            `SELECT s.*, u.first_name, u.last_name, u.email, u.profile_picture FROM submissions s
             JOIN users u ON s.student_id = u.id
             WHERE s.assignment_id = $1
             ORDER BY s.submitted_at DESC`,
            [Number(req.params.assignment_id)]
        );

        res.json(result.rows);
    } catch (error) {
        console.error('[submissions] Assignment list error:', error.message);
        res.status(500).json({ message: 'Failed to load submissions' });
    }
});

// Grade submission (instructor / admin)
router.put('/:id/grade', authenticateToken, authorizeRole('instructor', 'admin'), async (req, res) => {
    try {
        if (!isPositiveInt(req.params.id)) {
            return res.status(400).json({ message: 'Invalid submission ID' });
        }

        const { grade, feedback } = req.body || {};
        const numericGrade = Number(grade);
        if (grade === '' || grade === null || grade === undefined || !Number.isFinite(numericGrade) || numericGrade < 0) {
            return res.status(400).json({ message: 'A valid non-negative numeric grade is required' });
        }

        const submission = await pool.query(
            `SELECT s.*, a.title, a.course_id, u.email, u.first_name FROM submissions s
             JOIN assignments a ON s.assignment_id = a.id
             JOIN users u ON s.student_id = u.id
             WHERE s.id = $1`,
            [Number(req.params.id)]
        );

        if (submission.rows.length === 0) {
            return res.status(404).json({ message: 'Submission not found' });
        }

        const result = await pool.query(
            `UPDATE submissions 
             SET grade = $1, feedback = $2, graded_by = $3, graded_at = NOW()
             WHERE id = $4
             RETURNING *`,
            [numericGrade, feedback ? String(feedback).trim() : null, req.user.id, Number(req.params.id)]
        );

        const subData = submission.rows[0];
        sendSubmissionGradedNotification(subData.email, subData.first_name || 'Student', subData.title, numericGrade).catch(() => {});

        res.json(result.rows[0]);
    } catch (error) {
        console.error('[submissions] Grade error:', error.message);
        res.status(500).json({ message: 'Failed to grade submission' });
    }
});

// Get student's submissions
router.get('/student/:student_id', authenticateToken, async (req, res) => {
    try {
        if (!isPositiveInt(req.params.student_id)) {
            return res.status(400).json({ message: 'Invalid student ID' });
        }

        const studentId = Number(req.params.student_id);
        if (req.user.role === 'student' && req.user.id !== studentId) {
            return res.status(403).json({ message: 'Not authorized' });
        }

        const result = await pool.query(
            `SELECT s.*, a.title, a.points, a.due_date, a.course_id, c.name AS course_name FROM submissions s
             JOIN assignments a ON s.assignment_id = a.id
             JOIN courses c ON a.course_id = c.id
             WHERE s.student_id = $1
             ORDER BY s.submitted_at DESC`,
            [studentId]
        );

        res.json(result.rows);
    } catch (error) {
        console.error('[submissions] Student list error:', error.message);
        res.status(500).json({ message: 'Failed to load submissions' });
    }
});

export default router;
