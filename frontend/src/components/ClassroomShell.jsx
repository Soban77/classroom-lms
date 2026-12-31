import { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
    FiMenu,
    FiHome,
    FiCalendar,
    FiCheckSquare,
    FiBook,
    FiPlus,
    FiLogOut,
    FiChevronDown,
    FiChevronRight,
    FiFileText,
    FiGrid,
    FiRefreshCw,
} from 'react-icons/fi';
import { useAuthStore, useCourseStore } from '../store/index';
import Avatar from './Avatar';
import { CreateOrEditCourseModal, JoinCourseModal } from './CourseModal';
import { getCourseBanner, formatFullName, isStaffUser } from '../utils/theme';
import toast from 'react-hot-toast';

export default function ClassroomShell({ title = 'Classroom', subtitle = '', children }) {
    const navigate = useNavigate();
    const { user, logout, checkAuth } = useAuthStore();
    const { courses, loaded, loadCourses, createCourse, joinCourseByCode } = useCourseStore();
    const [refreshingRole, setRefreshingRole] = useState(false);

    const [drawerOpen, setDrawerOpen] = useState(true);
    const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
    const [classesExpanded, setClassesExpanded] = useState(true);
    const [plusMenuOpen, setPlusMenuOpen] = useState(false);
    const [profileMenuOpen, setProfileMenuOpen] = useState(false);
    const [createModalOpen, setCreateModalOpen] = useState(false);
    const [joinModalOpen, setJoinModalOpen] = useState(false);

    const plusRef = useRef(null);
    const profileRef = useRef(null);
    const staff = isStaffUser(user);

    useEffect(() => {
        if (user && !loaded) {
            loadCourses();
        }
    }, [user, loaded, loadCourses]);

    const handleRefreshProfile = async () => {
        setRefreshingRole(true);
        const prevRole = user?.role;
        const updated = await checkAuth();
        await loadCourses();
        setRefreshingRole(false);
        if (updated) {
            toast.success(
                updated.role !== prevRole
                    ? `Access updated: ${updated.role}`
                    : `Profile refreshed (${updated.role})`
            );
        }
    };

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (plusRef.current && !plusRef.current.contains(e.target)) setPlusMenuOpen(false);
            if (profileRef.current && !profileRef.current.contains(e.target)) setProfileMenuOpen(false);
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleLogout = async () => {
        await logout();
        navigate('/login', { replace: true });
    };

    const handleCreateClass = async (data) => {
        const created = await createCourse(data);
        toast.success(`Created "${created.name}" (${created.code})`);
        navigate(`/course/${created.id}`);
    };

    const handleJoinClass = async (code) => {
        const result = await joinCourseByCode(code);
        toast.success(result?.message || 'Joined class!');
        if (result?.course?.id) {
            navigate(`/course/${result.course.id}`);
        }
    };

    const navItemClass = ({ isActive }) =>
        `flex items-center gap-3 px-4 py-2.5 rounded-r-full text-sm font-medium transition ${
            isActive
                ? 'bg-blue-50 text-blue-700'
                : 'text-gray-700 hover:bg-gray-100'
        }`;

    const safeCourses = Array.isArray(courses) ? courses : [];

    const sidebarContent = (
        <div className="flex flex-col h-full py-3 pr-2 overflow-y-auto">
            <nav className="space-y-0.5">
                <NavLink to="/dashboard" className={navItemClass} onClick={() => setMobileDrawerOpen(false)}>
                    <FiHome className="h-5 w-5 flex-shrink-0" />
                    <span>Home</span>
                </NavLink>
                <NavLink to="/calendar" className={navItemClass} onClick={() => setMobileDrawerOpen(false)}>
                    <FiCalendar className="h-5 w-5 flex-shrink-0" />
                    <span>Calendar</span>
                </NavLink>
                <NavLink to="/courses" className={navItemClass} onClick={() => setMobileDrawerOpen(false)}>
                    <FiBook className="h-5 w-5 flex-shrink-0" />
                    <span>Classes</span>
                </NavLink>
                {staff ? (
                    <NavLink to="/assignments" className={navItemClass} onClick={() => setMobileDrawerOpen(false)}>
                        <FiFileText className="h-5 w-5 flex-shrink-0" />
                        <span>To review</span>
                    </NavLink>
                ) : (
                    <NavLink to="/todo" className={navItemClass} onClick={() => setMobileDrawerOpen(false)}>
                        <FiCheckSquare className="h-5 w-5 flex-shrink-0" />
                        <span>To-do</span>
                    </NavLink>
                )}
            </nav>

            <div className="my-3 border-t border-gray-200" />

            <button
                onClick={() => setClassesExpanded((prev) => !prev)}
                className="flex items-center gap-2 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-gray-500 hover:text-gray-800"
            >
                {classesExpanded ? (
                    <FiChevronDown className="h-4 w-4" />
                ) : (
                    <FiChevronRight className="h-4 w-4" />
                )}
                <span>{staff ? 'Teaching' : 'Enrolled'}</span>
                <span className="ml-auto text-gray-400">{safeCourses.length}</span>
            </button>

            {classesExpanded && (
                <div className="mt-1 space-y-0.5">
                    {safeCourses.length === 0 ? (
                        <p className="px-4 py-2 text-xs text-gray-400">
                            {staff ? 'No classes created yet.' : 'No classes joined yet.'}
                        </p>
                    ) : (
                        safeCourses.map((course) => {
                            const banner = getCourseBanner(course);
                            return (
                                <NavLink
                                    key={course.id}
                                    to={`/course/${course.id}`}
                                    onClick={() => setMobileDrawerOpen(false)}
                                    className={navItemClass}
                                >
                                    <span
                                        className={`h-7 w-7 rounded-full ${banner.solid} text-white text-xs font-bold flex items-center justify-center flex-shrink-0`}
                                    >
                                        {(course.name || 'C')[0].toUpperCase()}
                                    </span>
                                    <div className="min-w-0">
                                        <p className="truncate text-sm leading-tight">{course.name}</p>
                                        {course.section && (
                                            <p className="truncate text-xs text-gray-500">{course.section}</p>
                                        )}
                                    </div>
                                </NavLink>
                            );
                        })
                    )}
                </div>
            )}
        </div>
    );

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            {/* Persistent Top Bar */}
            <header className="sticky top-0 z-30 h-16 bg-white border-b border-gray-200 px-3 sm:px-5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                    <button
                        onClick={() => {
                            if (window.innerWidth < 768) {
                                setMobileDrawerOpen((v) => !v);
                            } else {
                                setDrawerOpen((v) => !v);
                            }
                        }}
                        className="p-2 rounded-full hover:bg-gray-100 text-gray-600 transition"
                        aria-label="Toggle navigation drawer"
                    >
                        <FiMenu className="h-5 w-5" />
                    </button>

                    <button
                        onClick={() => navigate('/dashboard')}
                        className="flex items-center gap-2.5 text-left min-w-0"
                    >
                        <span className="h-9 w-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center flex-shrink-0 shadow-sm">
                            <FiGrid className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                            <span className="block text-lg font-semibold text-gray-800 truncate leading-tight">
                                {title}
                            </span>
                            {subtitle && (
                                <span className="block text-xs text-gray-500 truncate">{subtitle}</span>
                            )}
                        </div>
                    </button>
                </div>

                {/* Right Actions */}
                <div className="flex items-center gap-1.5 sm:gap-3">
                    {/* Create / Join Class Menu */}
                    <div className="relative" ref={plusRef}>
                        <button
                            onClick={() => setPlusMenuOpen((v) => !v)}
                            className="p-2 rounded-full hover:bg-gray-100 text-gray-700 transition"
                            aria-label="Create or join a class"
                            title="Create or join a class"
                        >
                            <FiPlus className="h-6 w-6" />
                        </button>
                        {plusMenuOpen && (
                            <div className="absolute right-0 mt-2 w-48 rounded-xl bg-white shadow-lg border border-gray-200 py-1.5 z-40">
                                <button
                                    onClick={() => {
                                        setPlusMenuOpen(false);
                                        setJoinModalOpen(true);
                                    }}
                                    className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                                >
                                    Join class
                                </button>
                                {staff && (
                                    <button
                                        onClick={() => {
                                            setPlusMenuOpen(false);
                                            setCreateModalOpen(true);
                                        }}
                                        className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                                    >
                                        Create class
                                    </button>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Profile Dropdown */}
                    <div className="relative" ref={profileRef}>
                        <button
                            onClick={() => setProfileMenuOpen((v) => !v)}
                            className="rounded-full p-0.5 hover:ring-4 hover:ring-gray-100 transition"
                            aria-label="Account menu"
                        >
                            <Avatar person={user} size="sm" />
                        </button>
                        {profileMenuOpen && (
                            <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-white shadow-xl border border-gray-200 p-4 z-40">
                                <div className="flex items-center gap-3 pb-3 border-b border-gray-100">
                                    <Avatar person={user} size="md" />
                                    <div className="min-w-0">
                                        <p className="text-sm font-semibold text-gray-900 truncate">
                                            {formatFullName(user)}
                                        </p>
                                        <p className="text-xs text-gray-500 truncate">{user?.email}</p>
                                        <span className="mt-1 inline-block rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700 capitalize">
                                            {user?.role || 'student'}
                                        </span>
                                    </div>
                                </div>
                                <div className="mt-3 space-y-2">
                                    <button
                                        onClick={handleRefreshProfile}
                                        disabled={refreshingRole}
                                        className="w-full flex items-center justify-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60 transition"
                                    >
                                        <FiRefreshCw className={`h-4 w-4 ${refreshingRole ? 'animate-spin' : ''}`} />
                                        {refreshingRole ? 'Refreshing...' : 'Refresh access'}
                                    </button>
                                    <button
                                        onClick={handleLogout}
                                        className="w-full flex items-center justify-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 transition"
                                    >
                                        <FiLogOut className="h-4 w-4" />
                                        Sign out
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </header>

            <div className="flex flex-1 min-h-0">
                {/* Desktop Collapsible Drawer */}
                <aside
                    className={`hidden md:block bg-white border-r border-gray-200 flex-shrink-0 transition-all duration-200 ${
                        drawerOpen ? 'w-64' : 'w-0 overflow-hidden border-r-0'
                    }`}
                >
                    <div className="w-64 h-[calc(100vh-4rem)] sticky top-16">{sidebarContent}</div>
                </aside>

                {/* Mobile Drawer Overlay */}
                {mobileDrawerOpen && (
                    <div className="fixed inset-0 z-40 md:hidden flex">
                        <div
                            className="fixed inset-0 bg-black/40"
                            onClick={() => setMobileDrawerOpen(false)}
                        />
                        <aside className="relative w-72 max-w-[80vw] bg-white h-full shadow-2xl">
                            {sidebarContent}
                        </aside>
                    </div>
                )}

                {/* Main Content */}
                <main className="flex-1 min-w-0 overflow-x-clip">{children}</main>
            </div>

            <CreateOrEditCourseModal
                isOpen={createModalOpen}
                onClose={() => setCreateModalOpen(false)}
                onSubmit={handleCreateClass}
            />
            <JoinCourseModal
                isOpen={joinModalOpen}
                onClose={() => setJoinModalOpen(false)}
                onSubmit={handleJoinClass}
            />
        </div>
    );
}
