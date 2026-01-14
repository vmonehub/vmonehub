'use client';
import { Sidebar } from '@/components/layout/Sidebar';
import { usePathname } from 'next/navigation';

export default function SalesLayout({ children }: { children: React.ReactNode }) {
    const links = [
        { label: 'Dashboard', href: '/sales/dashboard' },
        { label: 'Onboard Tenant', href: '/sales/onboarding' },
        // { label: 'Commissions', href: '/sales/commissions' }, // Future
    ];

    return (
        <div className="flex h-screen bg-slate-950 text-white font-sans selection:bg-indigo-500/30">
            <Sidebar
                title="VM Sales"
                links={links}
                variant="cosmos"
            />
            <main className="flex-1 overflow-y-auto p-8 relative">
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-900/20 via-slate-950 to-slate-950 pointer-events-none" />
                <div className="relative z-10 max-w-7xl mx-auto space-y-8 animate-fade-in">
                    {children}
                </div>
            </main>
        </div>
    );
}
