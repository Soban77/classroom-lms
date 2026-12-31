# API Documentation

## Base URL
- Development: `http://localhost:5000`
- Production: `https://classroom.app`

## Authentication

All endpoints except `/auth/google` require a Bearer token in the Authorization header:

```
Authorization: Bearer <token>
```

---

## Authentication Endpoints

### Google OAuth Login
- **Endpoint**: `GET /auth/google`
- **Description**: Redirect to Google login
- **Response**: Redirects to Google OAuth consent screen

### OAuth Callback
- **Endpoint**: `GET /auth/google/callback`
- **Description**: OAuth callback handler
- **Response**: Redirects to frontend with token

### Get Current User
- **Endpoint**: `GET /auth/me`
- **Auth**: Required
- **Response**: 
```json
{
  "id": 1,
  "email": "user@gmail.com",
  "first_name": "John",
  "last_name": "Doe",
  "role": "instructor|student",
  "profile_picture": "url"
}
```

### Logout
- **Endpoint**: `POST /auth/logout`
- **Auth**: Required
- **Response**: 
```json
{
  "message": "Logged out successfully"
}
```

### Get User by ID
- **Endpoint**: `GET /auth/user/:id`
- **Auth**: Required
- **Response**: User object (without sensitive fields)

---

## Courses Endpoints

### Create Course (Instructor Only)
- **Endpoint**: `POST /api/courses`
- **Auth**: Required (Instructor)
- **Body**:
```json
{
  "name": "CS 101",
  "description": "Introduction to Programming",
  "section": "A",
  "room": "101",
  "subject": "Computer Science"
}
```
- **Response**: Course object with generated code

