'use client';
import { Sidebar } from '@/components/layout/Sidebar';
import { useRouter } from 'next/navigation';

export default function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const router = useRouter();

    const links = [
        { label: 'Dashboard', href: '/admin/dashboard' },
        { label: 'Tenants', href: '/admin/tenants' },
        { label: 'Sales Executives', href: '/admin/sales-execs' },
        { label: 'Plans & Pricing', href: '/admin/plans' },
        { label: 'Commissions', href: '/admin/commissions' },
        { label: 'Settings', href: '/admin/settings' },
    ];

    const handleLogout = () => {
        router.push('/auth/login');
    };

    return (
        <div className="min-h-screen bg-slate-950 flex font-sans text-slate-100">
            <Sidebar
                title="VM Control"
                links={links}
                variant="cosmos"
                logoutAction={handleLogout}
            />

            <main className="flex-1 ml-64 p-8 overflow-y-auto h-screen">
                <div className="max-w-7xl mx-auto animate-fade-in">
                    {children}
                </div>
            </main>
        </div>
    );
}
