'use client';
import { Sidebar, SidebarLink } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { useRouter } from 'next/navigation';
import { ShopProvider } from '@/context/ShopContext';
import { CustomerProvider } from '@/context/CustomerContext';
import { useState } from 'react';
import {
    LayoutDashboard,
    ShoppingCart,
    Package,
    Users,
    FileText,
    Settings
} from 'lucide-react';

import { useShop } from '@/context/ShopContext';
import { TrialBanner } from '@/components/common/TrialBanner';

export default function PortalLayout({ children }: { children: React.ReactNode }) {
    return (
        <ShopProvider>
            <CustomerProvider>
                <PortalLayoutContent>{children}</PortalLayoutContent>
            </CustomerProvider>
        </ShopProvider>
    );
}

function PortalLayoutContent({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const { shopDetails } = useShop();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

    const links: SidebarLink[] = [
        { label: 'Dashboard', href: '/portal/dashboard', icon: <LayoutDashboard size={20} /> },
        { label: 'New Bill (F1)', href: '/portal/billing', icon: <ShoppingCart size={20} /> },
        { label: 'Inventory', href: '/portal/inventory', icon: <Package size={20} /> },
        { label: 'Customers', href: '/portal/customers', icon: <Users size={20} /> },
        { label: 'Reports', href: '/portal/reports', icon: <FileText size={20} /> },
        { label: 'Settings', href: '/portal/settings', icon: <Settings size={20} /> },
    ];

    const handleLogout = () => {
        router.push('/auth/login');
    };

    return (
        <div className="min-h-screen bg-[var(--bg-secondary)] flex font-sans text-[var(--text-primary)]">
            {/* Sidebar */}
            <Sidebar
                title="VM Billing"
                links={links}
                variant="portal"
                logoutAction={handleLogout}
                isOpen={isMobileMenuOpen}
                onToggle={() => setIsMobileMenuOpen(false)}
                isCollapsed={isSidebarCollapsed}
                onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            />

            {/* Main Content Area */}
            <div className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${isSidebarCollapsed ? 'md:pl-20' : 'md:pl-64'
                }`}>

                {/* Trial Banner */}
                {shopDetails?.isTrial && shopDetails.trialEndDate && (
                    <TrialBanner
                        isTrial={shopDetails.isTrial}
                        trialEndDate={shopDetails.trialEndDate}
                    />
                )}

                <Header
                    title="Portal"
                    onMenuToggle={() => setIsMobileMenuOpen(true)}
                    user={{ name: shopDetails?.name || 'Shop Owner', role: 'Business Owner' }}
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
