import React from 'react';
import Link from 'next/link';
import { Menu, Bell, Sun, Moon, Search, User } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

interface HeaderProps {
    title?: string;
    onMenuToggle?: () => void;
    user?: {
        name: string;
        role: string;
        avatar?: string;
    };
    profileLink?: string;
}

export const Header: React.FC<HeaderProps> = ({
    title,
    onMenuToggle,
    user,
    profileLink
}) => {
    const { theme, toggleTheme } = useTheme();

    return (
        <header className="sticky top-0 z-[40] h-16 bg-[var(--bg-primary)]/80 backdrop-blur-md border-b border-[var(--border-primary)] px-4 md:px-6 flex items-center justify-between transition-all duration-200">

            {/* Left Section: Mobile Menu & Title */}
            <div className="flex items-center gap-4">
                <button
                    onClick={onMenuToggle}
                    className="md:hidden p-2 -ml-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--hover-overlay)]"
                >
                    <Menu size={24} />
                </button>

                <div className="hidden md:flex items-center text-[var(--text-tertiary)] md:w-64">
                    {/* Placeholder for breadcrumbs or page title */}
                    {title && <h2 className="heading-3">{title}</h2>}
                </div>
            </div>

            {/* Center Section: Search Bar (Desktop) */}
            <div className="flex-1 max-w-xl px-4 hidden md:block">
                <div className="relative group">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)] group-focus-within:text-[var(--primary)] transition-colors" size={18} />
                    <input
                        type="text"
                        placeholder="Search..."
                        className="w-full h-10 pl-10 pr-4 rounded-lg bg-[var(--bg-secondary)] border border-transparent focus:bg-[var(--bg-primary)] focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 outline-none transition-all duration-200 text-sm"
                    />
                </div>
            </div>

            {/* Right Section: Actions & Profile */}
            <div className="flex items-center gap-2 md:gap-4">
                {/* Theme Toggle */}
                <button
                    onClick={toggleTheme}
                    className="p-2 rounded-full text-[var(--text-secondary)] hover:bg-[var(--hover-overlay)] hover:text-[var(--accent)] transition-colors"
                    title="Toggle Theme"
                >
                    <Sun className="hidden dark:block" size={20} />
                    <Moon className="block dark:hidden" size={20} />
                </button>

                {/* Notifications */}
                <button className="p-2 rounded-full text-[var(--text-secondary)] hover:bg-[var(--hover-overlay)] hover:text-[var(--primary)] transition-colors relative">
                    <Bell size={20} />
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[var(--danger)] rounded-full border-2 border-[var(--bg-primary)]"></span>
                </button>

                {/* Mobile Search Toggle */}
                <button className="md:hidden p-2 rounded-full text-[var(--text-secondary)] hover:bg-[var(--hover-overlay)]">
                    <Search size={20} />
                </button>

                {/* User Profile Dropdown */}
                <Link
                    href={profileLink || '#'}
                    className={`flex items-center gap-3 pl-2 md:pl-4 md:border-l border-[var(--border-primary)] ${profileLink ? 'cursor-pointer hover:opacity-80' : ''}`}
                >
                    <div className="hidden md:block text-right">
                        <p className="text-sm font-medium text-[var(--text-primary)]">{user?.name || 'User'}</p>
                        <p className="text-xs text-[var(--text-secondary)]">{user?.role || 'Admin'}</p>
                    </div>
                    <div className="h-9 w-9 rounded-full bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center border border-[var(--primary)]/20 hover:ring-2 hover:ring-[var(--primary)]/20 transition-all">
                        <User size={18} />
                    </div>
                </Link>
            </div>
        </header>
    );
};