### Get All Courses
- **Endpoint**: `GET /api/courses`
- **Auth**: Required
- **Response**: Array of courses (instructor's or enrolled courses)

### Get Course by ID
- **Endpoint**: `GET /api/courses/:id`
- **Auth**: Required
- **Response**: 
```json
{
  "id": 1,
  "code": "CLASS-ABC123",
  "name": "CS 101",
  "description": "...",
  "instructor_id": 1,
  "first_name": "John",
  "last_name": "Doe",
  "cover_image": "url",
  "section": "A",
  "room": "101",
  "subject": "CS"
}
```

### Update Course (Instructor Only)
- **Endpoint**: `PUT /api/courses/:id`
- **Auth**: Required (Instructor)
- **Body**: Same as create
- **Response**: Updated course

### Delete Course (Instructor Only)
- **Endpoint**: `DELETE /api/courses/:id`
- **Auth**: Required (Instructor)
- **Response**: 
```json
{
  "message": "Course deleted successfully"
}
```

### Enroll in Course (Student)
- **Endpoint**: `POST /api/courses/:id/enroll`
- **Auth**: Required (Student)
- **Response**: 
```json
{
  "message": "Enrolled in course successfully"
}
```

### Get Course Students (Instructor Only)
- **Endpoint**: `GET /api/courses/:id/students`
- **Auth**: Required (Instructor)
- **Response**: Array of student objects

---

## Assignments Endpoints

### Create Assignment (Instructor Only)
- **Endpoint**: `POST /api/assignments`
- **Auth**: Required (Instructor)
- **Body**:
```json
{
  "course_id": 1,
  "title": "Assignment 1",
  "description": "Complete tasks 1-5",
  "due_date": "2024-12-31T23:59:59Z",
  "points": 100
}
```
- **Response**: Assignment object

### Get Course Assignments
- **Endpoint**: `GET /api/assignments/course/:course_id`
- **Auth**: Required
- **Query Params**:
  - `sort`: "asc|desc" (default: asc by due_date)
  - `limit`: number (default: 50)
- **Response**: Array of assignments

### Get Assignment by ID
- **Endpoint**: `GET /api/assignments/:id`
- **Auth**: Required
- **Response**: 
```json
{
  "id": 1,
  "course_id": 1,
  "title": "Assignment 1",
  "description": "...",
  "due_date": "2024-12-31T23:59:59Z",
  "points": 100,
  "created_by": 1,
  "first_name": "John",
  "last_name": "Doe",
  "submission": {
    "id": 1,
    "submission_text": "...",
    "grade": 95,
    "feedback": "Great work!",
    "submitted_at": "2024-12-25T10:00:00Z",
    "is_late": false
  }
}
```

### Update Assignment (Instructor Only)
- **Endpoint**: `PUT /api/assignments/:id`
- **Auth**: Required (Instructor)
- **Body**: Same as create
- **Response**: Updated assignment

---

## Submissions Endpoints

### Submit Assignment
- **Endpoint**: `POST /api/submissions`
- **Auth**: Required (Student)
- **Body**:
```json
{
  "assignment_id": 1,
  "submission_text": "My solution...",
  "attachments": ["file1.pdf", "file2.docx"]
}
```
- **Response**: Submission object

### Get Assignment Submissions (Instructor Only)
- **Endpoint**: `GET /api/submissions/assignment/:assignment_id`
- **Auth**: Required (Instructor)
- **Response**: Array of submissions with student info

### Grade Submission (Instructor Only)
- **Endpoint**: `PUT /api/submissions/:id/grade`
- **Auth**: Required (Instructor)
- **Body**:
```json
{
  "grade": 95,
  "feedback": "Excellent work! Good understanding of concepts."
}
```
- **Response**: Updated submission with grade

### Get Student Submissions
- **Endpoint**: `GET /api/submissions/student/:student_id`
- **Auth**: Required
- **Response**: Array of student's submissions

---

## Announcements Endpoints

### Create Announcement (Instructor Only)
- **Endpoint**: `POST /api/announcements`
- **Auth**: Required (Instructor)
- **Body**:
```json
{
  "course_id": 1,
  "title": "Important Update",
  "content": "Class on Friday is cancelled...",
  "attachments": ["syllabus.pdf"]
}
```
- **Response**: Announcement object

### Get Course Announcements
- **Endpoint**: `GET /api/announcements/course/:course_id`
- **Auth**: Required
- **Response**: Array of announcements

### Update Announcement
- **Endpoint**: `PUT /api/announcements/:id`
- **Auth**: Required (Author)
- **Body**: Same as create
- **Response**: Updated announcement

### Delete Announcement
- **Endpoint**: `DELETE /api/announcements/:id`
- **Auth**: Required (Author)
- **Response**: 
```json
{
  "message": "Announcement deleted"
}
```

---

## Messages (Feed) Endpoints

### Post Message
- **Endpoint**: `POST /api/messages`
- **Auth**: Required
- **Body**:
```json
{
  "course_id": 1,
  "content": "Great discussion today!",
  "attachments": []
}
```
- **Response**: Message object

### Get Course Feed
- **Endpoint**: `GET /api/messages/course/:course_id`
- **Auth**: Required
- **Query Params**:
  - `limit`: number (default: 50)
  - `offset`: number (default: 0)
- **Response**: Array of messages with comment count

### Post Comment on Message
- **Endpoint**: `POST /api/messages/:message_id/comments`
- **Auth**: Required
- **Body**:
```json
{
  "content": "I agree!"
}
```
- **Response**: Comment object

### Get Message Comments
- **Endpoint**: `GET /api/messages/:message_id/comments`
- **Auth**: Required
- **Response**: Array of comments

---

## Error Responses

### 400 Bad Request
```json
{
  "message": "Invalid input"
}
```

### 401 Unauthorized
```json
{
  "message": "Access token required"
}
```

### 403 Forbidden
```json
{
  "message": "Insufficient permissions"
}
```

### 404 Not Found
```json
{
  "message": "Resource not found"
}
```

### 500 Internal Server Error
```json
{
  "message": "Internal server error"
}
```

---

## Rate Limiting

- **API Endpoints**: 100 req/s per IP
- **Auth Endpoints**: 10 req/min per IP
- **Response Header**: `X-RateLimit-Remaining`

---

## Caching

Responses are cached in Redis:
- **User Data**: 1 hour
- **Course Data**: 30 minutes
- **Assignments**: 30 minutes
- **Feed**: 5 minutes

Clear cache by making a modification (POST/PUT/DELETE)

---

## Example Requests

### cURL: Create Course
```bash
curl -X POST http://localhost:5000/api/courses \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "CS 101",
    "description": "Intro to CS",
    "section": "A",
    "room": "101",
    "subject": "CS"
  }'
```

### JavaScript: Get Courses
```javascript
const response = await fetch('/api/courses', {
  headers: {
    'Authorization': `Bearer ${token}`
  }
});
const courses = await response.json();
```

### Python: Submit Assignment
```python
import requests

url = 'http://localhost:5000/api/submissions'
headers = {'Authorization': f'Bearer {token}'}
data = {
    'assignment_id': 1,
    'submission_text': 'My solution...'
}

response = requests.post(url, json=data, headers=headers)
submission = response.json()
```

---

## Versioning

Current API Version: `1.0`

---

## Support

For API issues:
1. Check status: GET `/health`
2. Review logs: `docker-compose logs backend`
3. Verify authentication token
4. Check request body format
