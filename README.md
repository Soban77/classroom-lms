# Classroom

A Google Classroom style LMS with a React and Vite client and an Express API. It supports Google sign-in, role-aware course workflows, assignment submissions and grading, and optional email OTP two-factor authentication.

## Architecture and stack

- **Frontend:** React 18, Vite, React Router, Zustand, Axios, and Tailwind CSS. The dev server uses port `3000` and calls the API on port `5001`.
- **Backend:** Node.js with Express, Passport and Google OAuth, JWT sessions, split read/write/auth rate limits, and SMTP email delivery for OTP codes.
- **Data and cache:** PostgreSQL stores users, courses, enrollments, assignments, submissions, and grades. Redis stores OTP state and application cache data.
- **Optional deployment:** Docker Compose starts PostgreSQL, Redis, the backend, and Nginx.

## Requirements

- Node.js 18 or later and npm
- PostgreSQL 15 or later
- Redis 7 or later
- A Google OAuth web client for sign-in
- SMTP credentials when email OTP is enabled

## Local setup

### 1. Start PostgreSQL and Redis

Create a local PostgreSQL database and user, then start PostgreSQL and Redis. The default backend connection settings are `localhost:5432` and `localhost:6379`; override them in `backend/.env` if needed.

Docker Compose is also available for the data services and app deployment. Copy the root template to `.env` before using Compose:

```sh
cp .env.example .env
docker compose up -d postgres redis
```

The Compose file currently contains development database credentials; replace them before exposing a deployment.

### 2. Configure and start the backend

```sh
cd backend
npm install
cp .env.example .env
npm run migrate
npm run dev
```

Set values in `backend/.env` for your environment. The example file documents:

- PostgreSQL: `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`
- Redis: `REDIS_HOST`, `REDIS_PORT`
- Google OAuth and URLs: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `FRONTEND_URL`
- Session signing: `JWT_SECRET`, `JWT_EXPIRE`, and optional `OTP_SECRET`
- SMTP: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and optional `SMTP_FROM`
- OTP controls: `EMAIL_2FA_ENABLED`, `OTP_TTL_SECONDS`, `OTP_MAX_ATTEMPTS`, `OTP_RESEND_COOLDOWN_SECONDS`
- API limits: `API_READ_RATE_LIMIT_MAX`, `API_WRITE_RATE_LIMIT_MAX`, `AUTH_RATE_LIMIT_MAX` (per 15 minute window)
- Optional role allowlists: comma-separated `INSTRUCTOR_EMAILS`, `INSTRUCTOR_DOMAINS`, and `ADMIN_EMAILS`

Use strong, unique values for signing secrets. Set the Google OAuth callback URL to the backend's `/auth/google/callback` endpoint. `npm run migrate` applies `001_init.sql`. To use per-user 2FA preferences, apply the optional migration separately from the backend directory with `psql` (using your configured database connection):

```sh
psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -f migrations/002_two_factor.sql
```

It adds the `users.two_factor_enabled` column. Global OTP control is available through `EMAIL_2FA_ENABLED`.

New Google users default to the student role. Promote an existing user from the backend directory with:

```sh
npm run set-role -- <email> <student|instructor|admin>
```

### 3. Configure and start the frontend

```sh
cd frontend
npm install
cp .env.example .env
npm run dev -- --host 0.0.0.0 --port 3000
```

Set `VITE_API_URL=http://localhost:5001` and `VITE_GOOGLE_CLIENT_ID` in `frontend/.env`. Open <http://localhost:3000>.

## Main workflows

- **Stream:** view course announcements and posts, and participate in course conversations.
- **Classwork:** create and manage assignments, review due dates, and submit work with attachments.
- **People:** see course instructors and students.
- **Grades:** review course grade information; instructors can grade student submissions with feedback.
- **Submissions:** students submit assignment work; instructors review and grade submissions.
- **To-do:** open `/todo` for upcoming and outstanding work.
- **Calendar:** open `/calendar` for scheduled coursework and events.

Course tabs (Stream, Classwork, People, and Grades) are available from a course detail page.

## Security and Git hygiene

Do not commit `.env` files, OAuth client secrets, SMTP credentials, signing keys, private keys, or database dumps. Commit only placeholder values in `.env.example`. If a credential was exposed, revoke or rotate it and update local configuration. Keep generated build output, logs, dependencies, and local artifacts out of Git.

## Project layout

```text
backend/       Express API, routes, migrations, and role tooling
frontend/      React and Vite application
nginx/         Optional reverse proxy configuration
docker-compose.yml
```
