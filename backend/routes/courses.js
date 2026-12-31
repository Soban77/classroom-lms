import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import pool from '../config/database.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import cacheManager from '../utils/cache.js';

const router = express.Router();

const isPositiveInt = (value) => /^\d+$/.test(String(value));
const isStaffRole = (role) => role === 'instructor' || role === 'admin';

const COURSE_SELECT = `
    SELECT c.*,
           u.first_name,
           u.last_name,
           u.email AS instructor_email,
           u.profile_picture,
           (SELECT COUNT(*)::int FROM course_enrollments ce WHERE ce.course_id = c.id) AS student_count,
           (SELECT COUNT(*)::int FROM assignments a WHERE a.course_id = c.id) AS assignment_count
    FROM courses c
    JOIN users u ON c.instructor_id = u.id
`;

// Create course (instructor / admin only)
router.post('/', authenticateToken, authorizeRole('instructor', 'admin'), async (req, res) => {
    try {
        const name = String(req.body?.name || '').trim();
        if (!name) {
            return res.status(400).json({ message: 'Course name is required' });
        }

        const description = req.body?.description ? String(req.body.description).trim() : null;
        const section = req.body?.section ? String(req.body.section).trim() : null;
        const room = req.body?.room ? String(req.body.room).trim() : null;
        const subject = req.body?.subject ? String(req.body.subject).trim() : null;
        const code = `CLASS-${uuidv4().split('-')[0].toUpperCase()}`;

        const inserted = await pool.query(
            `INSERT INTO courses (code, name, description, instructor_id, section, room, subject)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING id`,
            [code, name, description, req.user.id, section, room, subject]
        );

        await cacheManager.invalidateCourseCache(inserted.rows[0].id);

        const result = await pool.query(`${COURSE_SELECT} WHERE c.id = $1`, [inserted.rows[0].id]);
        return res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error('[courses] Create error:', error.message);
        return res.status(500).json({ message: 'Failed to create course' });
    }
});

// Join course by class code (must be defined before /:id)
router.post('/join', authenticateToken, async (req, res) => {
    try {
        const code = String(req.body?.code || '').trim().toUpperCase();
        if (!code) {
            return res.status(400).json({ message: 'Class code is required' });
        }

        const found = await pool.query(
            'SELECT id, instructor_id FROM courses WHERE UPPER(code) = $1',
            [code]
        );

        if (found.rows.length === 0) {
            return res.status(404).json({ message: 'No class found with that code' });
        }

        const course = found.rows[0];
        if (course.instructor_id === req.user.id) {
            const full = await pool.query(`${COURSE_SELECT} WHERE c.id = $1`, [course.id]);
            return res.json({ message: 'You are the instructor of this class', alreadyEnrolled: true, course: full.rows[0] });
        }

        const enrollment = await pool.query(
            `INSERT INTO course_enrollments (course_id, student_id)
             VALUES ($1, $2)
             ON CONFLICT (course_id, student_id) DO NOTHING
             RETURNING id`,
            [course.id, req.user.id]
        );

        await cacheManager.invalidateCourseCache(course.id);
        await cacheManager.invalidateUserCache(req.user.id);

        const full = await pool.query(`${COURSE_SELECT} WHERE c.id = $1`, [course.id]);
        const alreadyEnrolled = enrollment.rows.length === 0;
        return res.status(alreadyEnrolled ? 200 : 201).json({
            message: alreadyEnrolled ? 'You are already enrolled in this class' : 'Joined class successfully',
            alreadyEnrolled,
            course: full.rows[0],
        });
    } catch (error) {
        console.error('[courses] Join error:', error.message);
        return res.status(500).json({ message: 'Failed to join class' });
    }
});

// Get all courses for user
router.get('/', authenticateToken, async (req, res) => {
    try {
        const cacheKey = `user:${req.user.id}:courses`;
        const cached = await cacheManager.get(cacheKey);
        if (Array.isArray(cached)) {
            return res.json(cached);
        }

        let query;
        let params = [];

        if (req.user.role === 'admin') {
            query = `${COURSE_SELECT} ORDER BY c.created_at DESC`;
        } else if (req.user.role === 'instructor') {
            query = `${COURSE_SELECT} WHERE c.instructor_id = $1 ORDER BY c.created_at DESC`;
            params = [req.user.id];
        } else {
            query = `${COURSE_SELECT}
                     JOIN course_enrollments ce ON c.id = ce.course_id
                     WHERE ce.student_id = $1
                     ORDER BY c.created_at DESC`;
            params = [req.user.id];
        }

        const result = await pool.query(query, params);
        const rows = Array.isArray(result.rows) ? result.rows : [];

        await cacheManager.set(cacheKey, rows, 3600);
        return res.json(rows);
    } catch (error) {
        console.error('[courses] List error:', error.message);
        return res.status(500).json({ message: 'Failed to load courses' });
    }
});

