import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiCalendar, FiCheckCircle, FiClock, FiAlertCircle, FiAward } from 'react-icons/fi';
import { useAuthStore } from '../store/index';
import { assignmentAPI, getErrorMessage } from '../utils/api';
import ClassroomShell from '../components/ClassroomShell';
import { ErrorState, ListSkeleton } from '../components/ErrorBoundary';
import { formatDueDate, isPastDue, isStaffUser } from '../utils/theme';

export default function CalendarTodo({ mode = 'calendar' }) {
    const navigate = useNavigate();
    const { user } = useAuthStore();
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [filter, setFilter] = useState(mode === 'todo' ? 'assigned' : 'all');

    const staff = isStaffUser(user);

    const loadUpcoming = async () => {
        setLoading(true);
        setError('');
        try {
            const res = await assignmentAPI.getUpcoming();
            setItems(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            setError(getErrorMessage(err, 'Failed to load assignments.'));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadUpcoming();
    }, []);

    const filtered = items.filter((item) => {
        if (filter === 'all') return true;
        if (staff) {
            if (filter === 'assigned') return !isPastDue(item.due_date);
            if (filter === 'missing') return isPastDue(item.due_date);
            return true;
        }
        const submitted = Boolean(item.submission_id);
        if (filter === 'done') return submitted;
        if (filter === 'missing') return !submitted && isPastDue(item.due_date);
        if (filter === 'assigned') return !submitted && !isPastDue(item.due_date);
        return true;
    });

    const tabs = staff
        ? [
              { id: 'all', label: 'All' },
              { id: 'assigned', label: 'Upcoming' },
              { id: 'missing', label: 'Past due' },
          ]
        : [
              { id: 'assigned', label: 'Assigned' },
              { id: 'missing', label: 'Missing' },
              { id: 'done', label: 'Done' },
              { id: 'all', label: 'All' },
          ];

    return (
        <ClassroomShell
            title="Classroom"
            subtitle={mode === 'todo' ? 'To-do' : 'Calendar'}
        >
            <div className="max-w-5xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
                        {mode === 'todo' ? 'To-do' : 'Calendar & Deadlines'}
                    </h1>
                    <p className="text-sm text-gray-600 mt-1">
                        {staff
                            ? 'Track upcoming and past assignment deadlines across all your classes.'
                            : 'Track assigned, missing, and turned-in work across all enrolled classes.'}
                    </p>
                </div>

                {/* Filter tabs */}
                <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-3">
                    {tabs.map((tab) => (
                        <button
                            key={tab.id}
                            onClick={() => setFilter(tab.id)}
                            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                                filter === tab.id
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {loading ? (
                    <ListSkeleton rows={5} />
                ) : error ? (
                    <ErrorState title="Could not load deadlines" message={error} onRetry={loadUpcoming} />
                ) : filtered.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-gray-300 bg-white p-12 text-center">
                        <FiCalendar className="mx-auto h-10 w-10 text-gray-400 mb-3" />
                        <p className="text-base font-medium text-gray-800">Nothing here right now</p>
                        <p className="text-sm text-gray-500 mt-1">
                            No assignments match this filter.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {filtered.map((item) => {
                            const past = isPastDue(item.due_date);
                            const submitted = Boolean(item.submission_id);

                            return (
                                <button
                                    key={item.id}
                                    onClick={() => navigate(`/assignment/${item.id}`)}
                                    className="w-full text-left rounded-xl border border-gray-200 bg-white p-4 hover:shadow-md hover:border-blue-300 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                >
                                    <div className="min-w-0">
                                        <span className="text-xs font-medium text-blue-700">
                                            {item.course_name} · {item.course_code}
                                        </span>
                                        <h3 className="text-base font-semibold text-gray-900 truncate mt-0.5">
                                            {item.title}
                                        </h3>
                                        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-gray-500">
                                            <span className="inline-flex items-center gap-1">
                                                <FiClock className="h-3.5 w-3.5" />
                                                Due {formatDueDate(item.due_date)}
                                            </span>
                                            <span className="inline-flex items-center gap-1">
                                                <FiAward className="h-3.5 w-3.5" />
                                                {item.points ?? 100} pts
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex-shrink-0">
                                        {staff ? (
                                            <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700">
                                                {item.submission_count ?? 0} submitted
                                            </span>
                                        ) : submitted ? (
                                            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                                                <FiCheckCircle className="h-3.5 w-3.5" />
                                                {item.my_grade !== null && item.my_grade !== undefined
                                                    ? `Graded: ${item.my_grade}/${item.points}`
                                                    : 'Turned in'}
                                            </span>
                                        ) : past ? (
                                            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-medium text-red-700">
                                                <FiAlertCircle className="h-3.5 w-3.5" />
                                                Missing
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                                                Assigned
                                            </span>
                                        )}
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>
        </ClassroomShell>
    );
}
