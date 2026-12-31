import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiPlus, FiCalendar, FiAward, FiFileText } from 'react-icons/fi';
import { useAuthStore } from '../store/index';
import ClassroomShell from '../components/ClassroomShell';
import { ErrorState, ListSkeleton } from '../components/ErrorBoundary';
import { courseAPI, assignmentAPI, getErrorMessage } from '../utils/api';
import { formatDueDate, isStaffUser } from '../utils/theme';
import toast from 'react-hot-toast';

export default function Assignments() {
    const navigate = useNavigate();
    const { user } = useAuthStore();

    const [courses, setCourses] = useState([]);
    const [selectedCourse, setSelectedCourse] = useState('');
    const [assignments, setAssignments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        due_date: '',
        points: 100,
    });

    const staff = isStaffUser(user);

    const loadAssignments = useCallback(async (courseId) => {
        if (!courseId) {
            setAssignments([]);
            return;
        }
        try {
            const res = await assignmentAPI.getByCourse(courseId);
            setAssignments(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            toast.error(getErrorMessage(err, 'Failed to load assignments'));
        }
    }, []);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const res = await courseAPI.getAll();
            const list = Array.isArray(res.data) ? res.data : [];
            const teachable =
                user?.role === 'admin' ? list : list.filter((c) => c.instructor_id === user?.id);
            setCourses(teachable);
            if (teachable.length > 0) {
                const firstId = String(teachable[0].id);
                setSelectedCourse(firstId);
                await loadAssignments(firstId);
            }
        } catch (err) {
            setError(getErrorMessage(err, 'Failed to load classes.'));
        } finally {
            setLoading(false);
        }
    }, [user?.id, user?.role, loadAssignments]);

    useEffect(() => {
        if (staff) {
            loadData();
        } else {
            setLoading(false);
        }
    }, [staff, loadData]);

    const handleCreateAssignment = async (e) => {
        e.preventDefault();
        if (!formData.title.trim() || !formData.due_date || !selectedCourse) {
            toast.error('Please fill in all required fields');
            return;
        }

        try {
            await assignmentAPI.create({
                course_id: Number(selectedCourse),
                title: formData.title.trim(),
                description: formData.description.trim(),
                due_date: formData.due_date,
                points: Number(formData.points) || 100,
            });
            toast.success('Assignment created');
            setFormData({ title: '', description: '', due_date: '', points: 100 });
            setShowCreateForm(false);
            loadAssignments(selectedCourse);
        } catch (err) {
            toast.error(getErrorMessage(err, 'Failed to create assignment'));
        }
    };

    if (!staff) {
        return (
            <ClassroomShell title="Classroom" subtitle="To review">
                <div className="max-w-xl mx-auto p-8 text-center">
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-6">
                        <h2 className="text-lg font-semibold text-amber-900">Instructors only</h2>
                        <p className="text-sm text-amber-800 mt-1">
                            View your upcoming work in the To-do tab instead.
                        </p>
                        <button
                            onClick={() => navigate('/todo')}
                            className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                        >
                            Open To-do
                        </button>
                    </div>
                </div>
            </ClassroomShell>
        );
    }

    return (
        <ClassroomShell title="Classroom" subtitle="To review">
            <div className="max-w-5xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">To review</h1>
                        <p className="text-sm text-gray-600 mt-1">
                            Create assignments and review submissions by class
                        </p>
                    </div>
                    {courses.length > 0 && (
                        <button
                            onClick={() => setShowCreateForm((v) => !v)}
                            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition"
                        >
                            <FiPlus className="h-4 w-4" />
                            New assignment
                        </button>
                    )}
                </div>

                {loading ? (
                    <ListSkeleton rows={4} />
                ) : error ? (
                    <ErrorState title="Could not load assignments" message={error} onRetry={loadData} />
                ) : courses.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-gray-300 bg-white p-12 text-center">
                        <FiFileText className="mx-auto h-10 w-10 text-gray-400 mb-2" />
                        <p className="text-base font-medium text-gray-800">No classes yet</p>
                        <p className="text-sm text-gray-500 mt-1">
                            Create a class first before posting assignments.
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="max-w-md">
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Select class
                            </label>
                            <select
                                value={selectedCourse}
                                onChange={(e) => {
                                    setSelectedCourse(e.target.value);
                                    loadAssignments(e.target.value);
                                }}
                                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                            >
                                {courses.map((course) => (
                                    <option key={course.id} value={course.id}>
                                        {course.name} ({course.code})
                                    </option>
                                ))}
                            </select>
                        </div>

                        {showCreateForm && (
                            <form
                                onSubmit={handleCreateAssignment}
                                className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm space-y-4"
                            >
                                <h2 className="text-lg font-semibold text-gray-900">Create assignment</h2>
                                <input
                                    type="text"
                                    required
                                    placeholder="Assignment title"
                                    value={formData.title}
                                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                                />
                                <textarea
                                    rows="3"
                                    placeholder="Instructions"
                                    value={formData.description}
                                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none resize-none"
                                />
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <input
                                        type="datetime-local"
                                        required
                                        value={formData.due_date}
                                        onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                                        className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                                    />
                                    <input
                                        type="number"
                                        min="0"
                                        placeholder="Points"
                                        value={formData.points}
                                        onChange={(e) => setFormData({ ...formData, points: e.target.value })}
                                        className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                                    />
                                </div>
                                <div className="flex justify-end gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setShowCreateForm(false)}
                                        className="rounded-lg px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700"
                                    >
                                        Create
                                    </button>
                                </div>
                            </form>
                        )}

                        {assignments.length === 0 ? (
                            <div className="rounded-xl border border-dashed border-gray-300 bg-white p-12 text-center">
                                <p className="text-sm text-gray-600">No assignments created for this class yet.</p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {assignments.map((a) => (
                                    <button
                                        key={a.id}
                                        onClick={() => navigate(`/assignment/${a.id}`)}
                                        className="w-full text-left rounded-xl border border-gray-200 bg-white p-4 hover:shadow-md hover:border-blue-300 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                    >
                                        <div className="min-w-0">
                                            <h3 className="font-semibold text-gray-900 truncate">{a.title}</h3>
                                            {a.description && (
                                                <p className="text-sm text-gray-500 line-clamp-1 mt-0.5">{a.description}</p>
                                            )}
                                            <div className="mt-2 flex flex-wrap gap-4 text-xs text-gray-500">
                                                <span className="inline-flex items-center gap-1">
                                                    <FiCalendar className="h-3.5 w-3.5" />
                                                    Due {formatDueDate(a.due_date)}
                                                </span>
                                                <span className="inline-flex items-center gap-1">
                                                    <FiAward className="h-3.5 w-3.5" />
                                                    {a.points ?? 100} points
                                                </span>
                                            </div>
                                        </div>
                                        <span className="flex-shrink-0 rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700">
                                            {a.submission_count ?? 0} submitted
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </>
                )}
            </div>
        </ClassroomShell>
    );
}