// Get course by ID with details
router.get('/:id', authenticateToken, async (req, res) => {
    try {
        if (!isPositiveInt(req.params.id)) {
            return res.status(400).json({ message: 'Invalid course ID' });
        }

        const courseId = Number(req.params.id);
        const cacheKey = `course:${courseId}:details`;
        let course = await cacheManager.get(cacheKey);

        if (!course) {
            const result = await pool.query(`${COURSE_SELECT} WHERE c.id = $1`, [courseId]);
            if (result.rows.length === 0) {
                return res.status(404).json({ message: 'Course not found' });
            }
            course = result.rows[0];
            await cacheManager.set(cacheKey, course, 1800);
        }

        return res.json(course);
    } catch (error) {
        console.error('[courses] Get by ID error:', error.message);
        return res.status(500).json({ message: 'Failed to load course details' });
    }
});

// Get people (teachers & students) for a course
router.get('/:id/people', authenticateToken, async (req, res) => {
    try {
        if (!isPositiveInt(req.params.id)) {
            return res.status(400).json({ message: 'Invalid course ID' });
        }

        const courseId = Number(req.params.id);
        const courseRes = await pool.query(
            `SELECT c.id, c.instructor_id, u.id AS teacher_id, u.first_name, u.last_name, u.email, u.profile_picture, u.role
             FROM courses c
             JOIN users u ON c.instructor_id = u.id
             WHERE c.id = $1`,
            [courseId]
        );

        if (courseRes.rows.length === 0) {
            return res.status(404).json({ message: 'Course not found' });
        }

        const course = courseRes.rows[0];
        if (!isStaffRole(req.user.role) && course.instructor_id !== req.user.id) {
            const enrolled = await pool.query(
                'SELECT 1 FROM course_enrollments WHERE course_id = $1 AND student_id = $2',
                [courseId, req.user.id]
            );
            if (enrolled.rows.length === 0) {
                return res.status(403).json({ message: 'You are not enrolled in this class' });
            }
        }

        const studentsRes = await pool.query(
            `SELECT u.id, u.first_name, u.last_name, u.email, u.profile_picture, ce.joined_at
             FROM users u
             JOIN course_enrollments ce ON u.id = ce.student_id
             WHERE ce.course_id = $1
             ORDER BY u.first_name ASC, u.last_name ASC, ce.joined_at DESC`,
            [courseId]
        );

        return res.json({
            teachers: [
                {
                    id: course.teacher_id,
                    first_name: course.first_name,
                    last_name: course.last_name,
                    email: course.email,
                    profile_picture: course.profile_picture,
                    role: course.role,
                },
            ],
            students: studentsRes.rows,
        });
    } catch (error) {
        console.error('[courses] People error:', error.message);
        return res.status(500).json({ message: 'Failed to load class roster' });
    }
});

// Get grades for a course (staff: matrix; student: own grades)
router.get('/:id/grades', authenticateToken, async (req, res) => {
    try {
        if (!isPositiveInt(req.params.id)) {
            return res.status(400).json({ message: 'Invalid course ID' });
        }

        const courseId = Number(req.params.id);
        const courseRes = await pool.query('SELECT id, instructor_id FROM courses WHERE id = $1', [courseId]);
        if (courseRes.rows.length === 0) {
            return res.status(404).json({ message: 'Course not found' });
        }

        const assignmentsRes = await pool.query(
            `SELECT id, title, due_date, points
             FROM assignments
             WHERE course_id = $1
             ORDER BY due_date ASC`,
            [courseId]
        );

        const isInstructorView =
            req.user.role === 'admin' || courseRes.rows[0].instructor_id === req.user.id;

        if (isInstructorView) {
            const studentsRes = await pool.query(
                `SELECT u.id, u.first_name, u.last_name, u.email, u.profile_picture
                 FROM users u
                 JOIN course_enrollments ce ON u.id = ce.student_id
                 WHERE ce.course_id = $1
                 ORDER BY u.first_name ASC, u.last_name ASC`,
                [courseId]
            );

            const submissionsRes = await pool.query(
                `SELECT s.id, s.assignment_id, s.student_id, s.grade, s.feedback, s.submitted_at, s.is_late
                 FROM submissions s
                 JOIN assignments a ON s.assignment_id = a.id
                 WHERE a.course_id = $1`,
                [courseId]
            );

            return res.json({
                view: 'instructor',
                assignments: assignmentsRes.rows,
                students: studentsRes.rows,
                submissions: submissionsRes.rows,
            });
        }

        const mySubmissionsRes = await pool.query(
            `SELECT s.id, s.assignment_id, s.grade, s.feedback, s.submitted_at, s.is_late
             FROM submissions s
             JOIN assignments a ON s.assignment_id = a.id
             WHERE a.course_id = $1 AND s.student_id = $2`,
            [courseId, req.user.id]
        );

        return res.json({
            view: 'student',
            assignments: assignmentsRes.rows,
            submissions: mySubmissionsRes.rows,
        });
    } catch (error) {
        console.error('[courses] Grades error:', error.message);
        return res.status(500).json({ message: 'Failed to load grades' });
    }
});

