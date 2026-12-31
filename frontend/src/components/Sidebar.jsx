import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/index';
import { FiMenu, FiLogOut, FiHome, FiBook, FiFileText } from 'react-icons/fi';
import { useState } from 'react';

export default function Sidebar() {
    const navigate = useNavigate();
    const { user, logout } = useAuthStore();
    const [isMobileOpen, setIsMobileOpen] = useState(false);

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    const menuItems = [
        { icon: FiHome, label: 'Dashboard', path: '/dashboard' },
        { icon: FiBook, label: 'Courses', path: '/courses' },
        ...(user?.role === 'instructor' ? [
            { icon: FiFileText, label: 'My Assignments', path: '/assignments' },
        ] : []),
    ];

    return (
        <>
            {/* Mobile Menu Button */}
            <button
                onClick={() => setIsMobileOpen(!isMobileOpen)}
                className="md:hidden fixed top-4 left-4 z-50 p-2 bg-blue-600 text-white rounded-lg"
            >
                <FiMenu className="h-6 w-6" />
            </button>

            {/* Sidebar */}
            <aside
                className={`${
                    isMobileOpen ? 'translate-x-0' : '-translate-x-full'
                } md:translate-x-0 transition-transform fixed md:relative w-64 bg-gray-900 text-white h-screen p-6 z-40`}
            >
                <div className="mb-8">
                    <h1 className="text-2xl font-bold">Classroom</h1>
                    <p className="text-sm text-gray-400">{user?.role === 'instructor' ? 'Instructor' : 'Student'}</p>
                </div>

                <nav className="space-y-2 mb-8">
                    {menuItems.map((item, idx) => (
                        <button
                            key={idx}
                            onClick={() => {
                                navigate(item.path);
                                setIsMobileOpen(false);
                            }}
                            className="w-full flex items-center space-x-3 px-4 py-2 rounded-lg hover:bg-gray-800 transition"
                        >
                            <item.icon className="h-5 w-5" />
                            <span>{item.label}</span>
                        </button>
                    ))}
                </nav>

                {/* User Profile */}
                <div className="border-t border-gray-700 pt-4">
                    <div className="flex items-center space-x-3 mb-4">
                        <img
                            src={user?.profile_picture || '/avatar.png'}
                            alt={user?.name}
                            className="h-10 w-10 rounded-full"
                        />
                        <div className="flex-1 text-sm">
                            <p className="font-medium">{user?.name}</p>
                            <p className="text-gray-400">{user?.email}</p>
                        </div>
                    </div>
                    <button
                        onClick={handleLogout}
                        className="w-full flex items-center space-x-3 px-4 py-2 rounded-lg hover:bg-red-600 transition text-red-500 hover:text-white"
                    >
                        <FiLogOut className="h-5 w-5" />
                        <span>Logout</span>
                    </button>
                </div>
            </aside>

            {/* Overlay for mobile */}
            {isMobileOpen && (
                <div
                    className="fixed inset-0 bg-black bg-opacity-50 md:hidden z-30"
                    onClick={() => setIsMobileOpen(false)}
                />
            )}
        </>
    );
}
