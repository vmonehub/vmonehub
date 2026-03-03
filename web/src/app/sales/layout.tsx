'use client';
import { Sidebar, SidebarLink } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import { LayoutDashboard, UserPlus } from 'lucide-react';
import { enforceAuthOrRedirect, logoutAndRedirect } from '@/lib/auth/session';
import '@/styles/admin-premium.css';

export default function SalesLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const isLoginPage = pathname === '/sales/login';
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
    const [user, setUser] = useState({ name: 'Sales Executive', role: 'Sales Executive' });
    const [notificationCount, setNotificationCount] = useState(0);

    // Global 401 Interceptor for Immediate Logout
    useEffect(() => {
        if (isLoginPage) return;

        const originalFetch = window.fetch.bind(window);
        window.fetch = async (...args) => {
            try {
                const response = await originalFetch(...args);
                if (response.status === 401) {
                    logoutAndRedirect('/sales/login');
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
            enforceAuthOrRedirect('/sales/login');
        };

        ensureAuth();
        window.addEventListener('pageshow', ensureAuth);

        return () => {
            window.removeEventListener('pageshow', ensureAuth);
        };
    }, [isLoginPage]);


    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
    const loadNotificationCount = async () => {
        const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
        if (!token) {
            setNotificationCount(0);
            return;
        }
        try {
            const res = await fetch(`${API_URL}/notifications/unread-count`, {
                cache: 'no-store',
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) {
                setNotificationCount(0);
                return;
            }
            const data = await res.json();
            setNotificationCount(Number(data?.unreadCount || 0));
        } catch {
            setNotificationCount(0);
        }
    };

    useEffect(() => {
        const fetchUserProfile = async () => {
            const token = localStorage.getItem('token');
            const storedUser = localStorage.getItem('user');

            // 1. Try to load from localStorage first (fast)
            if (storedUser) {
                try {
                    const parsed = JSON.parse(storedUser);
                    setUser({
                        name: parsed.name || 'Sales Executive',
                        role: 'Sales Executive'
                    });
                } catch (e) {
                    console.error('Failed to parse user', e);
                }
            }

            // 2. Refresh from API to ensure it's up to data (robust)
            if (token) {
                try {
                    // Decode token to get ID
                    const base64Url = token.split('.')[1];
                    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
                    const jsonPayload = decodeURIComponent(atob(base64).split('').map((c) => {
                        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
                    }).join(''));
                    const payload = JSON.parse(jsonPayload);
                    const userId = payload.sub || payload.id;

                    const res = await fetch(`${API_URL}/sales/${userId}/dashboard`, {
                        headers: { 'Authorization': `Bearer ${token}` }
                    });

                    if (res.ok) {
                        const data = await res.json();
                        const FRESH_DATA = {
                            name: data.name || 'Sales Executive',
                            role: 'Sales Executive'
                        };
                        setUser(FRESH_DATA);
                        // Optional: Update localStorage but preserve Auth info
                        if (storedUser) {
                            const existing = JSON.parse(storedUser);
                            const updated = { ...existing, name: data.name };
                            localStorage.setItem('user', JSON.stringify(updated));
                        }
                    }
                } catch (error) {
                    console.error("Layout: Failed to fetch fresh profile", error);
                }
            }
        };

        fetchUserProfile();
        void loadNotificationCount();
    }, []);

    useEffect(() => {
        if (isLoginPage) return;

        const handleNotificationsUpdated = () => {
            void loadNotificationCount();
        };
        if (typeof window !== 'undefined') {
            window.addEventListener('notifications:updated', handleNotificationsUpdated);
        }
        void loadNotificationCount();
        return () => {
            if (typeof window !== 'undefined') {
                window.removeEventListener('notifications:updated', handleNotificationsUpdated);
            }
        };
    }, [API_URL, isLoginPage, pathname]);

    const links: SidebarLink[] = [
        { label: 'Dashboard', href: '/sales/dashboard', icon: <LayoutDashboard size={20} /> },
        { label: 'Onboard Tenant', href: '/sales/onboarding', icon: <UserPlus size={20} /> },
    ];

    const handleLogout = () => {
        logoutAndRedirect('/sales/login');
    };

    return (
        <div className="admin-premium admin-premium-bg min-h-[100dvh] flex flex-col flex-1 bg-[var(--bg-secondary)] portal-cosmos flex font-sans text-[var(--text-primary)] transition-colors duration-300">
            {/* Sidebar */}
            {!isLoginPage && (
                <Sidebar
                    title="VM Sales"
                    links={links}
                    variant="sales"
                    logoutAction={handleLogout}
                    isOpen={isMobileMenuOpen}
                    onToggle={() => setIsMobileMenuOpen(false)}
                    isCollapsed={isSidebarCollapsed}
                    onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                />
            )}

            {/* Main Content Area */}
            <div className={`admin-premium-content flex-1 flex flex-col min-w-0 transition-all duration-300 ${!isLoginPage ? (isSidebarCollapsed ? 'md:pl-24' : 'md:pl-64') : ''
                }`}>
                {!isLoginPage && (
                    <Header
                        onMenuToggle={() => setIsMobileMenuOpen(true)}
                        user={user}
                        profileLink="/sales/profile"
                        notificationCount={notificationCount}
                        notificationLink="/sales/notifications"
                    />
                )}

                {/* Page Content */}
                <main className={`flex-1 overflow-y-auto overflow-x-hidden ${!isLoginPage ? 'p-4 md:p-6 lg:p-8' : ''}`}>
                    <div className={`${!isLoginPage ? 'max-w-7xl mx-auto w-full animate-fade-in' : 'h-full'}`}>
                        {!isLoginPage ? <div className="admin-page-shell">{children}</div> : children}
                    </div>
                </main>
            </div>
        </div>
    );
}