// Update course (instructor owner / admin only)
router.put('/:id', authenticateToken, authorizeRole('instructor', 'admin'), async (req, res) => {
    try {
        if (!isPositiveInt(req.params.id)) {
            return res.status(400).json({ message: 'Invalid course ID' });
        }

        const courseId = Number(req.params.id);
        const { name, description, section, room, subject, cover_image } = req.body || {};

        const whereClause =
            req.user.role === 'admin'
                ? 'WHERE id = $7'
                : 'WHERE id = $7 AND instructor_id = $8';
        const params =
            req.user.role === 'admin'
                ? [name ?? null, description ?? null, section ?? null, room ?? null, subject ?? null, cover_image ?? null, courseId]
                : [name ?? null, description ?? null, section ?? null, room ?? null, subject ?? null, cover_image ?? null, courseId, req.user.id];

        const result = await pool.query(
            `UPDATE courses
             SET name = COALESCE($1, name),
                 description = COALESCE($2, description),
                 section = COALESCE($3, section),
                 room = COALESCE($4, room),
                 subject = COALESCE($5, subject),
                 cover_image = COALESCE($6, cover_image),
                 updated_at = NOW()
             ${whereClause}
             RETURNING id`,
            params
        );

        if (result.rows.length === 0) {
            return res.status(403).json({ message: 'Not authorized to update this course' });
        }

        await cacheManager.invalidateCourseCache(courseId);
        const full = await pool.query(`${COURSE_SELECT} WHERE c.id = $1`, [courseId]);
        return res.json(full.rows[0]);
    } catch (error) {
        console.error('[courses] Update error:', error.message);
        return res.status(500).json({ message: 'Failed to update course' });
    }
});

// Delete course (instructor owner / admin only)
router.delete('/:id', authenticateToken, authorizeRole('instructor', 'admin'), async (req, res) => {
    try {
        if (!isPositiveInt(req.params.id)) {
            return res.status(400).json({ message: 'Invalid course ID' });
        }

        const courseId = Number(req.params.id);
        const result =
            req.user.role === 'admin'
                ? await pool.query('DELETE FROM courses WHERE id = $1 RETURNING id', [courseId])
                : await pool.query(
                      'DELETE FROM courses WHERE id = $1 AND instructor_id = $2 RETURNING id',
                      [courseId, req.user.id]
                  );

        if (result.rows.length === 0) {
            return res.status(403).json({ message: 'Not authorized to delete this course' });
        }

        await cacheManager.invalidateCourseCache(courseId);
        return res.json({ message: 'Course deleted successfully' });
    } catch (error) {
        console.error('[courses] Delete error:', error.message);
        return res.status(500).json({ message: 'Failed to delete course' });
    }
});

// Enroll student in course
router.post('/:id/enroll', authenticateToken, async (req, res) => {
    try {
        if (!isPositiveInt(req.params.id)) {
            return res.status(400).json({ message: 'Invalid course ID' });
        }

        const courseId = Number(req.params.id);
        const courseExists = await pool.query('SELECT id FROM courses WHERE id = $1', [courseId]);
        if (courseExists.rows.length === 0) {
            return res.status(404).json({ message: 'Course not found' });
        }

        await pool.query(
            `INSERT INTO course_enrollments (course_id, student_id)
             VALUES ($1, $2)
             ON CONFLICT (course_id, student_id) DO NOTHING`,
            [courseId, req.user.id]
        );

        await cacheManager.invalidateUserCache(req.user.id);
        await cacheManager.invalidateCourseCache(courseId);

        return res.status(201).json({ message: 'Enrolled in course successfully' });
    } catch (error) {
        console.error('[courses] Enroll error:', error.message);
        return res.status(500).json({ message: 'Failed to enroll in course' });
    }
});

// Get course students (instructor / admin only)
router.get('/:id/students', authenticateToken, authorizeRole('instructor', 'admin'), async (req, res) => {
    try {
        if (!isPositiveInt(req.params.id)) {
            return res.status(400).json({ message: 'Invalid course ID' });
        }

        const result = await pool.query(
            `SELECT u.id, u.email, u.first_name, u.last_name, u.profile_picture, ce.joined_at
             FROM users u
             JOIN course_enrollments ce ON u.id = ce.student_id
             WHERE ce.course_id = $1
             ORDER BY ce.joined_at DESC`,
            [Number(req.params.id)]
        );

        return res.json(result.rows);
    } catch (error) {
        console.error('[courses] Students error:', error.message);
        return res.status(500).json({ message: 'Failed to load students' });
    }
});

export default router;
