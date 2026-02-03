'use client';
import { Sidebar, SidebarLink } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
    LayoutDashboard,
    Users,
    Briefcase,
    Settings,
    Database,
    CreditCard
} from 'lucide-react';

export default function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const router = useRouter();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

    const links: SidebarLink[] = [
        { label: 'Dashboard', href: '/admin/dashboard', icon: <LayoutDashboard size={20} /> },
        { label: 'Tenants', href: '/admin/tenants', icon: <Users size={20} /> },
        { label: 'Sales Executives', href: '/admin/sales-execs', icon: <Briefcase size={20} /> },
        { label: 'Plans & Pricing', href: '/admin/plans', icon: <CreditCard size={20} /> },
        { label: 'Master Data', href: '/admin/master-data', icon: <Database size={20} /> },
        { label: 'Commissions', href: '/admin/commissions', icon: <CreditCard size={20} /> },
        { label: 'Settings', href: '/admin/settings', icon: <Settings size={20} /> },
    ];

    const handleLogout = () => {
        router.push('/auth/login');
    };

    return (
        <div className="min-h-screen bg-[var(--bg-secondary)] flex font-sans text-[var(--text-primary)]">
            {/* Sidebar */}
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

            {/* Main Content Area */}
            <div
                className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${isSidebarCollapsed ? 'md:pl-20' : 'md:pl-64'
                    }`}
            >
                {/* Header */}
                <Header
                    title="VM Admin"
                    onMenuToggle={() => setIsMobileMenuOpen(true)}
                    user={{ name: 'Admin User', role: 'Administrator' }}
                />

                {/* Page Content */}
                <main className="flex-1 p-4 md:p-6 lg:p-8 overflow-y-auto overflow-x-hidden">
                    <div className="max-w-7xl mx-auto w-full animate-fade-in">
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
}
