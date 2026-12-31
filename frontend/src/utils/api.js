import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001';

const api = axios.create({
    baseURL: API_URL,
    headers: {
        'Content-Type': 'application/json',
    },
    timeout: 15000,
});

// Attach JWT token to requests
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Handle expired/invalid tokens gracefully without reload loops
api.interceptors.response.use(
    (response) => response,
    (error) => {
        const status = error.response?.status;
        const url = String(error.config?.url || '');
        const isAuthAttempt =
            url.includes('/auth/google-verify') ||
            url.includes('/auth/verify-otp') ||
            url.includes('/auth/resend-otp');

        if (status === 401 && !isAuthAttempt) {
            localStorage.removeItem('token');
            if (window.location.pathname !== '/login') {
                window.location.href = '/login';
            }
        }
        return Promise.reject(error);
    }
);

export const getRetryAfterSeconds = (error) => {
    const bodyVal = Number(error?.response?.data?.retryAfter);
    if (Number.isFinite(bodyVal) && bodyVal > 0) return Math.ceil(bodyVal);

    const headerVal = error?.response?.headers?.['retry-after'];
    if (!headerVal) return null;

    const seconds = Number(headerVal);
    if (Number.isFinite(seconds) && seconds > 0) return Math.ceil(seconds);

    const dateMs = Date.parse(headerVal);
    if (!Number.isNaN(dateMs)) {
        const delta = Math.ceil((dateMs - Date.now()) / 1000);
        return delta > 0 ? delta : null;
    }
    return null;
};

export const getErrorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
    const status = error?.response?.status;
    const data = error?.response?.data;
    if (status === 429) {
        const retryAfter = getRetryAfterSeconds(error);
        const base = data?.message || 'Too many requests — rate limit reached.';
        if (retryAfter && !/wait \d+/i.test(base)) {
            return `${base} Please wait ${retryAfter}s before retrying.`;
        }
        return base;
    }
    if (data?.message) {
        return data.devNote ? `${data.message} (${data.devNote})` : data.message;
    }
    if (status === 401) return 'Your session has expired. Please sign in again.';
    if (status === 403) return 'You do not have permission to perform this action.';
    if (status === 404) return 'The requested resource could not be found.';
    if (status >= 500) return 'Server error. Please check the backend logs and try again.';
    if (error?.code === 'ECONNABORTED') return 'Request timed out. Please try again.';
    if (error?.message === 'Network Error') return `Cannot reach backend server (${API_URL}). Ensure the API is running on port 5001.`;
    return error?.message || fallback;
};

export const authAPI = {
    loginWithGoogle: (token) => api.post('/auth/google-verify', { token }),
    verifyOtp: (challengeToken, code) => api.post('/auth/verify-otp', { challengeToken, code }),
    resendOtp: (challengeToken) => api.post('/auth/resend-otp', { challengeToken }),
    getMe: () => api.get('/auth/me'),
    logout: () => api.post('/auth/logout'),
};

export const courseAPI = {
    getAll: () => api.get('/api/courses'),
    getById: (id) => api.get(`/api/courses/${id}`),
    create: (data) => api.post('/api/courses', data),
    joinByCode: (code) => api.post('/api/courses/join', { code }),
    update: (id, data) => api.put(`/api/courses/${id}`, data),
    delete: (id) => api.delete(`/api/courses/${id}`),
    enroll: (id) => api.post(`/api/courses/${id}/enroll`),
    getStudents: (id) => api.get(`/api/courses/${id}/students`),
    getPeople: (id) => api.get(`/api/courses/${id}/people`),
    getGrades: (id) => api.get(`/api/courses/${id}/grades`),
};

export const assignmentAPI = {
    getUpcoming: () => api.get('/api/assignments/upcoming'),
    create: (data) => api.post('/api/assignments', data),
    getByCourse: (courseId) => api.get(`/api/assignments/course/${courseId}`),
    getById: (id) => api.get(`/api/assignments/${id}`),
    update: (id, data) => api.put(`/api/assignments/${id}`, data),
};

export const submissionAPI = {
    submit: (data) => api.post('/api/submissions', data),
    getForAssignment: (assignmentId) => api.get(`/api/submissions/assignment/${assignmentId}`),
    grade: (id, data) => api.put(`/api/submissions/${id}/grade`, data),
    getByStudent: (studentId) => api.get(`/api/submissions/student/${studentId}`),
};

export const announcementAPI = {
    create: (data) => api.post('/api/announcements', data),
    getByCourse: (courseId) => api.get(`/api/announcements/course/${courseId}`),
    update: (id, data) => api.put(`/api/announcements/${id}`, data),
    delete: (id) => api.delete(`/api/announcements/${id}`),
};

export const messageAPI = {
    post: (data) => api.post('/api/messages', data),
    getByCourse: (courseId) => api.get(`/api/messages/course/${courseId}`),
    postComment: (messageId, data) => api.post(`/api/messages/${messageId}/comments`, data),
    getComments: (messageId) => api.get(`/api/messages/${messageId}/comments`),
};

export default api;
