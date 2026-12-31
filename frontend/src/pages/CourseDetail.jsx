import { useParams, useNavigate } from 'react-router-dom';
import { useCallback, useEffect, useState } from 'react';
import {
    FiArrowLeft,
    FiUsers,
    FiFileText,
    FiMessageSquare,
    FiAward,
    FiCopy,
    FiPlus,
    FiTrash2,
    FiSend,
    FiCalendar,
    FiCheckCircle,
    FiAlertCircle,
    FiSpeaker,
} from 'react-icons/fi';
import { useAuthStore } from '../store/index';
import ClassroomShell from '../components/ClassroomShell';
import Avatar from '../components/Avatar';
import { ErrorState, ListSkeleton } from '../components/ErrorBoundary';
import {
    courseAPI,
    announcementAPI,
    messageAPI,
    assignmentAPI,
    getErrorMessage,
} from '../utils/api';
import {
    getCourseBanner,
    formatFullName,
    formatDueDate,
    isPastDue,
    isStaffUser,
} from '../utils/theme';
import toast from 'react-hot-toast';

export default function CourseDetail() {
    const { courseId } = useParams();
    const navigate = useNavigate();
    const { user } = useAuthStore();

    const [activeTab, setActiveTab] = useState('stream');
    const [course, setCourse] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Stream state
    const [announcements, setAnnouncements] = useState([]);
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState('');
    const [postMode, setPostMode] = useState('message'); // 'message' | 'announcement'
    const [announcementTitle, setAnnouncementTitle] = useState('');
    const [posting, setPosting] = useState(false);

    // Comments state
    const [expandedComments, setExpandedComments] = useState({});
    const [commentsByMsg, setCommentsByMsg] = useState({});
    const [commentDrafts, setCommentDrafts] = useState({});

    // Classwork state
    const [assignments, setAssignments] = useState([]);
    const [showCreateAssignment, setShowCreateAssignment] = useState(false);
    const [assignmentForm, setAssignmentForm] = useState({
        title: '',
        description: '',
        due_date: '',
        points: 100,
    });
    const [creatingAssignment, setCreatingAssignment] = useState(false);

    // People state
    const [people, setPeople] = useState({ teachers: [], students: [] });
    const [peopleError, setPeopleError] = useState('');

    // Grades state
    const [gradesData, setGradesData] = useState(null);
    const [gradesError, setGradesError] = useState('');

    const staff = isStaffUser(user) || course?.instructor_id === user?.id;

    const loadCourseData = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const [courseRes, announcementsRes, messagesRes, assignmentsRes] = await Promise.all([
                courseAPI.getById(courseId),
                announcementAPI.getByCourse(courseId),
                messageAPI.getByCourse(courseId),
                assignmentAPI.getByCourse(courseId),
            ]);

            setCourse(courseRes.data);
            setAnnouncements(Array.isArray(announcementsRes.data) ? announcementsRes.data : []);
            setMessages(Array.isArray(messagesRes.data) ? messagesRes.data : []);
            setAssignments(Array.isArray(assignmentsRes.data) ? assignmentsRes.data : []);
        } catch (err) {
            setError(getErrorMessage(err, 'Failed to load class details.'));
        } finally {
            setLoading(false);
        }
    }, [courseId]);

    const loadPeople = useCallback(async () => {
        setPeopleError('');
        try {
            const res = await courseAPI.getPeople(courseId);
            setPeople({
                teachers: Array.isArray(res.data?.teachers) ? res.data.teachers : [],
                students: Array.isArray(res.data?.students) ? res.data.students : [],
            });
        } catch (err) {
            setPeopleError(getErrorMessage(err, 'Failed to load class roster.'));
        }
    }, [courseId]);

    const loadGrades = useCallback(async () => {
        setGradesError('');
        try {
            const res = await courseAPI.getGrades(courseId);
            setGradesData(res.data || null);
        } catch (err) {
            setGradesError(getErrorMessage(err, 'Failed to load grades.'));
        }
    }, [courseId]);

    useEffect(() => {
        loadCourseData();
    }, [loadCourseData]);

    useEffect(() => {
        if (activeTab === 'people') loadPeople();
        if (activeTab === 'grades') loadGrades();
    }, [activeTab, loadPeople, loadGrades]);

    const handleCopyCode = () => {
        if (!course?.code) return;
        navigator.clipboard
            ?.writeText(course.code)
            .then(() => toast.success(`Copied class code ${course.code}`))
            .catch(() => toast.error('Could not copy class code'));
    };

    const handleStreamPost = async (e) => {
        e.preventDefault();
        if (!newMessage.trim()) return;
        if (postMode === 'announcement' && !announcementTitle.trim()) {
            toast.error('Please enter an announcement title');
            return;
        }

        setPosting(true);
        try {
            if (postMode === 'announcement') {
                const res = await announcementAPI.create({
                    course_id: Number(courseId),
                    title: announcementTitle.trim(),
                    content: newMessage.trim(),
                });
                setAnnouncements((prev) => [res.data, ...prev]);
                setAnnouncementTitle('');
                toast.success('Announcement posted');
            } else {
                const res = await messageAPI.post({
                    course_id: Number(courseId),
                    content: newMessage.trim(),
                });
                setMessages((prev) => [res.data, ...prev]);
                toast.success('Post shared with class');
            }
            setNewMessage('');
        } catch (err) {
            toast.error(getErrorMessage(err, 'Failed to post'));
        } finally {
            setPosting(false);
        }
    };

    const handleDeleteAnnouncement = async (id) => {
        if (!window.confirm('Delete this announcement?')) return;
        try {
            await announcementAPI.delete(id);
            setAnnouncements((prev) => prev.filter((a) => a.id !== id));
            toast.success('Announcement deleted');
        } catch (err) {
            toast.error(getErrorMessage(err, 'Failed to delete announcement'));
        }
    };

    const toggleComments = async (messageId) => {
        const nextOpen = !expandedComments[messageId];
        setExpandedComments((prev) => ({ ...prev, [messageId]: nextOpen }));
        if (nextOpen && !commentsByMsg[messageId]) {
            try {
                const res = await messageAPI.getComments(messageId);
                setCommentsByMsg((prev) => ({
                    ...prev,
                    [messageId]: Array.isArray(res.data) ? res.data : [],
                }));
            } catch (err) {
                toast.error(getErrorMessage(err, 'Failed to load comments'));
            }
        }
    };

    const handleAddComment = async (messageId) => {
        const text = (commentDrafts[messageId] || '').trim();
        if (!text) return;
        try {
            const res = await messageAPI.postComment(messageId, { content: text });
            setCommentsByMsg((prev) => ({
                ...prev,
                [messageId]: [...(prev[messageId] || []), res.data],
            }));
            setCommentDrafts((prev) => ({ ...prev, [messageId]: '' }));
            setMessages((prev) =>
                prev.map((m) =>
                    m.id === messageId
                        ? { ...m, comment_count: Number(m.comment_count || 0) + 1 }
                        : m
                )
            );
        } catch (err) {
            toast.error(getErrorMessage(err, 'Failed to post comment'));
        }
    };

    const handleCreateAssignment = async (e) => {
        e.preventDefault();
        if (!assignmentForm.title.trim() || !assignmentForm.due_date) {
            toast.error('Title and due date are required');
            return;
        }
        setCreatingAssignment(true);
        try {
            const res = await assignmentAPI.create({
                course_id: Number(courseId),
                title: assignmentForm.title.trim(),
                description: assignmentForm.description.trim(),
                due_date: assignmentForm.due_date,
                points: Number(assignmentForm.points) || 100,
            });
            setAssignments((prev) => [...prev, res.data]);
            setAssignmentForm({ title: '', description: '', due_date: '', points: 100 });
            setShowCreateAssignment(false);
            toast.success('Assignment created');
        } catch (err) {
            toast.error(getErrorMessage(err, 'Failed to create assignment'));
        } finally {
            setCreatingAssignment(false);
        }
    };

    if (loading) {
        return (
            <ClassroomShell title="Classroom" subtitle="Loading class...">
                <div className="max-w-5xl mx-auto p-6 space-y-6">
                    <div className="h-44 rounded-2xl bg-gray-200 animate-pulse" />
                    <ListSkeleton rows={4} />
                </div>
            </ClassroomShell>
        );
    }

    if (error || !course) {
        return (
            <ClassroomShell title="Classroom" subtitle="Class unavailable">
                <div className="max-w-3xl mx-auto p-6 space-y-4">
                    <button
                        onClick={() => navigate('/courses')}
                        className="inline-flex items-center gap-2 text-sm text-blue-600 hover:underline"
                    >
                        <FiArrowLeft className="h-4 w-4" />
                        Back to Classes
                    </button>
                    <ErrorState
                        title="Could not open this class"
                        message={error || 'This class may have been removed or you may not have access.'}
                        onRetry={loadCourseData}
                    />
                </div>
            </ClassroomShell>
        );
    }

    const banner = getCourseBanner(course);
    const tabs = [
        { id: 'stream', label: 'Stream', icon: FiMessageSquare },
        { id: 'classwork', label: 'Classwork', icon: FiFileText },
        { id: 'people', label: 'People', icon: FiUsers },
        { id: 'grades', label: 'Grades', icon: FiAward },
    ];

    const streamItems = [
        ...announcements.map((a) => ({ ...a, _type: 'announcement' })),
        ...messages.map((m) => ({ ...m, _type: 'message' })),
    ].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    return (
        <ClassroomShell title={course.name} subtitle={course.section || course.code}>
            {/* Sub-header Tabs (sits directly beneath the 64px / h-16 top bar) */}
            <div className="bg-white border-b border-gray-200 sticky top-16 z-20 mb-4 shadow-sm">
                <div className="max-w-5xl mx-auto px-4 sm:px-6 flex items-center justify-between overflow-x-auto">
                    <div className="flex items-center gap-1 sm:gap-2">
                        {tabs.map((tab) => {
                            const Icon = tab.icon;
                            const active = activeTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`inline-flex items-center gap-2 px-4 py-3.5 text-sm font-medium border-b-2 transition whitespace-nowrap ${
                                        active
                                            ? 'border-blue-600 text-blue-600'
                                            : 'border-transparent text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                                    }`}
                                >
                                    <Icon className="h-4 w-4" />
                                    {tab.label}
                                </button>
                            );
                        })}
                    </div>
                    <button
                        onClick={() => navigate('/courses')}
                        className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-gray-800 whitespace-nowrap"
                    >
                        <FiArrowLeft className="h-3.5 w-3.5" />
                        All classes
                    </button>
                </div>
            </div>

            <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-2 pb-10 space-y-6">
                {/* Banner Card */}
                <div className={`rounded-2xl bg-gradient-to-br ${banner.bg} p-6 sm:p-8 text-white shadow-sm`}>
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                        <div>
                            <h1 className="text-2xl sm:text-3xl font-bold">{course.name}</h1>
                            {course.section && (
                                <p className="text-white/90 text-sm sm:text-base mt-1">{course.section}</p>
                            )}
                            {course.description && (
                                <p className="text-white/85 text-sm mt-2 max-w-2xl">{course.description}</p>
                            )}
                            <div className="flex flex-wrap items-center gap-2 mt-4 text-xs">
                                {course.room && (
                                    <span className="rounded-full bg-white/15 px-3 py-1">Room {course.room}</span>
                                )}
                                {course.subject && (
                                    <span className="rounded-full bg-white/15 px-3 py-1">{course.subject}</span>
                                )}
                                <span className="rounded-full bg-white/15 px-3 py-1">
                                    Instructor: {formatFullName(course)}
                                </span>
                            </div>
                        </div>

                        {course.code && (
                            <button
                                onClick={handleCopyCode}
                                className="self-start sm:self-end inline-flex items-center gap-2 rounded-xl bg-white/20 hover:bg-white/30 backdrop-blur px-4 py-2 text-sm font-mono transition"
                                title="Click to copy class code"
                            >
                                <span>{course.code}</span>
                                <FiCopy className="h-4 w-4" />
                            </button>
                        )}
                    </div>
                </div>

                {/* STREAM TAB */}
                {activeTab === 'stream' && (
                    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                        {/* Left Sidebar: Upcoming Box */}
                        <aside className="lg:col-span-1 space-y-4">
                            <div className="rounded-xl border border-gray-200 bg-white p-4">
                                <h3 className="text-sm font-semibold text-gray-800 mb-3">Upcoming</h3>
                                {assignments.filter((a) => !isPastDue(a.due_date)).length === 0 ? (
                                    <p className="text-xs text-gray-500">Woohoo, no work due soon!</p>
                                ) : (
                                    <div className="space-y-2.5">
                                        {assignments
                                            .filter((a) => !isPastDue(a.due_date))
                                            .slice(0, 3)
                                            .map((a) => (
                                                <button
                                                    key={a.id}
                                                    onClick={() => navigate(`/assignment/${a.id}`)}
                                                    className="block w-full text-left hover:bg-gray-50 rounded-lg p-1.5 -mx-1.5"
                                                >
                                                    <p className="text-xs text-gray-500">{formatDueDate(a.due_date)}</p>
                                                    <p className="text-sm font-medium text-gray-900 truncate">{a.title}</p>
                                                </button>
                                            ))}
                                    </div>
                                )}
                                <button
                                    onClick={() => setActiveTab('classwork')}
                                    className="mt-3 text-xs font-medium text-blue-600 hover:underline"
                                >
                                    View all classwork
                                </button>
                            </div>
                        </aside>

                        {/* Main Stream Column */}
                        <div className="lg:col-span-3 space-y-4">
                            {/* Composer */}
                            <form
                                onSubmit={handleStreamPost}
                                className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm space-y-3"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2.5">
                                        <Avatar person={user} size="sm" />
                                        <span className="text-sm font-medium text-gray-700">
                                            {postMode === 'announcement' ? 'Post an announcement' : 'Announce something to your class'}
                                        </span>
                                    </div>
                                    {staff && (
                                        <div className="flex rounded-lg bg-gray-100 p-0.5 text-xs">
                                            <button
                                                type="button"
                                                onClick={() => setPostMode('message')}
                                                className={`px-2.5 py-1 rounded-md font-medium transition ${
                                                    postMode === 'message'
                                                        ? 'bg-white text-gray-900 shadow-sm'
                                                        : 'text-gray-600'
                                                }`}
                                            >
                                                Post
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setPostMode('announcement')}
                                                className={`px-2.5 py-1 rounded-md font-medium transition ${
                                                    postMode === 'announcement'
                                                        ? 'bg-white text-blue-700 shadow-sm'
                                                        : 'text-gray-600'
                                                }`}
                                            >
                                                Announcement
                                            </button>
                                        </div>
                                    )}
                                </div>

                                {postMode === 'announcement' && staff && (
                                    <input
                                        type="text"
                                        value={announcementTitle}
                                        onChange={(e) => setAnnouncementTitle(e.target.value)}
                                        placeholder="Announcement title"
                                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                                    />
                                )}

                                <textarea
                                    rows="3"
                                    value={newMessage}
                                    onChange={(e) => setNewMessage(e.target.value)}
                                    placeholder={
                                        postMode === 'announcement'
                                            ? 'Write your announcement details...'
                                            : 'Share a note, question, or resource link with the class...'
                                    }
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 resize-none"
                                />

                                <div className="flex justify-end">
                                    <button
                                        type="submit"
                                        disabled={posting || !newMessage.trim()}
                                        className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 transition"
                                    >
                                        <FiSend className="h-4 w-4" />
                                        {posting ? 'Posting...' : 'Post'}
                                    </button>
                                </div>
                            </form>

                            {/* Feed Items */}
                            {streamItems.length === 0 ? (
                                <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center">
                                    <FiMessageSquare className="mx-auto h-10 w-10 text-gray-400 mb-2" />
                                    <p className="text-sm font-medium text-gray-700">No posts in the stream yet</p>
                                    <p className="text-xs text-gray-500 mt-1">
                                        Start the conversation by sharing something with the class above.
                                    </p>
                                </div>
                            ) : (
                                streamItems.map((item) =>
                                    item._type === 'announcement' ? (
                                        <article
                                            key={`ann-${item.id}`}
                                            className="rounded-xl border border-blue-200 bg-white p-5 shadow-sm"
                                        >
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="flex items-center gap-3">
                                                    <div className="h-10 w-10 rounded-full bg-blue-600 text-white flex items-center justify-center flex-shrink-0">
                                                        <FiSpeaker className="h-5 w-5" />
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-semibold text-gray-900">
                                                            {item.title}
                                                        </p>
                                                        <p className="text-xs text-gray-500">
                                                            {formatFullName(item)} ·{' '}
                                                            {new Date(item.created_at).toLocaleString()}
                                                        </p>
                                                    </div>
                                                </div>
                                                {(user?.id === item.user_id || user?.role === 'admin') && (
                                                    <button
                                                        onClick={() => handleDeleteAnnouncement(item.id)}
                                                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition"
                                                        title="Delete announcement"
                                                    >
                                                        <FiTrash2 className="h-4 w-4" />
                                                    </button>
                                                )}
                                            </div>
                                            <p className="mt-3 text-sm text-gray-700 whitespace-pre-wrap">
                                                {item.content}
                                            </p>
                                        </article>
                                    ) : (
                                        <article
                                            key={`msg-${item.id}`}
                                            className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
                                        >
                                            <div className="flex items-center gap-3">
                                                <Avatar person={item} size="md" />
                                                <div>
                                                    <p className="text-sm font-semibold text-gray-900">
                                                        {formatFullName(item)}
                                                    </p>
                                                    <p className="text-xs text-gray-500">
                                                        {new Date(item.created_at).toLocaleString()}
                                                    </p>
                                                </div>
                                            </div>
                                            <p className="mt-3 text-sm text-gray-700 whitespace-pre-wrap">
                                                {item.content}
                                            </p>

                                            {/* Comments Toggle */}
                                            <div className="mt-4 pt-3 border-t border-gray-100">
                                                <button
                                                    onClick={() => toggleComments(item.id)}
                                                    className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-600 hover:text-blue-600"
                                                >
                                                    <FiMessageSquare className="h-3.5 w-3.5" />
                                                    {item.comment_count || 0}{' '}
                                                    {Number(item.comment_count) === 1 ? 'class comment' : 'class comments'}
                                                </button>

                                                {expandedComments[item.id] && (
                                                    <div className="mt-3 space-y-3">
                                                        {(commentsByMsg[item.id] || []).map((c) => (
                                                            <div key={c.id} className="flex items-start gap-2.5">
                                                                <Avatar person={c} size="xs" />
                                                                <div className="flex-1 rounded-lg bg-gray-50 px-3 py-2">
                                                                    <p className="text-xs font-semibold text-gray-900">
                                                                        {formatFullName(c)}{' '}
                                                                        <span className="font-normal text-gray-400">
                                                                            · {new Date(c.created_at).toLocaleString()}
                                                                        </span>
                                                                    </p>
                                                                    <p className="text-sm text-gray-700 mt-0.5">{c.content}</p>
                                                                </div>
                                                            </div>
                                                        ))}

                                                        <div className="flex items-center gap-2">
                                                            <Avatar person={user} size="xs" />
                                                            <input
                                                                type="text"
                                                                value={commentDrafts[item.id] || ''}
                                                                onChange={(e) =>
                                                                    setCommentDrafts((prev) => ({
                                                                        ...prev,
                                                                        [item.id]: e.target.value,
                                                                    }))
                                                                }
                                                                onKeyDown={(e) => {
                                                                    if (e.key === 'Enter') {
                                                                        e.preventDefault();
                                                                        handleAddComment(item.id);
                                                                    }
                                                                }}
                                                                placeholder="Add class comment..."
                                                                className="flex-1 rounded-full border border-gray-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                                                            />
                                                            <button
                                                                onClick={() => handleAddComment(item.id)}
                                                                disabled={!(commentDrafts[item.id] || '').trim()}
                                                                className="p-2 rounded-full text-blue-600 hover:bg-blue-50 disabled:text-gray-300"
                                                                aria-label="Send comment"
                                                            >
                                                                <FiSend className="h-4 w-4" />
                                                            </button>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </article>
                                    )
                                )
                            )}
                        </div>
                    </div>
                )}

                {/* CLASSWORK TAB */}
                {activeTab === 'classwork' && (
                    <div className="space-y-5">
                        <div className="flex items-center justify-between">
                            <h2 className="text-lg font-semibold text-gray-900">Assignments & Classwork</h2>
                            {staff && (
                                <button
                                    onClick={() => setShowCreateAssignment((v) => !v)}
                                    className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition"
                                >
                                    <FiPlus className="h-4 w-4" />
                                    Create assignment
                                </button>
                            )}
                        </div>

                        {showCreateAssignment && staff && (
                            <form
                                onSubmit={handleCreateAssignment}
                                className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm space-y-4"
                            >
                                <h3 className="text-base font-semibold text-gray-900">New assignment</h3>
                                <input
                                    type="text"
                                    required
                                    value={assignmentForm.title}
                                    onChange={(e) =>
                                        setAssignmentForm({ ...assignmentForm, title: e.target.value })
                                    }
                                    placeholder="Assignment title"
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                                />
                                <textarea
                                    rows="3"
                                    value={assignmentForm.description}
                                    onChange={(e) =>
                                        setAssignmentForm({ ...assignmentForm, description: e.target.value })
                                    }
                                    placeholder="Instructions (optional)"
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none resize-none"
                                />
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-medium text-gray-600 mb-1">
                                            Due date
                                        </label>
                                        <input
                                            type="datetime-local"
                                            required
                                            value={assignmentForm.due_date}
                                            onChange={(e) =>
                                                setAssignmentForm({ ...assignmentForm, due_date: e.target.value })
                                            }
                                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-600 mb-1">
                                            Points
                                        </label>
                                        <input
                                            type="number"
                                            min="0"
                                            value={assignmentForm.points}
                                            onChange={(e) =>
                                                setAssignmentForm({ ...assignmentForm, points: e.target.value })
                                            }
                                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                                        />
                                    </div>
                                </div>
                                <div className="flex justify-end gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setShowCreateAssignment(false)}
                                        className="rounded-lg px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={creatingAssignment}
                                        className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                                    >
                                        {creatingAssignment ? 'Creating...' : 'Assign'}
                                    </button>
                                </div>
                            </form>
                        )}

                        {assignments.length === 0 ? (
                            <div className="rounded-xl border border-dashed border-gray-300 bg-white p-12 text-center">
                                <FiFileText className="mx-auto h-10 w-10 text-gray-400 mb-2" />
                                <p className="text-sm font-medium text-gray-700">No classwork assigned yet</p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {assignments.map((a) => {
                                    const submitted = Boolean(a.submission_id);
                                    const past = isPastDue(a.due_date);

                                    return (
                                        <button
                                            key={a.id}
                                            onClick={() => navigate(`/assignment/${a.id}`)}
                                            className="w-full text-left rounded-xl border border-gray-200 bg-white p-4 hover:shadow-md hover:border-blue-300 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                        >
                                            <div className="flex items-start gap-3 min-w-0">
                                                <div className={`h-10 w-10 rounded-full ${banner.solid} text-white flex items-center justify-center flex-shrink-0`}>
                                                    <FiFileText className="h-5 w-5" />
                                                </div>
                                                <div className="min-w-0">
                                                    <h3 className="text-sm font-semibold text-gray-900 truncate">
                                                        {a.title}
                                                    </h3>
                                                    {a.description && (
                                                        <p className="text-xs text-gray-500 line-clamp-1 mt-0.5">
                                                            {a.description}
                                                        </p>
                                                    )}
                                                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-gray-500">
                                                        <span className="inline-flex items-center gap-1">
                                                            <FiCalendar className="h-3.5 w-3.5" />
                                                            Due {formatDueDate(a.due_date)}
                                                        </span>
                                                        <span>{a.points ?? 100} points</span>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex-shrink-0">
                                                {staff ? (
                                                    <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700">
                                                        {a.submission_count ?? 0} turned in
                                                    </span>
                                                ) : submitted ? (
                                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                                                        <FiCheckCircle className="h-3.5 w-3.5" />
                                                        {a.my_grade !== null && a.my_grade !== undefined
                                                            ? `${a.my_grade}/${a.points}`
                                                            : 'Turned in'}
                                                    </span>
                                                ) : past ? (
                                                    <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-xs font-medium text-red-700">
                                                        <FiAlertCircle className="h-3.5 w-3.5" />
                                                        Missing
                                                    </span>
                                                ) : (
                                                    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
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
                )}

                {/* PEOPLE TAB */}
                {activeTab === 'people' && (
                    <div className="max-w-3xl mx-auto space-y-8">
                        {peopleError ? (
                            <ErrorState title="Could not load people" message={peopleError} onRetry={loadPeople} />
                        ) : (
                            <>
                                <section>
                                    <h2 className="text-xl font-medium text-blue-700 pb-3 border-b border-blue-600">
                                        Teachers
                                    </h2>
                                    <div className="divide-y divide-gray-200 mt-2">
                                        {people.teachers.map((t) => (
                                            <div key={t.id} className="flex items-center justify-between py-3">
                                                <div className="flex items-center gap-3">
                                                    <Avatar person={t} size="sm" />
                                                    <div>
                                                        <p className="text-sm font-medium text-gray-900">
                                                            {formatFullName(t)}
                                                        </p>
                                                        <p className="text-xs text-gray-500">{t.email}</p>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </section>

                                <section>
                                    <div className="flex items-baseline justify-between pb-3 border-b border-blue-600">
                                        <h2 className="text-xl font-medium text-blue-700">Classmates</h2>
                                        <span className="text-xs font-medium text-blue-700">
                                            {people.students.length}{' '}
                                            {people.students.length === 1 ? 'student' : 'students'}
                                        </span>
                                    </div>
                                    {people.students.length === 0 ? (
                                        <p className="py-8 text-center text-sm text-gray-500">
                                            No students enrolled yet. Share class code{' '}
                                            <span className="font-mono font-semibold">{course.code}</span> to invite students.
                                        </p>
                                    ) : (
                                        <div className="divide-y divide-gray-200 mt-2">
                                            {people.students.map((s) => (
                                                <div key={s.id} className="flex items-center justify-between py-3">
                                                    <div className="flex items-center gap-3">
                                                        <Avatar person={s} size="sm" />
                                                        <div>
                                                            <p className="text-sm font-medium text-gray-900">
                                                                {formatFullName(s)}
                                                            </p>
                                                            <p className="text-xs text-gray-500">{s.email}</p>
                                                        </div>
                                                    </div>
                                                    <span className="text-xs text-gray-400">
                                                        Joined {new Date(s.joined_at).toLocaleDateString()}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </section>
                            </>
                        )}
                    </div>
                )}

                {/* GRADES TAB */}
                {activeTab === 'grades' && (
                    <div className="space-y-4">
                        {gradesError ? (
                            <ErrorState title="Could not load grades" message={gradesError} onRetry={loadGrades} />
                        ) : !gradesData ? (
                            <ListSkeleton rows={4} />
                        ) : gradesData.view === 'instructor' ? (
                            <div className="rounded-xl border border-gray-200 bg-white overflow-x-auto">
                                {gradesData.students.length === 0 || gradesData.assignments.length === 0 ? (
                                    <p className="p-10 text-center text-sm text-gray-500">
                                        Add assignments and enroll students to view the gradebook.
                                    </p>
                                ) : (
                                    <table className="w-full text-sm">
                                        <thead className="bg-gray-50 border-b border-gray-200">
                                            <tr>
                                                <th className="text-left px-4 py-3 font-semibold text-gray-700 sticky left-0 bg-gray-50">
                                                    Student
                                                </th>
                                                {gradesData.assignments.map((a) => (
                                                    <th key={a.id} className="text-left px-4 py-3 font-medium text-gray-700 whitespace-nowrap">
                                                        <button
                                                            onClick={() => navigate(`/assignment/${a.id}`)}
                                                            className="hover:text-blue-600 hover:underline"
                                                        >
                                                            {a.title}
                                                        </button>
                                                        <span className="block text-xs font-normal text-gray-400">
                                                            /{a.points} pts
                                                        </span>
                                                    </th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-200">
                                            {gradesData.students.map((s) => (
                                                <tr key={s.id} className="hover:bg-gray-50">
                                                    <td className="px-4 py-3 sticky left-0 bg-white">
                                                        <div className="flex items-center gap-2.5">
                                                            <Avatar person={s} size="xs" />
                                                            <span className="font-medium text-gray-900 whitespace-nowrap">
                                                                {formatFullName(s)}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    {gradesData.assignments.map((a) => {
                                                        const sub = gradesData.submissions.find(
                                                            (x) => x.student_id === s.id && x.assignment_id === a.id
                                                        );
                                                        return (
                                                            <td key={a.id} className="px-4 py-3 whitespace-nowrap">
                                                                {sub ? (
                                                                    sub.grade !== null && sub.grade !== undefined ? (
                                                                        <span className="font-semibold text-emerald-700">
                                                                            {sub.grade}/{a.points}
                                                                        </span>
                                                                    ) : (
                                                                        <button
                                                                            onClick={() => navigate(`/assignment/${a.id}`)}
                                                                            className="text-xs font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full hover:bg-amber-100"
                                                                        >
                                                                            Needs grading
                                                                        </button>
                                                                    )
                                                                ) : (
                                                                    <span className="text-xs text-gray-400">—</span>
                                                                )}
                                                            </td>
                                                        );
                                                    })}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        ) : (
                            <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
                                {gradesData.assignments.length === 0 ? (
                                    <p className="p-10 text-center text-sm text-gray-500">
                                        No graded classwork yet.
                                    </p>
                                ) : (
                                    <table className="w-full text-sm">
                                        <thead className="bg-gray-50 border-b border-gray-200">
                                            <tr>
                                                <th className="text-left px-4 py-3 font-semibold text-gray-700">Assignment</th>
                                                <th className="text-left px-4 py-3 font-semibold text-gray-700">Status</th>
                                                <th className="text-left px-4 py-3 font-semibold text-gray-700">Grade</th>
                                                <th className="text-left px-4 py-3 font-semibold text-gray-700">Feedback</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-200">
                                            {gradesData.assignments.map((a) => {
                                                const sub = gradesData.submissions.find((x) => x.assignment_id === a.id);
                                                return (
                                                    <tr
                                                        key={a.id}
                                                        onClick={() => navigate(`/assignment/${a.id}`)}
                                                        className="hover:bg-gray-50 cursor-pointer"
                                                    >
                                                        <td className="px-4 py-3 font-medium text-gray-900">{a.title}</td>
                                                        <td className="px-4 py-3">
                                                            {sub ? (
                                                                <span className="text-xs font-medium text-emerald-700">
                                                                    Turned in{sub.is_late ? ' (Late)' : ''}
                                                                </span>
                                                            ) : isPastDue(a.due_date) ? (
                                                                <span className="text-xs font-medium text-red-600">Missing</span>
                                                            ) : (
                                                                <span className="text-xs font-medium text-blue-600">Assigned</span>
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-3 font-semibold text-gray-900">
                                                            {sub?.grade !== null && sub?.grade !== undefined
                                                                ? `${sub.grade}/${a.points}`
                                                                : '—'}
                                                        </td>
                                                        <td className="px-4 py-3 text-gray-600 max-w-xs truncate">
                                                            {sub?.feedback || '—'}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </ClassroomShell>
    );
}
