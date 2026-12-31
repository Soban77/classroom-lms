import { create } from 'zustand';
import { authAPI, courseAPI, getErrorMessage } from '../utils/api';

export const useAuthStore = create((set, get) => ({
    user: null,
    token: localStorage.getItem('token') || null,
    otpChallenge: null,
    loading: false,
    authChecked: false,
    error: null,

    setUser: (user) => set({ user }),
    setToken: (token) => {
        if (token) {
            localStorage.setItem('token', token);
        } else {
            localStorage.removeItem('token');
        }
        set({ token });
    },
    setOtpChallenge: (otpChallenge) => set({ otpChallenge, error: null }),
    clearOtpChallenge: () => set({ otpChallenge: null, error: null }),
    clearError: () => set({ error: null }),

    loginWithGoogleToken: async (googleIdToken) => {
        set({ loading: true, error: null });
        try {
            const response = await authAPI.loginWithGoogle(googleIdToken);
            const data = response?.data || {};

            if (data.requiresOtp && data.challengeToken) {
                const otpChallenge = {
                    challengeToken: data.challengeToken,
                    maskedEmail: data.maskedEmail || 'your email',
                    expiresIn: Number(data.expiresIn) || 300,
                    resendAfter: Number(data.resendAfter) || 60,
                    issuedAt: Date.now(),
                };
                set({ otpChallenge, loading: false, error: null });
                return { requiresOtp: true, otpChallenge };
            }

            if (!data.token || !data.user) {
                throw new Error('Server response is missing auth token or user profile.');
            }

            localStorage.setItem('token', data.token);
            set({ user: data.user, token: data.token, otpChallenge: null, loading: false, authChecked: true, error: null });
            return { requiresOtp: false, user: data.user, token: data.token };
        } catch (error) {
            const message = getErrorMessage(error, 'Failed to authenticate with server.');
            set({ error: message, loading: false });
            throw new Error(message);
        }
    },

    verifyOtp: async (code) => {
        const challenge = get().otpChallenge;
        if (!challenge?.challengeToken) {
            const message = 'Verification session expired. Please sign in again.';
            set({ error: message, otpChallenge: null });
            throw new Error(message);
        }

        set({ loading: true, error: null });
        try {
            const response = await authAPI.verifyOtp(challenge.challengeToken, code);
            const { token, user } = response?.data || {};
            if (!token || !user) {
                throw new Error('Verification succeeded but server did not return a session.');
            }
            localStorage.setItem('token', token);
            set({ user, token, otpChallenge: null, loading: false, authChecked: true, error: null });
            return { token, user };
        } catch (error) {
            const status = error?.response?.status;
            const message = getErrorMessage(error, 'Failed to verify code.');
            if (status === 401 && /expired|sign in again/i.test(message)) {
                set({ otpChallenge: null, error: message, loading: false });
            } else if (status === 429) {
                set({ otpChallenge: null, error: message, loading: false });
            } else {
                set({ error: message, loading: false });
            }
            throw new Error(message);
        }
    },

    resendOtp: async () => {
        const challenge = get().otpChallenge;
        if (!challenge?.challengeToken) {
            const message = 'Verification session expired. Please sign in again.';
            set({ error: message, otpChallenge: null });
            throw new Error(message);
        }

        set({ loading: true, error: null });
        try {
            const response = await authAPI.resendOtp(challenge.challengeToken);
            const data = response?.data || {};
            const nextChallenge = {
                challengeToken: data.challengeToken || challenge.challengeToken,
                maskedEmail: data.maskedEmail || challenge.maskedEmail,
                expiresIn: Number(data.expiresIn) || 300,
                resendAfter: Number(data.resendAfter) || 60,
                issuedAt: Date.now(),
            };
            set({ otpChallenge: nextChallenge, loading: false, error: null });
            return nextChallenge;
        } catch (error) {
            const message = getErrorMessage(error, 'Failed to resend verification code.');
            const retryAfter = error?.response?.data?.retryAfter;
            if (error?.response?.status === 401) {
                set({ otpChallenge: null, error: message, loading: false });
            } else {
                set({ error: message, loading: false });
            }
            const err = new Error(message);
            if (typeof retryAfter === 'number') err.retryAfter = retryAfter;
            throw err;
        }
    },

    logout: async () => {
        try {
            await authAPI.logout();
        } catch (error) {
            console.error('Logout failed:', error);
        } finally {
            localStorage.removeItem('token');
            set({ user: null, token: null, otpChallenge: null, error: null });
        }
    },

    checkAuth: async () => {
        const token = localStorage.getItem('token');
        if (!token) {
            set({ token: null, user: null, authChecked: true });
            return null;
        }

        try {
            const response = await authAPI.getMe();
            set({ user: response.data, token, authChecked: true, error: null });
            return response.data;
        } catch (error) {
            const status = error?.response?.status;
            if (status === 401 || status === 403 || status === 404) {
                localStorage.removeItem('token');
                set({ token: null, user: null, authChecked: true, error: null });
            } else {
                set({ authChecked: true, error: getErrorMessage(error, 'Could not verify your session.') });
            }
            return null;
        }
    },
}));

export const useCourseStore = create((set) => ({
    courses: [],
    currentCourse: null,
    loading: false,
    loaded: false,
    error: null,

    setCourses: (courses) => set({ courses: Array.isArray(courses) ? courses : [] }),
    setCurrentCourse: (course) => set({ currentCourse: course }),
    clearError: () => set({ error: null }),

    loadCourses: async () => {
        set({ loading: true, error: null });
        try {
            const response = await courseAPI.getAll();
            const list = Array.isArray(response?.data) ? response.data : [];
            set({ courses: list, loading: false, loaded: true, error: null });
            return list;
        } catch (error) {
            const message = getErrorMessage(error, 'Failed to load classes.');
            set({ error: message, loading: false, loaded: true });
            return [];
        }
    },

    createCourse: async (courseData) => {
        const response = await courseAPI.create(courseData);
        const created = response.data;
        set((state) => ({ courses: [created, ...state.courses] }));
        return created;
    },

    updateCourse: async (courseId, courseData) => {
        const response = await courseAPI.update(courseId, courseData);
        const updated = response.data;
        set((state) => ({
            courses: state.courses.map((c) => (c.id === updated.id ? updated : c)),
            currentCourse: state.currentCourse?.id === updated.id ? updated : state.currentCourse,
        }));
        return updated;
    },

    deleteCourse: async (courseId) => {
        await courseAPI.delete(courseId);
        set((state) => ({
            courses: state.courses.filter((c) => c.id !== courseId),
            currentCourse: state.currentCourse?.id === courseId ? null : state.currentCourse,
        }));
    },

    joinCourseByCode: async (code) => {
        const response = await courseAPI.joinByCode(code);
        const course = response.data?.course;
        if (course) {
            set((state) => {
                const exists = state.courses.some((c) => c.id === course.id);
                return { courses: exists ? state.courses : [course, ...state.courses] };
            });
        }
        return response.data;
    },

    enrollCourse: async (courseId) => {
        await courseAPI.enroll(courseId);
        const response = await courseAPI.getAll();
        const list = Array.isArray(response?.data) ? response.data : [];
        set({ courses: list });
    },
}));
