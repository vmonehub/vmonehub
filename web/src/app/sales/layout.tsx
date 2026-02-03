'use client';
import { Sidebar, SidebarLink } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { LayoutDashboard, UserPlus } from 'lucide-react';

export default function SalesLayout({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

    const links: SidebarLink[] = [
        { label: 'Dashboard', href: '/sales/dashboard', icon: <LayoutDashboard size={20} /> },
        { label: 'Onboard Tenant', href: '/sales/onboarding', icon: <UserPlus size={20} /> },
    ];

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        router.push('/auth/login');
    };

    return (
        <div className="min-h-screen bg-[var(--bg-secondary)] flex font-sans text-[var(--text-primary)]">
            {/* Sidebar */}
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

            {/* Main Content Area */}
            <div className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${isSidebarCollapsed ? 'md:pl-20' : 'md:pl-64'
                }`}>
                <Header
                    title="Sales Panel"
                    onMenuToggle={() => setIsMobileMenuOpen(true)}
                    user={{ name: 'Sales Exec', role: 'Sales Executive' }}
                    profileLink="/sales/profile"
                />

                <main className="flex-1 p-4 md:p-6 lg:p-8 overflow-y-auto overflow-x-hidden">
                    <div className="max-w-7xl mx-auto w-full animate-fade-in">
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
}
