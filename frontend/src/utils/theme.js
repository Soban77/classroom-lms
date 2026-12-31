const BANNERS = [
    { bg: 'from-blue-600 to-indigo-700', solid: 'bg-blue-600', ring: 'ring-blue-200', accent: 'text-blue-700' },
    { bg: 'from-emerald-600 to-teal-700', solid: 'bg-emerald-600', ring: 'ring-emerald-200', accent: 'text-emerald-700' },
    { bg: 'from-violet-600 to-purple-700', solid: 'bg-violet-600', ring: 'ring-violet-200', accent: 'text-violet-700' },
    { bg: 'from-rose-600 to-pink-700', solid: 'bg-rose-600', ring: 'ring-rose-200', accent: 'text-rose-700' },
    { bg: 'from-amber-600 to-orange-700', solid: 'bg-amber-600', ring: 'ring-amber-200', accent: 'text-amber-700' },
    { bg: 'from-cyan-600 to-sky-700', solid: 'bg-cyan-600', ring: 'ring-cyan-200', accent: 'text-cyan-700' },
    { bg: 'from-slate-700 to-gray-800', solid: 'bg-slate-700', ring: 'ring-slate-200', accent: 'text-slate-700' },
];

export const getCourseBanner = (course) => {
    const key = String(course?.id ?? course?.code ?? course?.name ?? '0');
    let hash = 0;
    for (let i = 0; i < key.length; i++) {
        hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
    }
    return BANNERS[hash % BANNERS.length];
};

export const formatFullName = (person) => {
    if (!person) return 'Unknown User';
    if (person.name && person.name.trim()) return person.name.trim();
    const parts = [person.first_name, person.last_name].filter(Boolean).join(' ').trim();
    return parts || person.email || 'Unknown User';
};

export const getInitials = (person) => {
    const name = formatFullName(person);
    const words = name.split(/\s+/).filter(Boolean);
    if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase();
};

export const isStaffUser = (user) =>
    user?.role === 'instructor' || user?.role === 'admin';

export const formatDueDate = (value) => {
    if (!value) return 'No due date';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return 'Invalid date';
    return d.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    });
};

export const isPastDue = (value) => {
    if (!value) return false;
    const d = new Date(value);
    return !Number.isNaN(d.getTime()) && d.getTime() < Date.now();
};
