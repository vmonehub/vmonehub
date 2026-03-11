'use client';
import { Sidebar, SidebarLink } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { usePathname, useRouter } from 'next/navigation';
import { ShopProvider } from '@/context/ShopContext';
import { CustomerProvider } from '@/context/CustomerContext';
import { SupplierProvider } from '@/context/SupplierContext';
import { ExpenseProvider } from '@/context/ExpenseContext';
import { PurchaseProvider } from '@/context/PurchaseContext';
import { TenantCapabilitiesProvider, useTenantCapabilities } from '@/context/TenantCapabilitiesContext';
import { useEffect, useState } from 'react';
import {
    LayoutDashboard,
    ShoppingCart,
    Package,
    Users,
    FileText,
    FileUp,
    BookOpen,
    Settings,
    Wallet,
    Truck
} from 'lucide-react';

import { useShop } from '@/context/ShopContext';
import { TrialBanner } from '@/components/common/TrialBanner';
import { enforceAuthOrRedirect, logoutAndRedirect } from '@/lib/auth/session';
import { useSystemAlerts } from '@/hooks/useSystemAlerts';
import { SystemAlertBanner } from '@/components/system-alerts/SystemAlertBanner';
import { SystemAlertModal } from '@/components/system-alerts/SystemAlertModal';
import { getAuthClaimsFromStorage } from '@/lib/auth/token';
import '@/styles/admin-premium.css';

export default function PortalLayout({ children }: { children: React.ReactNode }) {
    return (
        <ShopProvider>
            <TenantCapabilitiesProvider>
                <CustomerProvider>
                    <SupplierProvider>
                        <PurchaseProvider>
                            <ExpenseProvider>
                                <PortalLayoutContent>{children}</PortalLayoutContent>
                            </ExpenseProvider>
                        </PurchaseProvider>
                    </SupplierProvider>
                </CustomerProvider>
            </TenantCapabilitiesProvider>
        </ShopProvider>
    );
}

