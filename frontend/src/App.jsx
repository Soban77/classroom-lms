import { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { Toaster } from 'react-hot-toast';
import { useAuthStore } from './store/index';
import { ErrorBoundary, ErrorState } from './components/ErrorBoundary';

import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Courses from './pages/Courses';
import CourseDetail from './pages/CourseDetail';
import AssignmentDetail from './pages/AssignmentDetail';
import Assignments from './pages/Assignments';
import CalendarTodo from './pages/CalendarTodo';

function ProtectedRoute({ children }) {
    const { user, token, authChecked, error, checkAuth } = useAuthStore();
    const [checking, setChecking] = useState(!authChecked || (Boolean(token) && !user));

    useEffect(() => {
        let active = true;
        const run = async () => {
            if (!authChecked || (token && !user)) {
                await checkAuth();
            }
            if (active) setChecking(false);
        };
        run();
        return () => {
            active = false;
        };
    }, [token, user, authChecked, checkAuth]);

    if (checking) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 gap-3">
                <div className="animate-spin rounded-full h-10 w-10 border-2 border-blue-600 border-t-transparent" />
                <p className="text-sm text-gray-500">Loading your Classroom...</p>
            </div>
        );
    }

    if (token && !user && error) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
                <div className="max-w-md w-full">
                    <ErrorState
                        title="Unable to verify session"
                        message={error}
                        onRetry={() => {
                            setChecking(true);
                            checkAuth().finally(() => setChecking(false));
                        }}
                    />
                </div>
            </div>
        );
    }

    if (!token || !user) {
        return <Navigate to="/login" replace />;
    }

    return <ErrorBoundary>{children}</ErrorBoundary>;
}

function NotFoundPage() {
    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
            <div className="max-w-md w-full rounded-2xl bg-white border border-gray-200 shadow-sm p-8 text-center">
                <p className="text-5xl font-bold text-blue-600 mb-2">404</p>
                <h1 className="text-xl font-semibold text-gray-900">Page not found</h1>
                <p className="text-sm text-gray-600 mt-2">
                    The link you followed does not exist in Classroom.
                </p>
                <Link
                    to="/dashboard"
                    className="mt-6 inline-block rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 transition"
                >
                    Go to Home
                </Link>
            </div>
        </div>
    );
}

function App() {
    const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();

    if (!googleClientId) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
                <div className="max-w-md w-full rounded-xl border border-red-200 bg-red-50 p-6 text-red-800">
                    <h1 className="text-lg font-semibold mb-2">Google Sign-In Configuration Missing</h1>
                    <p className="text-sm">
                        <code>VITE_GOOGLE_CLIENT_ID</code> is not set in <code>frontend/.env</code>. Add your Web OAuth
                        Client ID and restart the Vite dev server.
                    </p>
                </div>
            </div>
        );
    }

    return (
        <ErrorBoundary>
            <GoogleOAuthProvider clientId={googleClientId}>
                <Router>
                    <Routes>
                        {/* Public Routes */}
                        <Route path="/login" element={<Login />} />

                        {/* Protected Routes */}
                        <Route
                            path="/dashboard"
                            element={
                                <ProtectedRoute>
                                    <Dashboard />
                                </ProtectedRoute>
                            }
                        />
                        <Route
                            path="/courses"
                            element={
                                <ProtectedRoute>
                                    <Courses />
                                </ProtectedRoute>
                            }
                        />
                        <Route
                            path="/calendar"
                            element={
                                <ProtectedRoute>
                                    <CalendarTodo mode="calendar" />
                                </ProtectedRoute>
                            }
                        />
                        <Route
                            path="/todo"
                            element={
                                <ProtectedRoute>
                                    <CalendarTodo mode="todo" />
                                </ProtectedRoute>
                            }
                        />
                        <Route
                            path="/course/:courseId"
                            element={
                                <ProtectedRoute>
                                    <CourseDetail />
                                </ProtectedRoute>
                            }
                        />
                        <Route
                            path="/assignment/:assignmentId"
                            element={
                                <ProtectedRoute>
                                    <AssignmentDetail />
                                </ProtectedRoute>
                            }
                        />
                        <Route
                            path="/assignments"
                            element={
                                <ProtectedRoute>
                                    <Assignments />
                                </ProtectedRoute>
                            }
                        />

                        {/* Root & Fallback */}
                        <Route path="/" element={<Navigate to="/dashboard" replace />} />
                        <Route path="*" element={<NotFoundPage />} />
                    </Routes>
                    <Toaster position="top-center" reverseOrder={false} />
                </Router>
            </GoogleOAuthProvider>
        </ErrorBoundary>
    );
}

export default App;
