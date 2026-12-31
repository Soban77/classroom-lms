# Quick Reference - Common Commands

## Docker Commands

```bash
# Start services
docker-compose up -d

# Stop services
docker-compose down

# View logs
docker-compose logs -f

# Restart service
docker-compose restart backend

# Execute command in container
docker-compose exec backend npm install

# Remove everything (including data)
docker-compose down -v
```

## Database Commands

```bash
# Connect to PostgreSQL
docker-compose exec postgres psql -U classroom_user -d classroom_db

# List tables
\dt

# Describe table
\d table_name

# Run SQL file
\i /path/to/file.sql

# Exit psql
\q
```

## Redis Commands

```bash
# Connect to Redis
docker-compose exec redis redis-cli

# Get key
GET key_name

# List all keys
KEYS *

# Delete key
DEL key_name

# Clear all
FLUSHALL

# Exit
exit
```

## Backend Commands

```bash
# Install dependencies
npm install

# Start development
npm run dev

# Run migrations
npm run migrate

# Seed database
npm run seed
```

## Frontend Commands

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm build

# Preview production build
npm run preview
```

## Testing URLs

| URL | Purpose |
|-----|---------|
| http://localhost:3000 | Frontend app |
| http://localhost:5000 | Backend API |
| http://localhost/health | Health check |
| http://localhost/api/courses | API endpoint |

## Useful cURL Commands

```bash
# Health check
curl http://localhost:5000/health

# Get courses (with token)
curl -H "Authorization: Bearer TOKEN" http://localhost:5000/api/courses

# Get user info
curl -H "Authorization: Bearer TOKEN" http://localhost:5000/auth/me

# Create course
curl -X POST http://localhost:5000/api/courses \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Test","description":"...","section":"A"}'
```

## Environment Variables Template

```env
GOOGLE_CLIENT_ID=your_id
GOOGLE_CLIENT_SECRET=your_secret
JWT_SECRET=your_secret
FRONTEND_URL=http://localhost:3000
BACKEND_URL=http://localhost:5000
```

## Troubleshooting Quick Fix

```bash
# Service won't start
docker-compose down -v
docker-compose up -d

# Database connection error
docker-compose logs postgres

# Redis connection error
docker-compose exec redis redis-cli ping

# Port already in use
lsof -i :3000  # Find process
kill -9 PID    # Kill process
```

## File Locations

- Frontend code: `frontend/src/`
- Backend code: `backend/`
- Database schema: `db/migrations/001_init.sql`
- API routes: `backend/routes/`
- React components: `frontend/src/components/`

## Status Check

```bash
# Check all services
docker-compose ps

# View resource usage
docker stats

# Check service health
curl -s http://localhost/health | jq
```

---

For more details, see:
- COMPLETE_GUIDE.md
- API_DOCS.md
- README.md
