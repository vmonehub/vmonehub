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
    notificationCount?: number;
    notificationLink?: string;
}

export const Header: React.FC<HeaderProps> = ({
    title,
    onMenuToggle,
    user,
    profileLink,
    notificationCount = 0,
    notificationLink,
}) => {
    const { theme, toggleTheme } = useTheme();
    const isDark = theme === 'dark';

    return (
        <header
            className="sticky top-0 z-[40] flex h-16 items-center justify-between border-b px-6 transition-colors duration-150 print:hidden"
            style={{
                background: isDark ? 'var(--header-bg-dark, #1A1D22)' : 'var(--header-bg-light, #FFFFFF)',
                borderColor: isDark ? 'var(--header-border-dark, #2A2E35)' : 'var(--header-border-light, #E3E8EF)',
                boxShadow: isDark
                    ? 'var(--header-shadow-dark, none)'
                    : 'var(--header-shadow-light, 0 4px 10px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.03))',
            }}
        >
            {/* Left: Mobile menu button */}
            <div className="flex items-center gap-4">
                <button
                    onClick={onMenuToggle}
                    className={`-ml-2 rounded-[12px] p-2 transition-all duration-150 md:hidden ${isDark ? 'text-[var(--header-text-muted-dark)] hover:bg-[var(--header-hover-dark)] hover:text-[var(--header-text-dark)]' : 'text-[var(--header-text-muted-light)] hover:bg-[var(--header-hover-light)] hover:text-[var(--header-text-light)]'}`}
                >
                    <Menu size={22} />
                </button>
                {title && (
                    <h2 className={`hidden text-sm font-semibold md:block ${isDark ? 'text-[var(--header-text-muted-dark)]' : 'text-[var(--header-text-muted-light)]'}`}>{title}</h2>
                )}
            </div>

            {/* Center: Search */}
            <div className="flex-1 max-w-sm px-4 hidden md:block">
                <div className="relative group">
                    <Search
                        className={`absolute left-3 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-[var(--dashboard-accent)] ${isDark ? 'text-[var(--header-text-muted-dark)]' : 'text-[var(--header-text-muted-light)]'}`}
                        size={15}
                    />
                    <input
                        type="text"
                        placeholder="Search..."
                        className={`h-10 w-full rounded-[12px] border pl-12 pr-4 text-sm outline-none transition-all duration-150 ${isDark ? 'text-[var(--header-text-dark)] placeholder:text-[var(--header-text-muted-dark)]' : 'text-[var(--header-text-light)] placeholder:text-[var(--header-text-muted-light)]'}`}
                        style={{
                            background: isDark ? 'var(--header-input-bg-dark, #23272E)' : 'var(--header-input-bg-light, #FFFFFF)',
                            borderColor: isDark ? 'var(--header-input-border-dark, #2A2E35)' : 'var(--header-input-border-light, #E3E8EF)',
                        }}
                        onFocus={e => {
                            (e.target as HTMLInputElement).style.borderColor = 'var(--dashboard-accent-border)';
                            (e.target as HTMLInputElement).style.boxShadow = '0 0 0 3px var(--dashboard-accent-soft)';
                        }}
                        onBlur={e => {
                            (e.target as HTMLInputElement).style.borderColor = isDark ? 'var(--header-input-border-dark, #2A2E35)' : 'var(--header-input-border-light, #E3E8EF)';
                            (e.target as HTMLInputElement).style.boxShadow = 'none';
                        }}
                    />
                </div>
            </div>

            {/* Right: Actions */}
            <div className="flex items-center gap-1.5 md:gap-2">
                {/* Theme Toggle */}
                <button
                    onClick={toggleTheme}
                    className={`flex items-center justify-center rounded-[12px] p-2 transition-all duration-150 ${isDark ? 'text-[var(--header-text-muted-dark)] hover:bg-[var(--header-hover-dark)] hover:text-[var(--header-text-dark)]' : 'text-[var(--header-text-muted-light)] hover:bg-[var(--header-hover-light)] hover:text-[var(--header-text-light)]'}`}
                    title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                >
                    {isDark ? <Sun size={17} /> : <Moon size={17} />}
                </button>

                {/* Notifications */}
                {notificationLink ? (
                    <Link
                        href={notificationLink}
                        className={`relative flex items-center justify-center rounded-[12px] p-2 transition-all duration-150 ${isDark ? 'text-[var(--header-text-muted-dark)] hover:bg-[var(--header-hover-dark)] hover:text-[var(--header-text-dark)]' : 'text-[var(--header-text-muted-light)] hover:bg-[var(--header-hover-light)] hover:text-[var(--header-text-light)]'}`}
                        title="Notifications"
                    >
                        <Bell size={17} />
                        {notificationCount > 0 && (
                            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full text-[9px] font-bold flex items-center justify-center text-white"
                                style={{ background: 'var(--color-danger)' }}
                            >
                                {notificationCount > 99 ? '99+' : notificationCount}
                            </span>
                        )}
                    </Link>
                ) : (
                    <button className={`relative flex items-center justify-center rounded-[12px] p-2 transition-all duration-150 ${isDark ? 'text-[var(--header-text-muted-dark)] hover:bg-[var(--header-hover-dark)] hover:text-[var(--header-text-dark)]' : 'text-[var(--header-text-muted-light)] hover:bg-[var(--header-hover-light)] hover:text-[var(--header-text-light)]'}`}>
                        <Bell size={17} />
                        {notificationCount > 0 && (
                            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full text-[9px] font-bold flex items-center justify-center text-white"
                                style={{ background: 'var(--color-danger)' }}
                            >
                                {notificationCount > 99 ? '99+' : notificationCount}
                            </span>
                        )}
                    </button>
                )}

                {/* Mobile Search */}
                <button className={`flex items-center justify-center rounded-[12px] p-2 transition-all duration-150 md:hidden ${isDark ? 'text-[var(--header-text-muted-dark)] hover:bg-[var(--header-hover-dark)] hover:text-[var(--header-text-dark)]' : 'text-[var(--header-text-muted-light)] hover:bg-[var(--header-hover-light)] hover:text-[var(--header-text-light)]'}`}>
                    <Search size={17} />
                </button>

                {/* Divider */}
                <div className="mx-1 hidden h-6 w-px md:block" style={{ background: isDark ? 'var(--header-border-dark, #2A2E35)' : 'var(--header-border-light, #E3E8EF)' }} />

                {/* User Profile */}
                <Link
                    href={profileLink || '#'}
                    className={`group flex items-center gap-2.5 rounded-[12px] py-1.5 pl-1 pr-2 transition-all duration-150 ${isDark ? 'hover:bg-[var(--header-hover-dark)]' : 'hover:bg-[var(--header-hover-light)]'}`}
                >
                    <div className="hidden md:block text-right">
                        <p className={`text-xs font-semibold leading-none ${isDark ? 'text-[var(--header-text-dark)]' : 'text-[var(--header-text-light)]'}`}>{user?.name || 'Admin'}</p>
                        <p className={`mt-0.5 text-[10px] leading-none ${isDark ? 'text-[var(--header-text-muted-dark)]' : 'text-[var(--header-text-muted-light)]'}`}>{user?.role || 'Administrator'}</p>
                    </div>
                    <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-[10px]"
                        style={{
                            background: isDark ? 'rgba(30,200,158,0.14)' : 'rgba(11,169,127,0.12)',
                            border: isDark ? '1px solid rgba(30,200,158,0.28)' : '1px solid rgba(11,169,127,0.22)',
                        }}
                    >
                        <User size={15} className="text-[var(--dashboard-accent)]" />
                    </div>
                </Link>
            </div>
        </header>
    );
};
