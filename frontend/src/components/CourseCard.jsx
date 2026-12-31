import { useNavigate } from 'react-router-dom';
import { FiTrash2, FiEdit2, FiCopy, FiUsers, FiFileText } from 'react-icons/fi';
import { useAuthStore } from '../store/index';
import Avatar from './Avatar';
import { getCourseBanner, formatFullName, isStaffUser } from '../utils/theme';
import toast from 'react-hot-toast';

export default function CourseCard({ course, onEdit, onDelete }) {
    const navigate = useNavigate();
    const { user } = useAuthStore();
    const banner = getCourseBanner(course);
    const canManage = user?.role === 'admin' || user?.id === course.instructor_id || isStaffUser(user) && user?.id === course.instructor_id;

    const handleCopyCode = (e) => {
        e.stopPropagation();
        if (!course.code) return;
        navigator.clipboard
            ?.writeText(course.code)
            .then(() => toast.success(`Copied code ${course.code}`))
            .catch(() => toast.error('Could not copy class code'));
    };

    return (
        <div
            onClick={() => navigate(`/course/${course.id}`)}
            className="group relative bg-white rounded-xl border border-gray-200 hover:shadow-lg transition cursor-pointer overflow-hidden flex flex-col"
        >
            {/* Banner Header */}
            <div className={`relative h-28 bg-gradient-to-br ${banner.bg} p-4 text-white flex flex-col justify-between`}>
                <div className="pr-14">
                    <h3 className="text-lg font-semibold leading-snug truncate group-hover:underline">
                        {course.name || 'Untitled Class'}
                    </h3>
                    {course.section && (
                        <p className="text-xs text-white/90 truncate mt-0.5">{course.section}</p>
                    )}
                </div>
                <p className="text-xs text-white/90 truncate pr-14">
                    {formatFullName(course)}
                </p>

                {/* Overlapping Teacher Avatar */}
                <div className="absolute -bottom-7 right-4">
                    <Avatar
                        person={course}
                        size="lg"
                        className="ring-4 ring-white shadow-sm"
                    />
                </div>
            </div>

            {/* Body */}
            <div className="p-4 pt-6 flex-1 flex flex-col justify-between gap-4">
                <div>
                    <p className="text-sm text-gray-600 line-clamp-2 min-h-[2.5rem]">
                        {course.description || 'No class description provided yet.'}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                        {course.code && (
                            <button
                                onClick={handleCopyCode}
                                className="inline-flex items-center gap-1 rounded-full bg-gray-100 hover:bg-gray-200 px-2.5 py-1 text-xs font-mono text-gray-700 transition"
                                title="Copy class code"
                            >
                                {course.code}
                                <FiCopy className="h-3 w-3" />
                            </button>
                        )}
                        {course.room && (
                            <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs text-blue-700">
                                Room {course.room}
                            </span>
                        )}
                        {course.subject && (
                            <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-600">
                                {course.subject}
                            </span>
                        )}
                    </div>
                </div>

                {/* Footer stats & owner actions */}
                <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-2 text-xs text-gray-500">
                    <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1" title="Students">
                            <FiUsers className="h-3.5 w-3.5" />
                            {course.student_count ?? 0}
                        </span>
                        <span className="inline-flex items-center gap-1" title="Assignments">
                            <FiFileText className="h-3.5 w-3.5" />
                            {course.assignment_count ?? 0}
                        </span>
                    </div>

                    {canManage && (
                        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                            {onEdit && (
                                <button
                                    onClick={() => onEdit(course)}
                                    className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-600 transition"
                                    title="Edit class"
                                    aria-label="Edit class"
                                >
                                    <FiEdit2 className="h-4 w-4" />
                                </button>
                            )}
                            {onDelete && (
                                <button
                                    onClick={() => onDelete(course)}
                                    className="p-1.5 rounded-lg hover:bg-red-50 text-red-600 transition"
                                    title="Delete class"
                                    aria-label="Delete class"
                                >
                                    <FiTrash2 className="h-4 w-4" />
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