function PortalLayoutContent({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const pathname = usePathname();
    const { shopDetails } = useShop();
    const { hasCapability, loadingCapabilities } = useTenantCapabilities();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
    const { bannerAlerts, pendingPopup, dismissBanner, markPopupShown } = useSystemAlerts();
    const [authRole, setAuthRole] = useState('Business Owner');
    const [authEmail, setAuthEmail] = useState('');

    useEffect(() => {
        const claims = getAuthClaimsFromStorage();
        const role = String(claims?.role || '').trim();
        const email = String(claims?.username || '').trim();

        if (role) {
            const formattedRole =
                role === 'TENANT_ADMIN'
                    ? 'Tenant Admin'
                    : role === 'TENANT_USER'
                        ? 'Tenant User'
                        : role;
            setAuthRole(formattedRole);
        }
        if (email) {
            setAuthEmail(email);
        }
    }, []);

    const isTrialExpired = Boolean(
        shopDetails?.isTrial &&
        shopDetails?.trialEndDate &&
        new Date(shopDetails.trialEndDate).getTime() < new Date().getTime()
    );
    const isTrialBlocked = isTrialExpired;
    const isUpgradePage = pathname === '/portal/subscription';
    const isNonGstMode = String(shopDetails?.taxMode || 'GST')
        .trim()
        .toUpperCase() === 'NON_GST';
    const hasPaymentActionRequired = Boolean(
        shopDetails?.paymentProfile?.hasActionRequired
        || (
            shopDetails?.paymentProfile?.upiQrEnabled
            && !shopDetails?.paymentProfile?.isUpiComplete
        )
        || !shopDetails?.paymentProfile?.isBankDetailsComplete,
    );

    // Global 401 Interceptor for Immediate Logout
    useEffect(() => {
        const originalFetch = window.fetch.bind(window);
        window.fetch = async (...args) => {
            try {
                const response = await originalFetch(...args);
                if (response.status === 401) {
                    logoutAndRedirect('/auth/login');
                }
                return response;
            } catch (error) {
                // Convert browser network failures into a synthetic 503 response
                // so callers can handle it via normal HTTP status checks.
                if (error instanceof TypeError) {
                    return new Response(
                        JSON.stringify({
                            message: 'NETWORK_ERROR',
                            detail: 'Unable to reach backend server.',
                        }),
                        {
                            status: 503,
                            headers: { 'Content-Type': 'application/json' },
                        },
                    );
                }
                throw error;
            }
        };

        return () => {
            window.fetch = originalFetch;
        };
    }, []);

    useEffect(() => {
        const ensureAuth = () => {
            enforceAuthOrRedirect('/auth/login');
        };

        ensureAuth();
        window.addEventListener('pageshow', ensureAuth);

        return () => {
            window.removeEventListener('pageshow', ensureAuth);
        };
    }, []);


    useEffect(() => {
        if (isTrialBlocked && !isUpgradePage) {
            router.replace('/portal/subscription?expired=1');
        }
    }, [isTrialBlocked, isUpgradePage, router]);

    const goToUpgrade = () => router.push('/portal/subscription');

    const links: SidebarLink[] = isTrialBlocked ? [
        { label: 'Upgrade Plan', href: '/portal/subscription', icon: <Truck size={20} /> },
    ] : [
        { label: 'Dashboard', href: '/portal/dashboard', icon: <LayoutDashboard size={20} /> },
        {
            label: 'Billing',
            href: '/portal/billing',
            icon: <ShoppingCart size={20} className="text-teal-500" />,
            subLinks: [
                { label: 'Create Invoice', href: '/portal/billing' },
                { label: 'Sales Invoice List', href: '/portal/billing/list' },
                { label: 'Credit Note Register', href: '/portal/billing/credit-notes' },
            ]
        },
        {
            label: 'Purchases',
            href: '/portal/purchases',
            icon: <ShoppingCart size={20} className="text-blue-500" />,
            locked: !loadingCapabilities && !hasCapability('purchases_basic'),
            lockReason: 'Requires Purchases module in your subscription.',
            onLockedClick: goToUpgrade,
            subLinks: [
                { label: 'New Purchase Invoice', href: '/portal/purchases/new' },
                { label: 'Purchase Invoice List', href: '/portal/purchases/list' },
                { label: 'Supplier Ledger', href: '/portal/purchases/ledger' },
            ]
        },
        {
            label: 'Contacts',
            href: '/portal/contacts',
            icon: <Users size={20} />,
            locked: !loadingCapabilities && !hasCapability('contacts_basic'),
            lockReason: 'Requires Contacts module in your subscription.',
            onLockedClick: goToUpgrade,
        },
        {
            label: 'Inventory',
            href: '/portal/inventory',
            icon: <Package size={20} />,
            locked: !loadingCapabilities && !hasCapability('inventory_basic'),
            lockReason: 'Requires Inventory module in your subscription.',
            onLockedClick: goToUpgrade,
        },
        {
            label: 'Import Center',
            href: '/portal/imports',
            icon: <FileUp size={20} />,
            locked:
                !loadingCapabilities &&
                !hasCapability('inventory_bulk_import') &&
                !hasCapability('contacts_bulk_import'),
            lockReason: 'Requires Inventory Bulk Import or Contacts Bulk Import capability.',
            onLockedClick: goToUpgrade,
        },
        {
            label: 'Expenses',
            href: '/portal/expenses',
            icon: <Wallet size={20} />,
            locked: !loadingCapabilities && !hasCapability('expenses_basic'),
            lockReason: 'Requires Expenses module in your subscription.',
            onLockedClick: goToUpgrade,
        },
        ...((loadingCapabilities || hasCapability('reports_advanced'))
            ? [{
                label: 'Accounts',
                href: '/portal/accounts',
                icon: <BookOpen size={20} />,
                locked: false,
                subLinks: [
                    { label: 'Chart of Accounts', href: '/portal/accounts?tab=chart-of-accounts' },
                    { label: 'Journal Entries', href: '/portal/accounts?tab=journal-entries' },
                    { label: 'General Ledger', href: '/portal/accounts?tab=general-ledger' },
                    { label: 'Trial Balance', href: '/portal/accounts?tab=trial-balance' },
                    { label: 'Balance Sheet', href: '/portal/accounts?tab=balance-sheet' },
                    { label: 'Cash Flow', href: '/portal/accounts?tab=cash-flow' },
                    { label: 'Bank Reconciliation', href: '/portal/accounts?tab=bank-reconciliation' },
                ]
            } as SidebarLink]
            : []),
        {
            label: 'Reports',
            href: '/portal/reports',
            icon: <FileText size={20} />,
            locked: !loadingCapabilities && !hasCapability('reports_basic'),
            lockReason: 'Requires Reports module in your subscription.',
            onLockedClick: goToUpgrade,
            subLinks: [
                { label: 'Financial Summary', href: '/portal/reports?tab=dashboard' },
                { label: 'Sales Invoices', href: '/portal/reports?tab=sales' },
                { label: 'Outstanding Dues', href: '/portal/reports?tab=outstanding' },
                ...(!isNonGstMode ? [{ label: 'GST Report', href: '/portal/reports?tab=gst' }] : []),
                ...(loadingCapabilities || hasCapability('reports_advanced')
                    ? [{ label: 'Profit & Loss', href: '/portal/reports?tab=profit-loss' }]
                    : []),
            ]
        },
        {
            label: 'Settings',
            href: '/portal/settings',
            icon: (
                <span className="relative inline-flex">
                    <Settings size={20} />
                    {hasPaymentActionRequired && (
                        <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-[var(--portal-sidebar-bg,#0f3f34)]" />
                    )}
                </span>
            ),
        },
    ];

    const handleLogout = () => {
        logoutAndRedirect('/auth/login');
    };

    return (
        <div className="admin-premium portal-theme admin-premium-bg min-h-[100dvh] lg:h-[100dvh] flex flex-col flex-1 bg-[var(--bg-secondary)] portal-fresh font-sans text-[var(--text-primary)] transition-colors duration-300 lg:overflow-hidden">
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
            >
                {/* Trial Banner */}
                {shopDetails?.isTrial && shopDetails.trialEndDate && !isTrialExpired && (
                    <TrialBanner
                        isTrial={shopDetails.isTrial}
                        trialEndDate={shopDetails.trialEndDate}
                    />
                )}
            </Sidebar>

            {/* Main Content Area */}
            <div className={`admin-premium-content flex-1 flex flex-col min-w-0 min-h-0 transition-all duration-300 print:pl-0 ${isSidebarCollapsed ? 'md:pl-24' : 'md:pl-64'
                }`}>

                {/* System Alert Banner */}
                <SystemAlertBanner alerts={bannerAlerts} onDismiss={dismissBanner} />

                <Header
                    onMenuToggle={() => setIsMobileMenuOpen(true)}
                    user={{
                        name: shopDetails?.name || 'Shop Owner',
                        role: authRole,
                        email: authEmail || shopDetails?.email,
                        branchName: shopDetails?.branchName || undefined,
                        avatar: shopDetails?.profileImageUrl
                    }}
                    notificationCount={hasPaymentActionRequired ? 1 : 0}
                    notificationLink="/portal/notifications"
                />

                <main className="flex-1 lg:flex lg:flex-col lg:min-h-0 p-4 md:p-6 lg:p-8 overflow-y-auto overflow-x-hidden">
                    <div className="max-w-[1600px] mx-auto w-full animate-fade-in lg:flex-1 lg:flex lg:flex-col lg:min-h-0">
                        {isTrialBlocked && !isUpgradePage ? (
                            <div className="max-w-3xl mx-auto mt-10">
                                <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-6 md:p-8 text-center">
                                    <h2 className="text-2xl md:text-3xl font-bold text-[var(--text-primary)]">Trial Expired</h2>
                                    <p className="mt-3 text-[var(--text-secondary)]">
                                        Your free trial has ended. Billing, purchasing, inventory, reports, import/export, and all edit/add actions are now blocked.
                                    </p>
                                    <p className="mt-2 text-[var(--text-secondary)]">
                                        Please upgrade your plan to continue using VM BillX.
                                    </p>
                                    <button
                                        onClick={() => router.replace('/portal/subscription?expired=1')}
                                        className="mt-6 inline-flex items-center rounded-lg bg-[var(--primary)] px-5 py-2.5 text-white font-semibold hover:opacity-90 transition-opacity"
                                    >
                                        Upgrade Now
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="admin-page-shell lg:flex-1 lg:flex lg:flex-col lg:min-h-0">{children}</div>
                        )}
                    </div>
                </main>
            </div>
            {/* System Alert Modal */}
            <SystemAlertModal alert={pendingPopup} onShown={markPopupShown} />
        </div>
    );
}
