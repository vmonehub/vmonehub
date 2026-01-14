'use client';
import { Sidebar } from '@/components/layout/Sidebar';
import { useRouter } from 'next/navigation';
import { ShopProvider } from '@/context/ShopContext';

import { CustomerProvider } from '@/context/CustomerContext';

export default function PortalLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const router = useRouter();

    const links = [
        { label: 'Dashboard', href: '/portal/dashboard' },
        { label: 'New Bill (F1)', href: '/portal/billing' },
        { label: 'Inventory', href: '/portal/inventory' },
        { label: 'Customers', href: '/portal/customers' },
        { label: 'Reports', href: '/portal/reports' },
        { label: 'Settings', href: '/portal/settings' },
    ];

    const handleLogout = () => {
        router.push('/auth/login');
    };

    return (
        <ShopProvider>
            <CustomerProvider>
                <div className="min-h-screen bg-slate-50 flex font-sans text-slate-800">
                    <Sidebar
                        title="VM Billing"
                        links={links}
                        variant="fresh"
                        logoutAction={handleLogout}
                    />

                    <main className="flex-1 ml-64 p-8 overflow-y-auto h-screen">
                        <div className="max-w-7xl mx-auto animate-fade-in">
                            {children}
                        </div>
                    </main>
                </div>
            </CustomerProvider>
        </ShopProvider>
    );
}
