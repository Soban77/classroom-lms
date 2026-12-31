import { useParams, useNavigate } from 'react-router-dom';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FiArrowLeft, FiUpload, FiEdit2, FiCalendar, FiAward, FiCheckCircle, FiAlertTriangle } from 'react-icons/fi';
import { useAuthStore } from '../store/index';
import ClassroomShell from '../components/ClassroomShell';
import Avatar from '../components/Avatar';
import { ErrorState, ListSkeleton } from '../components/ErrorBoundary';
import { assignmentAPI, submissionAPI, getErrorMessage, getRetryAfterSeconds } from '../utils/api';
import { formatDueDate, formatFullName, isStaffUser } from '../utils/theme';
import toast from 'react-hot-toast';

export default function AssignmentDetail() {
    const { assignmentId } = useParams();
    const navigate = useNavigate();
    const { user } = useAuthStore();

    const [assignment, setAssignment] = useState(null);
    const [submissions, setSubmissions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [actionError, setActionError] = useState('');
    const [retryAfterSec, setRetryAfterSec] = useState(0);
    const [submissionText, setSubmissionText] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [gradingId, setGradingId] = useState(null);

    const loadingRef = useRef(false);
    const lastLoadedKeyRef = useRef('');

    const staff = isStaffUser(user);

    useEffect(() => {
        if (retryAfterSec <= 0) return undefined;
        const timer = window.setInterval(() => {
            setRetryAfterSec((prev) => (prev > 1 ? prev - 1 : 0));
        }, 1000);
        return () => window.clearInterval(timer);
    }, [retryAfterSec]);

    const captureRetryAfter = (err) => {
        if (err?.response?.status === 429) {
            setRetryAfterSec(getRetryAfterSeconds(err) || 30);
        }
    };

    const loadAssignmentData = useCallback(async ({ force = false } = {}) => {
        const key = `${assignmentId}:${staff ? 'staff' : 'student'}`;
        if (loadingRef.current) return;
        if (!force && lastLoadedKeyRef.current === key) return;

        loadingRef.current = true;
        setLoading(true);
        setError('');
        try {
            const assignmentRes = await assignmentAPI.getById(assignmentId);
            setAssignment(assignmentRes.data);

            if (assignmentRes.data?.submission) {
                setSubmissionText(assignmentRes.data.submission.submission_text || '');
            }

            if (staff) {
                const submissionsRes = await submissionAPI.getForAssignment(assignmentId);
                setSubmissions(Array.isArray(submissionsRes.data) ? submissionsRes.data : []);
            }
            lastLoadedKeyRef.current = key;
        } catch (err) {
            captureRetryAfter(err);
            setError(getErrorMessage(err, 'Failed to load assignment details.'));
        } finally {
            loadingRef.current = false;
            setLoading(false);
        }
    }, [assignmentId, staff]);

    useEffect(() => {
        loadAssignmentData();
    }, [loadAssignmentData]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (submitting || retryAfterSec > 0) return;

        if (!submissionText.trim()) {
            toast.error('Please enter your work before submitting');
            return;
        }

        setSubmitting(true);
        setActionError('');
        try {
            const res = await submissionAPI.submit({
                assignment_id: Number(assignmentId),
                submission_text: submissionText.trim(),
            });
            // Update local state directly from the POST response to avoid an extra refetch
            setAssignment((prev) => (prev ? { ...prev, submission: res.data } : prev));
            setSubmissionText(res.data?.submission_text ?? submissionText.trim());
            toast.success('Assignment turned in!');
        } catch (err) {
            captureRetryAfter(err);
            const message = getErrorMessage(err, 'Failed to submit assignment');
            setActionError(message);
            toast.error(message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleGradeSubmission = async (submissionId, grade, feedback) => {
        if (retryAfterSec > 0) return;
        setActionError('');
        try {
            const res = await submissionAPI.grade(submissionId, { grade: Number(grade), feedback });
            // Update graded row in place instead of refetching the full assignment + submissions list
            setSubmissions((prev) =>
                prev.map((s) => (s.id === submissionId ? { ...s, ...res.data } : s))
            );
            toast.success('Grade saved and student notified');
            setGradingId(null);
        } catch (err) {
            captureRetryAfter(err);
            const message = getErrorMessage(err, 'Failed to save grade');
            setActionError(message);
            toast.error(message);
        }
    };

    return (
        <ClassroomShell
            title={assignment?.course_name || 'Classroom'}
            subtitle={assignment?.title || 'Assignment'}
        >
            <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-6">
                <button
                    onClick={() =>
                        assignment?.course_id ? navigate(`/course/${assignment.course_id}`) : navigate(-1)
                    }
                    className="inline-flex items-center gap-2 text-sm text-blue-600 hover:underline"
                >
                    <FiArrowLeft className="h-4 w-4" />
                    {assignment?.course_name ? `Back to ${assignment.course_name}` : 'Back'}
                </button>

                {loading ? (
                    <ListSkeleton rows={4} />
                ) : error || !assignment ? (
                    <ErrorState
                        title={retryAfterSec > 0 ? 'Rate limit reached (429)' : 'Could not load assignment'}
                        message={
                            retryAfterSec > 0
                                ? `${error} You can retry in ${retryAfterSec}s.`
                                : error || 'Assignment not found.'
                        }
                        onRetry={retryAfterSec > 0 ? undefined : () => loadAssignmentData({ force: true })}
                    />
                ) : (
                    <>
                        {actionError && (
                            <div
                                role="alert"
                                className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 flex items-start gap-2.5"
                            >
                                <FiAlertTriangle className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
                                <span>
                                    {actionError}
                                    {retryAfterSec > 0 && ` Retry available in ${retryAfterSec}s.`}
                                </span>
                            </div>
                        )}
                        {/* Assignment Header */}
                        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
                                {assignment.title}
                            </h1>
                            <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-gray-500">
                                <span className="inline-flex items-center gap-1.5">
                                    <FiCalendar className="h-4 w-4" />
                                    Due {formatDueDate(assignment.due_date)}
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <FiAward className="h-4 w-4" />
                                    {assignment.points ?? 100} points
                                </span>
                                <span>Posted by {formatFullName(assignment)}</span>
                            </div>
                            <div className="mt-5 pt-4 border-t border-gray-100 text-sm text-gray-700 whitespace-pre-wrap">
                                {assignment.description || 'No additional instructions provided.'}
                            </div>
                        </div>

                        {/* Student Submission */}
                        {!staff && (
                            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
                                <div className="flex items-center justify-between">
                                    <h2 className="text-lg font-semibold text-gray-900">Your work</h2>
                                    {assignment.submission ? (
                                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                                            <FiCheckCircle className="h-3.5 w-3.5" />
                                            Turned in{assignment.submission.is_late ? ' (Late)' : ''}
                                        </span>
                                    ) : (
                                        <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                                            Assigned
                                        </span>
                                    )}
                                </div>

                                <form onSubmit={handleSubmit} className="space-y-4">
                                    <textarea
                                        value={submissionText}
                                        onChange={(e) => setSubmissionText(e.target.value)}
                                        placeholder="Write your response or paste links to your work..."
                                        rows="6"
                                        className="w-full rounded-xl border border-gray-300 p-4 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 resize-none"
                                    />
                                    <button
                                        type="submit"
                                        disabled={submitting || retryAfterSec > 0}
                                        className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 transition"
                                    >
                                        <FiUpload className="h-4 w-4" />
                                        {submitting
                                            ? 'Submitting...'
                                            : retryAfterSec > 0
                                            ? `Wait ${retryAfterSec}s...`
                                            : assignment.submission
                                            ? 'Resubmit work'
                                            : 'Turn in'}
                                    </button>
                                </form>

                                {assignment.submission?.grade !== null &&
                                    assignment.submission?.grade !== undefined && (
                                        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                                            <p className="text-xs font-medium uppercase tracking-wider text-emerald-700">
                                                Grade returned
                                            </p>
                                            <p className="text-2xl font-bold text-emerald-800 mt-1">
                                                {assignment.submission.grade} / {assignment.points ?? 100}
                                            </p>
                                            {assignment.submission.feedback && (
                                                <p className="mt-2 text-sm text-emerald-900">
                                                    {assignment.submission.feedback}
                                                </p>
                                            )}
                                        </div>
                                    )}
                            </div>
                        )}

                        {/* Instructor Submissions List */}
                        {staff && (
                            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
                                <h2 className="text-lg font-semibold text-gray-900">
                                    Student submissions ({submissions.length})
                                </h2>

                                {submissions.length === 0 ? (
                                    <p className="text-sm text-gray-500 py-6 text-center">
                                        No student submissions yet.
                                    </p>
                                ) : (
                                    <div className="space-y-4">
                                        {submissions.map((sub) => (
                                            <div
                                                key={sub.id}
                                                className="rounded-xl border border-gray-200 p-4 space-y-3"
                                            >
                                                <div className="flex items-start justify-between gap-3">
                                                    <div className="flex items-center gap-3">
                                                        <Avatar person={sub} size="sm" />
                                                        <div>
                                                            <p className="text-sm font-semibold text-gray-900">
                                                                {formatFullName(sub)}
                                                            </p>
                                                            <p className="text-xs text-gray-500">
                                                                {sub.email} · Submitted{' '}
                                                                {new Date(sub.submitted_at).toLocaleString()}
                                                                {sub.is_late && (
                                                                    <span className="ml-1.5 font-medium text-red-600">
                                                                        (Late)
                                                                    </span>
                                                                )}
                                                            </p>
                                                        </div>
                                                    </div>

                                                    <div className="text-right">
                                                        {sub.grade !== null && sub.grade !== undefined ? (
                                                            <span className="text-base font-bold text-emerald-700">
                                                                {sub.grade}/{assignment.points ?? 100}
                                                            </span>
                                                        ) : (
                                                            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                                                                Not graded
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>

                                                <p className="rounded-lg bg-gray-50 p-3 text-sm text-gray-700 whitespace-pre-wrap">
                                                    {sub.submission_text}
                                                </p>

                                                {sub.feedback && gradingId !== sub.id && (
                                                    <p className="text-xs text-gray-600">
                                                        <span className="font-semibold">Feedback:</span> {sub.feedback}
                                                    </p>
                                                )}

                                                {gradingId === sub.id ? (
                                                    <GradingForm
                                                        submission={sub}
                                                        maxPoints={assignment.points ?? 100}
                                                        onSubmit={(grade, feedback) =>
                                                            handleGradeSubmission(sub.id, grade, feedback)
                                                        }
                                                        onCancel={() => setGradingId(null)}
                                                    />
                                                ) : (
                                                    <button
                                                        onClick={() => setGradingId(sub.id)}
                                                        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                                                    >
                                                        <FiEdit2 className="h-3.5 w-3.5" />
                                                        {sub.grade !== null && sub.grade !== undefined
                                                            ? 'Edit grade'
                                                            : 'Grade'}
                                                    </button>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </>
                )}
            </div>
        </ClassroomShell>
    );
}

function GradingForm({ submission, maxPoints, onSubmit, onCancel }) {
    const [grade, setGrade] = useState(
        submission.grade !== null && submission.grade !== undefined ? String(submission.grade) : ''
    );
    const [feedback, setFeedback] = useState(submission.feedback || '');
    const [saving, setSaving] = useState(false);

    const handleSave = async (e) => {
        e.preventDefault();
        if (grade === '' || Number.isNaN(Number(grade)) || Number(grade) < 0) {
            toast.error('Enter a valid non-negative grade');
            return;
        }
        setSaving(true);
        await onSubmit(grade, feedback);
        setSaving(false);
    };

    return (
        <form onSubmit={handleSave} className="rounded-xl bg-gray-50 border border-gray-200 p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                        Grade (out of {maxPoints})
                    </label>
                    <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={grade}
                        onChange={(e) => setGrade(e.target.value)}
                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    />
                </div>
                <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-gray-600 mb-1">Feedback</label>
                    <input
                        type="text"
                        value={feedback}
                        onChange={(e) => setFeedback(e.target.value)}
                        placeholder="Optional feedback for student..."
                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    />
                </div>
            </div>
            <div className="flex justify-end gap-2">
                <button
                    type="button"
                    onClick={onCancel}
                    className="rounded-lg px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-200"
                >
                    Cancel
                </button>
                <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                    {saving ? 'Saving...' : 'Save grade'}
                </button>
            </div>
        </form>
    );
}
