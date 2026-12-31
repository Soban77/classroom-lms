import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiPlus, FiLogIn, FiCalendar, FiBookOpen } from 'react-icons/fi';
import { useAuthStore, useCourseStore } from '../store/index';
import { assignmentAPI } from '../utils/api';
import ClassroomShell from '../components/ClassroomShell';
import CourseCard from '../components/CourseCard';
import { CreateOrEditCourseModal, JoinCourseModal } from '../components/CourseModal';
import { CourseGridSkeleton, ErrorState } from '../components/ErrorBoundary';
import { isStaffUser, formatDueDate, isPastDue } from '../utils/theme';
import toast from 'react-hot-toast';

export default function Dashboard() {
    const navigate = useNavigate();
    const { user } = useAuthStore();
    const { courses, loading, error, loadCourses, createCourse, updateCourse, deleteCourse, joinCourseByCode } =
        useCourseStore();

    const [upcoming, setUpcoming] = useState([]);
    const [createModalOpen, setCreateModalOpen] = useState(false);
    const [editingCourse, setEditingCourse] = useState(null);
    const [joinModalOpen, setJoinModalOpen] = useState(false);

    const staff = isStaffUser(user);

    useEffect(() => {
        loadCourses();
        assignmentAPI
            .getUpcoming()
            .then((res) => setUpcoming(Array.isArray(res.data) ? res.data : []))
            .catch(() => setUpcoming([]));
    }, [loadCourses]);

    const handleSaveCourse = async (data) => {
        if (editingCourse) {
            await updateCourse(editingCourse.id, data);
            toast.success('Class updated');
            setEditingCourse(null);
        } else {
            const created = await createCourse(data);
            toast.success(`Created "${created.name}" (${created.code})`);
        }
    };

    const handleJoinClass = async (code) => {
        const result = await joinCourseByCode(code);
        toast.success(result?.message || 'Joined class');
    };

    const handleDeleteCourse = async (course) => {
        if (!window.confirm(`Delete "${course.name}"? This removes all its assignments and submissions.`)) {
            return;
        }
        try {
            await deleteCourse(course.id);
            toast.success('Class deleted');
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Failed to delete class');
        }
    };

    const safeCourses = Array.isArray(courses) ? courses : [];
    const nextDue = upcoming
        .filter((a) => !isPastDue(a.due_date) && (staff || !a.submission_id))
        .slice(0, 4);

    return (
        <ClassroomShell title="Classroom" subtitle="Home">
            <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
                {/* Welcome Header */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
                            Welcome back, {user?.first_name || user?.name || 'there'}
                        </h1>
                        <p className="text-sm text-gray-600 mt-1">
                            {staff
                                ? 'Manage your classes, post classwork, and review student submissions.'
                                : 'Stay on top of your classes, announcements, and upcoming deadlines.'}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <button
                            onClick={() => setJoinModalOpen(true)}
                            className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
                        >
                            <FiLogIn className="h-4 w-4" />
                            Join class
                        </button>
                        {staff && (
                            <button
                                onClick={() => {
                                    setEditingCourse(null);
                                    setCreateModalOpen(true);
                                }}
                                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition"
                            >
                                <FiPlus className="h-4 w-4" />
                                Create class
                            </button>
                        )}
                    </div>
                </div>

                {/* Upcoming Strip */}
                {nextDue.length > 0 && (
                    <section className="rounded-xl border border-gray-200 bg-white p-4 sm:p-5">
                        <div className="flex items-center justify-between mb-3">
                            <h2 className="text-sm font-semibold text-gray-800 flex items-center gap-2">
                                <FiCalendar className="h-4 w-4 text-blue-600" />
                                Coming up soon
                            </h2>
                            <button
                                onClick={() => navigate(staff ? '/calendar' : '/todo')}
                                className="text-xs font-medium text-blue-600 hover:underline"
                            >
                                View all
                            </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            {nextDue.map((item) => (
                                <button
                                    key={item.id}
                                    onClick={() => navigate(`/assignment/${item.id}`)}
                                    className="text-left rounded-lg border border-gray-200 p-3 hover:border-blue-300 hover:bg-blue-50/40 transition"
                                >
                                    <p className="text-xs font-medium text-blue-700 truncate">{item.course_name}</p>
                                    <p className="text-sm font-semibold text-gray-900 truncate mt-0.5">{item.title}</p>
                                    <p className="text-xs text-gray-500 mt-1">Due {formatDueDate(item.due_date)}</p>
                                </button>
                            ))}
                        </div>
                    </section>
                )}

                {/* Classes Grid */}
                <section>
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-lg font-semibold text-gray-900">
                            {staff ? 'Classes you teach' : 'Your classes'}
                        </h2>
                        {safeCourses.length > 0 && (
                            <button
                                onClick={() => navigate('/courses')}
                                className="text-sm text-blue-600 hover:underline"
                            >
                                Manage all
                            </button>
                        )}
                    </div>

                    {loading ? (
                        <CourseGridSkeleton count={6} />
                    ) : error ? (
                        <ErrorState
                            title="Could not load your classes"
                            message={error}
                            onRetry={loadCourses}
                        />
                    ) : safeCourses.length === 0 ? (
                        <div className="rounded-2xl border-2 border-dashed border-gray-300 bg-white p-12 text-center">
                            <FiBookOpen className="mx-auto h-12 w-12 text-gray-400 mb-3" />
                            <h3 className="text-lg font-semibold text-gray-800">No classes yet</h3>
                            <p className="text-sm text-gray-500 mt-1 max-w-md mx-auto">
                                {staff
                                    ? 'Create your first class to share announcements, post assignments, and invite students with a class code.'
                                    : 'Join a class using the class code from your instructor to see stream updates and classwork.'}
                            </p>
                            <div className="mt-6 flex items-center justify-center gap-3">
                                <button
                                    onClick={() => setJoinModalOpen(true)}
                                    className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                                >
                                    Join a class
                                </button>
                                {staff && (
                                    <button
                                        onClick={() => {
                                            setEditingCourse(null);
                                            setCreateModalOpen(true);
                                        }}
                                        className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                                    >
                                        Create class
                                    </button>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                            {safeCourses.map((course) => (
                                <CourseCard
                                    key={course.id}
                                    course={course}
                                    onEdit={(c) => {
                                        setEditingCourse(c);
                                        setCreateModalOpen(true);
                                    }}
                                    onDelete={handleDeleteCourse}
                                />
                            ))}
                        </div>
                    )}
                </section>
            </div>

            <CreateOrEditCourseModal
                isOpen={createModalOpen}
                initialCourse={editingCourse}
                onClose={() => {
                    setCreateModalOpen(false);
                    setEditingCourse(null);
                }}
                onSubmit={handleSaveCourse}
            />
            <JoinCourseModal
                isOpen={joinModalOpen}
                onClose={() => setJoinModalOpen(false)}
                onSubmit={handleJoinClass}
            />
        </ClassroomShell>
    );
}
