import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import 'dotenv/config';
import passport from './config/passport.js';
import { errorHandler, authenticateToken } from './middleware/auth.js';
import { verifySmtpConfig } from './utils/email.js';

import authRoutes from './routes/auth.js';
import courseRoutes from './routes/courses.js';
import assignmentRoutes from './routes/assignments.js';
import submissionRoutes from './routes/submissions.js';
import announcementRoutes from './routes/announcements.js';
import messageRoutes from './routes/messages.js';

const app = express();
const PORT = process.env.PORT || 5001;

// Trust proxy
app.set('trust proxy', 1);

// Security middleware
app.use(
  helmet({
    crossOriginEmbedderPolicy: false, // Disables 'require-corp'
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);
app.use(compression());

// CORS
app.use(
    cors({
        origin: process.env.FRONTEND_URL || 'http://localhost:3000',
        credentials: true,
        exposedHeaders: ['Retry-After', 'RateLimit-Limit', 'RateLimit-Remaining', 'RateLimit-Reset'],
    })
);

// Request size limits
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Rate limiting (separated for reads, writes, and auth endpoints)
const isProd = process.env.NODE_ENV === 'production';
const RATE_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

const parseLimit = (envValue, fallback) => {
    const parsed = Number.parseInt(envValue || '', 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const createRateLimitHandler = (label) => (req, res) => {
    const resetMs = req.rateLimit?.resetTime?.getTime?.();
    const retryAfter = Math.max(
        1,
        Math.ceil(((resetMs || Date.now() + RATE_WINDOW_MS) - Date.now()) / 1000)
    );
    res.set('Retry-After', String(retryAfter));
    res.status(429).json({
        message: `Too many ${label} requests. Please wait ${retryAfter}s before trying again.`,
        retryAfter,
    });
};

const skipHealthCheck = (req) => req.path === '/health';

const apiReadLimiter = rateLimit({
    windowMs: RATE_WINDOW_MS,
    max: parseLimit(process.env.API_READ_RATE_LIMIT_MAX, isProd ? 600 : 1000),
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => skipHealthCheck(req) || !['GET', 'HEAD', 'OPTIONS'].includes(req.method),
    handler: createRateLimitHandler('API read'),
});

const apiWriteLimiter = rateLimit({
    windowMs: RATE_WINDOW_MS,
    max: parseLimit(process.env.API_WRITE_RATE_LIMIT_MAX, isProd ? 120 : 300),
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => skipHealthCheck(req) || ['GET', 'HEAD', 'OPTIONS'].includes(req.method),
    handler: createRateLimitHandler('API write'),
});

const authLimiter = rateLimit({
    windowMs: RATE_WINDOW_MS,
    max: parseLimit(process.env.AUTH_RATE_LIMIT_MAX, isProd ? 60 : 120),
    standardHeaders: true,
    legacyHeaders: false,
    skip: skipHealthCheck,
    handler: createRateLimitHandler('authentication'),
});

app.use('/api/', apiReadLimiter, apiWriteLimiter);
app.use('/auth/google', authLimiter);
app.use('/auth/verify-otp', authLimiter);
app.use('/auth/resend-otp', authLimiter);

// Passport initialization
app.use(passport.initialize());
// app.use(passport.session());

// Routes
app.use('/auth', authRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/assignments', assignmentRoutes);
app.use('/api/submissions', submissionRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/messages', messageRoutes);

// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ message: 'Not found' });
});

// Error handler
app.use(errorHandler);

app.listen(PORT, () => {
    console.log(`✓ Server running on port ${PORT}`);
    verifySmtpConfig().catch(() => {});
});

export default app;