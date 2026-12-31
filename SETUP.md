# Quick Start Guide for Classroom Application

## Installation Steps

### 1. Prerequisites
- Docker and Docker Compose installed
- Google OAuth 2.0 credentials (from Google Cloud Console)
- Git

### 2. Environment Setup

```bash
# Navigate to project directory
cd Classroom

# Copy environment file
cp .env.example .env
```

### 3. Configure Google OAuth

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project
3. Enable Google+ API
4. Create OAuth 2.0 credentials (Web application)
5. Add authorized redirect URIs:
   - http://localhost:3000
   - http://localhost:3000/dashboard
   - http://localhost
6. Copy Client ID and Client Secret to `.env`

### 4. Update .env File

```env
GOOGLE_CLIENT_ID=your_client_id_here
GOOGLE_CLIENT_SECRET=your_client_secret_here
JWT_SECRET=your_secret_key_here_min_32_chars
FRONTEND_URL=http://localhost:3000
```

### 5. Start Services

```bash
# Start all services (PostgreSQL, Redis, Backend, Nginx, Frontend)
docker-compose up -d

# Check logs
docker-compose logs -f

# Stop services
docker-compose down
```

### 6. Initialize Database

```bash
# Run migrations
docker-compose exec backend node db/migrations/run.js
```

### 7. Access Application

- Frontend: http://localhost:3000
- API: http://localhost:5000
- Load Balancer (Nginx): http://localhost
- pgAdmin (optional): http://localhost:5050

## Usage

### For Instructors

1. **Create Course**
   - Go to Dashboard
   - Click "+ Create Course"
   - Fill in course details
   - Click "Create Course"

2. **Add Assignments**
   - Open course
   - Click "+ Add Assignment"
   - Enter assignment details and due date
   - Students receive notifications

3. **Grade Submissions**
   - Open assignment
   - View all student submissions
   - Click "Grade" to add grade and feedback

### For Students

1. **Enroll in Course**
   - Find course code from instructor
   - Go to Dashboard
   - Search and enroll in course

2. **Submit Assignment**
   - Open assignment
   - Write your submission
   - Click "Submit Assignment"

3. **Check Grades**
   - Open assignment
   - View grade and feedback from instructor

## Troubleshooting

### Container Issues
```bash
# View container status
docker-compose ps

# View logs
docker-compose logs [service-name]

# Restart services
docker-compose restart

# Remove and recreate
docker-compose down -v
docker-compose up -d
```

### Database Issues
```bash
# Connect to PostgreSQL
docker-compose exec postgres psql -U classroom_user -d classroom_db

# Check tables
\dt

# Exit
\q
```

### Port Conflicts
If port 80, 3000, 5000, etc. are in use:
1. Edit `docker-compose.yml`
2. Change port mappings
3. Update `FRONTEND_URL` and API URLs accordingly

### Clear Cache
```bash
# Connect to Redis
docker-compose exec redis redis-cli

# Clear all cache
FLUSHALL

# Exit
exit
```

## Development Commands

```bash
# Backend development
cd backend
npm install
npm run dev

# Frontend development
cd frontend
npm install
npm start

# Run migrations
npm run migrate

# Seed database (optional)
npm run seed
```

## API Testing with cURL

```bash
# Get all courses
curl -H "Authorization: Bearer YOUR_TOKEN" http://localhost:5000/api/courses

# Create course (requires instructor role)
curl -X POST http://localhost:5000/api/courses \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Computer Science 101",
    "description": "Introduction to CS",
    "section": "A",
    "room": "101",
    "subject": "CS"
  }'
```

## Performance Monitoring

```bash
# Check Redis memory usage
docker-compose exec redis redis-cli INFO memory

# Check PostgreSQL connections
docker-compose exec postgres psql -U classroom_user -d classroom_db -c "SELECT count(*) FROM pg_stat_activity;"

# Monitor Nginx
docker-compose logs nginx -f
```

## Features Implemented

✅ Google OAuth Authentication
✅ Role-based Access Control
✅ Course Management
✅ Assignments & Submissions
✅ Grading System
✅ Announcements
✅ Classroom Stream/Feed
✅ Responsive UI
✅ Caching with Redis
✅ Load Balancing with Nginx
✅ Database Pooling
✅ Rate Limiting
✅ Security Headers
✅ Email Notifications

## Next Steps

1. Set up SSL certificates for HTTPS
2. Configure email service (SendGrid/Gmail)
3. Add file upload/storage
4. Implement real-time features with WebSockets
5. Set up monitoring and alerting
6. Configure CI/CD pipeline
7. Deploy to production server

## Support

For issues or questions:
1. Check logs: `docker-compose logs`
2. Review .env configuration
3. Ensure all services are running: `docker-compose ps`
4. Check firewall/port settings

## Additional Resources

- [PERN Stack Documentation](https://www.postgresql.org/)
- [React Documentation](https://react.dev/)
- [Express.js Guide](https://expressjs.com/)
- [Docker Documentation](https://docs.docker.com/)
- [Nginx Documentation](https://nginx.org/en/docs/)
