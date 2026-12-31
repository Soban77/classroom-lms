import { useEffect, useMemo, useState } from 'react';
import { FiPlus, FiLogIn, FiSearch, FiBookOpen } from 'react-icons/fi';
import { useAuthStore, useCourseStore } from '../store/index';
import ClassroomShell from '../components/ClassroomShell';
import CourseCard from '../components/CourseCard';
import { CreateOrEditCourseModal, JoinCourseModal } from '../components/CourseModal';
import { CourseGridSkeleton, ErrorState } from '../components/ErrorBoundary';
import { isStaffUser } from '../utils/theme';
import toast from 'react-hot-toast';

export default function Courses() {
    const { user } = useAuthStore();
    const { courses, loading, error, loadCourses, createCourse, updateCourse, deleteCourse, joinCourseByCode } =
        useCourseStore();

    const [search, setSearch] = useState('');
    const [createModalOpen, setCreateModalOpen] = useState(false);
    const [editingCourse, setEditingCourse] = useState(null);
    const [joinModalOpen, setJoinModalOpen] = useState(false);

    const staff = isStaffUser(user);

    useEffect(() => {
        loadCourses();
    }, [loadCourses]);

    const filteredCourses = useMemo(() => {
        const list = Array.isArray(courses) ? courses : [];
        const q = search.trim().toLowerCase();
        if (!q) return list;
        return list.filter((c) =>
            [c.name, c.code, c.section, c.subject, c.room, c.first_name, c.last_name]
                .filter(Boolean)
                .some((field) => String(field).toLowerCase().includes(q))
        );
    }, [courses, search]);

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
        if (!window.confirm(`Delete "${course.name}"?`)) return;
        try {
            await deleteCourse(course.id);
            toast.success('Class deleted');
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Failed to delete class');
        }
    };

    return (
        <ClassroomShell title="Classroom" subtitle="Classes">
            <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Classes</h1>
                        <p className="text-sm text-gray-600 mt-1">
                            {filteredCourses.length} {filteredCourses.length === 1 ? 'class' : 'classes'} available
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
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

                {/* Search */}
                <div className="relative max-w-md">
                    <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search by class name, code, section, or teacher..."
                        className="w-full rounded-lg border border-gray-300 bg-white pl-10 pr-4 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    />
                </div>

                {loading ? (
                    <CourseGridSkeleton count={6} />
                ) : error ? (
                    <ErrorState
                        title="Failed to load classes"
                        message={error}
                        onRetry={loadCourses}
                    />
                ) : filteredCourses.length === 0 ? (
                    <div className="rounded-2xl border-2 border-dashed border-gray-300 bg-white p-12 text-center">
                        <FiBookOpen className="mx-auto h-12 w-12 text-gray-400 mb-3" />
                        <h3 className="text-lg font-semibold text-gray-800">
                            {search.trim() ? 'No matching classes found' : 'No classes yet'}
                        </h3>
                        <p className="text-sm text-gray-500 mt-1">
                            {search.trim()
                                ? 'Try clearing your search query.'
                                : staff
                                ? 'Create a class to get started.'
                                : 'Use a class code from your instructor to join.'}
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filteredCourses.map((course) => (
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
