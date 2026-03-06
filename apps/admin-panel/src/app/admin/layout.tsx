'use client';
import { Sidebar, SidebarLink } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useTheme } from '@/context/ThemeContext';
import { enforceAuthOrRedirect, logoutAndRedirect } from '@/lib/auth/session';
import '@/styles/admin-premium.css';
import {
    LayoutDashboard,
    Users,
    Briefcase,
    Settings,
    Database,
    CreditCard,
    Bell
} from 'lucide-react';

export default function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const isLoginPage = pathname === '/admin/login';
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
    const [notificationCount, setNotificationCount] = useState(0);

    // Global 401 Interceptor for Immediate Logout
    useEffect(() => {
        if (isLoginPage) return;

        const originalFetch = window.fetch.bind(window);
        window.fetch = async (...args) => {
            try {
                const response = await originalFetch(...args);
                if (response.status === 401) {
                    logoutAndRedirect('/admin/login');
                }
                return response;
            } catch (error) {
                // Preserve fetch behavior on network errors and let caller handle it.
                throw error;
            }
        };

        return () => {
            window.fetch = originalFetch;
        };
    }, [isLoginPage]);

    useEffect(() => {
        if (isLoginPage) return;

        const ensureAuth = () => {
            enforceAuthOrRedirect('/admin/login');
        };

        ensureAuth();
        window.addEventListener('pageshow', ensureAuth);

        return () => {
            window.removeEventListener('pageshow', ensureAuth);
        };
    }, [isLoginPage]);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    useEffect(() => {
        if (isLoginPage) return;

        let isMounted = true;
        const loadNotificationCount = async () => {
            try {
                if (typeof navigator !== 'undefined' && !navigator.onLine) {
                    if (isMounted) setNotificationCount(0);
                    return;
                }
                const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
                if (!token) {
                    if (isMounted) setNotificationCount(0);
                    return;
                }
                const res = await fetch(`${API_URL}/notifications/unread-count`, {
                    cache: 'no-store',
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                });
                if (!res.ok) {
                    if (isMounted) setNotificationCount(0);
                    return;
                }
                const data = await res.json();
                const pending = Number(data?.unreadCount || 0);
                if (isMounted) {
                    setNotificationCount(pending);
                }
            } catch {
                if (isMounted) setNotificationCount(0);
            }
        };

        const handleNotificationsUpdated = () => {
            void loadNotificationCount();
        };

        if (typeof window !== 'undefined') {
            window.addEventListener('notifications:updated', handleNotificationsUpdated);
        }
        loadNotificationCount();
        return () => {
            if (typeof window !== 'undefined') {
                window.removeEventListener('notifications:updated', handleNotificationsUpdated);
            }
            isMounted = false;
        };
    }, [API_URL, isLoginPage, pathname]);

    const links: SidebarLink[] = [
        { label: 'Dashboard', href: '/admin/dashboard', icon: <LayoutDashboard size={20} /> },
        { label: 'Tenants', href: '/admin/tenants', icon: <Users size={20} /> },
        { label: 'Sales Executives', href: '/admin/sales-execs', icon: <Briefcase size={20} /> },
        { label: 'Plans & Pricing', href: '/admin/plans', icon: <CreditCard size={20} /> },
        { label: 'Master Data', href: '/admin/master-data', icon: <Database size={20} /> },
        { label: 'Commissions', href: '/admin/commissions', icon: <CreditCard size={20} /> },
        { label: 'System Alerts', href: '/admin/system-alerts', icon: <Bell size={20} /> },
        { label: 'Settings', href: '/admin/settings', icon: <Settings size={20} /> },
    ];

    const handleLogout = () => {
        logoutAndRedirect('/admin/login');
    };

    return (
        <div
            className={`admin-premium ${isDark ? 'theme-dark' : 'theme-light'} min-h-screen flex font-sans transition-colors duration-300`}
            style={{ background: isDark ? '#0F172A' : '#F1F5F9', color: isDark ? '#F1F5F9' : '#0F172A' }}
        >
            {/* Sidebar - Hidden on Login Page */}
            {!isLoginPage && (
                <Sidebar
                    title="VM Control"
                    links={links}
                    variant="admin"
                    logoutAction={handleLogout}
                    isOpen={isMobileMenuOpen}
                    onToggle={() => setIsMobileMenuOpen(false)}
                    isCollapsed={isSidebarCollapsed}
                    onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                />
            )}

            {/* Main Content Area */}
            <div
                className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${!isLoginPage ? (isSidebarCollapsed ? 'md:pl-20' : 'md:pl-64') : ''
                    }`}
            >
                {/* Header - Hidden on Login Page */}
                {!isLoginPage && (
                    <Header
                        onMenuToggle={() => setIsMobileMenuOpen(true)}
                        user={{ name: 'Admin User', role: 'Administrator' }}
                        notificationCount={notificationCount}
                        notificationLink="/admin/notifications"
                    />
                )}

                {/* Page Content */}
                <main className={`flex-1 overflow-y-auto overflow-x-hidden ${!isLoginPage ? 'p-4 md:p-6 lg:p-8' : ''}`}>
                    <div className={`${!isLoginPage ? 'max-w-7xl mx-auto w-full' : 'h-full'}`}>
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
}
