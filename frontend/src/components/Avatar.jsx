import { useState } from 'react';
import { getInitials, formatFullName } from '../utils/theme';

const SIZE_MAP = {
    xs: 'h-6 w-6 text-[10px]',
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-14 w-14 text-lg',
    xl: 'h-16 w-16 text-xl',
};

export default function Avatar({ person, src, alt, size = 'md', className = '' }) {
    const [imgError, setImgError] = useState(false);
    const imageUrl = src ?? person?.profile_picture;
    const label = alt || formatFullName(person);
    const initials = getInitials(person || { name: label });
    const sizeClass = SIZE_MAP[size] || SIZE_MAP.md;

    if (imageUrl && !imgError) {
        return (
            <img
                src={imageUrl}
                alt={label}
                onError={() => setImgError(true)}
                className={`${sizeClass} rounded-full object-cover bg-gray-100 flex-shrink-0 ${className}`}
                referrerPolicy="no-referrer"
            />
        );
    }

    return (
        <div
            aria-label={label}
            title={label}
            className={`${sizeClass} rounded-full bg-blue-600 text-white font-semibold flex items-center justify-center flex-shrink-0 select-none ${className}`}
        >
            {initials}
        </div>
    );
}
