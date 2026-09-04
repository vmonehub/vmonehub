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
import { KeyboardShortcutsProvider, useKeyboardShortcutsContext } from '@/context/KeyboardShortcutsContext';
import { KeyboardShortcutsModal, KeyboardShortcutsTrigger } from '@/components/ui/KeyboardShortcutsModal';
import { CommandPalette } from '@/components/ui/CommandPalette';
import { useGlobalShortcuts } from '@/hooks/useGlobalShortcuts';
import { useEffect, useState, Suspense } from 'react';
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
    Truck,
    FolderKanban,
    FileCheck,
    Landmark
} from 'lucide-react';

import { useShop } from '@/context/ShopContext';
import { TrialBanner } from '@/components/common/TrialBanner';
import { enforceAuthOrRedirect, logoutAndRedirect, seedSessionIdentityFromToken } from '@/lib/auth/session';
import { useSystemAlerts } from '@/hooks/useSystemAlerts';
import { SystemAlertBanner } from '@/components/system-alerts/SystemAlertBanner';
import { SystemAlertModal } from '@/components/system-alerts/SystemAlertModal';
import { getAuthClaimsFromStorage } from '@/lib/auth/token';
import '@/styles/admin-premium.css';
import OnboardingWizardModal from '@/components/portal/OnboardingWizardModal';

export default function PortalLayout({ children }: { children: React.ReactNode }) {
    return (
        <ShopProvider>
            <TenantCapabilitiesProvider>
                <CustomerProvider>
                    <SupplierProvider>
                        <PurchaseProvider>
                            <ExpenseProvider>
                                <KeyboardShortcutsProvider>
                                    <Suspense fallback={
                                        <div className="flex h-screen w-screen items-center justify-center bg-surface text-muted font-bold text-sm">
                                            Loading Workspace...
                                        </div>
                                    }>
                                        <PortalLayoutContent>{children}</PortalLayoutContent>
                                    </Suspense>
                                </KeyboardShortcutsProvider>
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
    const { isModalOpen, closeModal, isCommandPaletteOpen, setCommandPaletteOpen } = useKeyboardShortcutsContext();
    useGlobalShortcuts();
    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
    const { bannerAlerts, pendingPopup, dismissBanner, markPopupShown } = useSystemAlerts();
    const [authRole, setAuthRole] = useState('Business Owner');
    const [authEmail, setAuthEmail] = useState('');
    const [tenantOptions, setTenantOptions] = useState<Array<{ id: string; label: string }>>([]);
    const [activeTenantId, setActiveTenantId] = useState('');
    const [switchingTenant, setSwitchingTenant] = useState(false);
    const [showOnboarding, setShowOnboarding] = useState(true);

    useEffect(() => {
        const claims = getAuthClaimsFromStorage();
        const role = String(claims?.role || '').trim();
        const email = String(claims?.username || '').trim();
        const tenantId = String(claims?.tenantId || '').trim();

        if (tenantId) {
            setActiveTenantId(tenantId);
        }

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

        if (typeof window !== 'undefined') {
            const userRaw =
                window.sessionStorage.getItem('user') ||
                window.localStorage.getItem('user');
            if (userRaw) {
                try {
                    const parsed = JSON.parse(userRaw);
                    const tenants = Array.isArray(parsed?.tenants) ? parsed.tenants : [];
                    const options = tenants
                        .map((tenant: any, index: number) => {
                            const id = String(tenant?.tenantId || '').trim();
                            if (!id) return null;
                            const name = String(tenant?.name || '').trim();
                            return {
                                id,
                                label: name || `Business ${index + 1}`,
                            };
                        })
                        .filter((item: { id: string; label: string } | null): item is { id: string; label: string } => Boolean(item));

                    setTenantOptions(options);
                } catch {
                    setTenantOptions([]);
                }
            }
        }
    }, []);

    const switchTenant = async (nextTenantId: string) => {
        const requestedTenantId = String(nextTenantId || '').trim();
        if (!requestedTenantId || requestedTenantId === activeTenantId || switchingTenant) return;

        const token =
            (typeof window !== 'undefined' && (
                window.sessionStorage.getItem('token') ||
                window.localStorage.getItem('token')
            )) || '';
        if (!token) {
            logoutAndRedirect('/auth/login');
            return;
        }

        try {
            setSwitchingTenant(true);
            const res = await fetch(`${API_URL}/auth/switch-tenant`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ tenantId: requestedTenantId, portal: 'vmbillx' }),
            });

            if (!res.ok) {
                throw new Error('SWITCH_TENANT_FAILED');
            }

            const payload = await res.json();
            const nextToken = String(payload?.access_token || '').trim();
            if (!nextToken) {
                throw new Error('TOKEN_MISSING');
            }

            window.localStorage.setItem('token', nextToken);
            window.sessionStorage.setItem('token', nextToken);
            if (payload?.user) {
                const userJson = JSON.stringify(payload.user);
                window.localStorage.setItem('user', userJson);
                window.sessionStorage.setItem('user', userJson);
            }
            seedSessionIdentityFromToken();
            window.location.replace('/portal/dashboard');
        } catch (error) {
            console.error('Failed to switch tenant', error);
            alert('Unable to switch business. Please try again.');
        } finally {
            setSwitchingTenant(false);
        }
    };

    const isTrialExpired = Boolean(
        shopDetails?.isTrial &&
        shopDetails?.trialEndDate &&
        new Date(shopDetails.trialEndDate).getTime() < new Date().getTime()
    );

    const isCAAccount = authRole === 'TENANT_CA';
    const isTrialBlocked = isTrialExpired;
    const readOnlyAllowedPaths = [
        '/portal/subscription',
        '/portal/dashboard',
        '/portal/reports',
        '/portal/billing/list',
        '/portal/purchases/list',
        '/portal/expenses',
        '/portal/accounts'
    ];
    const isReadOnlyAllowedPath = readOnlyAllowedPaths.some((prefix) =>
        pathname.startsWith(prefix),
    );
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
            enforceAuthOrRedirect('/?auth=login');
        };

        ensureAuth();
        window.addEventListener('pageshow', ensureAuth);

        return () => {
            window.removeEventListener('pageshow', ensureAuth);
        };
    }, []);


    useEffect(() => {
        if (isTrialBlocked && !isReadOnlyAllowedPath) {
            router.replace('/portal/reports?trialReadonly=1');
        }
    }, [isReadOnlyAllowedPath, isTrialBlocked, router]);

    const goToUpgrade = () => router.push('/portal/subscription');
    
    // CA Accounts are treated similarly to expired trials in terms of allowed navigation (Read-Only)
    const isRestrictedAccess = isTrialBlocked || isCAAccount;

    const links: SidebarLink[] = isRestrictedAccess ? [
        { label: 'Dashboard', href: '/portal/dashboard', icon: <LayoutDashboard size={20} /> },
        { label: 'Sales Register', href: '/portal/billing/list', icon: <ShoppingCart size={20} /> },
        { label: 'Purchase Invoice List', href: '/portal/purchases/list', icon: <ShoppingCart size={20} /> },
        { label: 'Expenses', href: '/portal/expenses', icon: <Wallet size={20} /> },
        { label: 'Reports', href: '/portal/reports', icon: <FileText size={20} /> },
        { label: 'Accounts', href: '/portal/accounts', icon: <BookOpen size={20} /> },
        ...(isTrialBlocked ? [{ label: 'Upgrade Plan', href: '/portal/subscription', icon: <Truck size={20} /> }] : []),
    ] : [
        { label: 'Dashboard', href: '/portal/dashboard', icon: <LayoutDashboard size={20} /> },
        {
            label: 'Sales',
            href: '/portal/billing',
            icon: <ShoppingCart size={20} className="text-teal-500" />,
            subLinks: [
                { label: 'Create Invoice', href: '/portal/billing' },
                { label: 'Create Quotation', href: '/portal/billing?doc=quotation' },
                { label: 'Create Proforma Invoice', href: '/portal/billing?doc=proforma' },
                { label: 'Create Delivery Challan', href: '/portal/billing?doc=delivery-challan' },
                { label: 'Sales Register', href: '/portal/billing/list' },
                { label: 'Credit Note Register', href: '/portal/billing/credit-notes' },
            ]
        },
        {
            label: 'Purchases',
            href: '/portal/purchases',
            icon: <ShoppingCart size={20} className="text-teal-500" />,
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
        {
            label: 'Banking & Feeds',
            href: '/portal/banking',
            icon: <Landmark size={20} className="text-teal-500" />,
            locked: false,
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
                    { label: 'Profit & Loss (P&L)', href: '/portal/accounts?tab=profit-loss' },
                    { label: 'Balance Sheet', href: '/portal/accounts?tab=balance-sheet' },
                    { label: 'Trial Balance', href: '/portal/accounts?tab=trial-balance' },
                    { label: 'Cash Flow', href: '/portal/accounts?tab=cash-flow' },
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
                { label: 'Ageing Summary (A/R Matrix)', href: '/portal/reports?tab=ageing-summary' },
                ...(!isNonGstMode ? [
                    { label: 'GSTR-3B Summary', href: '/portal/reports?tab=gst' },
                    { label: 'HSN/SAC Summary', href: '/portal/reports?tab=hsn-summary' },
                    { label: 'GSTR-9 (Annual Return)', href: '/portal/reports?tab=gstr-9' }
                ] : []),
                ...(loadingCapabilities || hasCapability('reports_advanced')
                    ? [{ label: 'Profit & Loss', href: '/portal/reports?tab=profit-loss' }]
                    : []),
            ]
        },
        {
            label: 'GST Compliance',
            href: '/portal/gst/e-invoicing',
            icon: <FileCheck size={20} className="text-amber-500" />,
            locked: false,
            subLinks: [
                { label: 'Direct Filing (GSTR-1/3B)', href: '/portal/gst/gstr-filing' },
                { label: 'E-Invoicing (NIC)', href: '/portal/gst/e-invoicing' },
                { label: 'E-Way Bills', href: '/portal/gst/e-way-bills' },
                { label: 'GSTR-2B Recon (ITC)', href: '/portal/gst/gstr-2b' },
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
        logoutAndRedirect('/?auth=login');
    };

    return (
        <div className="admin-premium portal-theme admin-premium-bg min-h-[100dvh] lg:h-[100dvh] flex flex-col flex-1 bg-surface portal-fresh font-sans text-foreground transition-colors duration-300 lg:overflow-hidden">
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
                    tenantSwitcher={
                        tenantOptions.length > 1
                            ? {
                                options: tenantOptions,
                                activeTenantId: activeTenantId || tenantOptions[0]?.id || '',
                                onChange: switchTenant,
                                disabled: switchingTenant,
                            }
                            : undefined
                    }
                />

                <main className="flex-1 lg:flex lg:flex-col lg:min-h-0 p-4 md:p-6 lg:p-8 overflow-y-auto overflow-x-hidden">
                    <div className="max-w-[1400px] mx-auto w-full animate-fade-in lg:flex-1 lg:flex lg:flex-col lg:min-h-0">
                        {isTrialBlocked && (
                            <div className="mb-4 rounded-xl border border-amber-400/40 bg-amber-500/10 p-4 md:p-5">
                                <p className="font-bold text-foreground">Trial expired: read-only mode enabled.</p>
                                <p className="mt-1 text-sm text-muted">
                                    You can view invoices/reports and export data. Create/edit/delete actions remain blocked until upgrade.
                                </p>
                            </div>
                        )}
                        {isCAAccount && (
                            <div className="mb-4 rounded-xl border border-purple-400/40 bg-purple-500/10 p-4 md:p-5">
                                <p className="font-bold text-purple-800 dark:text-purple-300">CA Account (Read Only)</p>
                                <p className="mt-1 text-sm text-purple-700/80 dark:text-purple-300/80">
                                    You have read-only reporting access. You can view ledgers, invoices, and generate reports.
                                </p>
                            </div>
                        )}
                        <div className="admin-page-shell lg:flex-1 lg:flex lg:flex-col lg:min-h-0">{children}</div>
                    </div>
                </main>
            </div>
            {/* System Alert Modal */}
            <SystemAlertModal alert={pendingPopup} onShown={markPopupShown} />

            {/* Keyboard Shortcuts Modal */}
            <KeyboardShortcutsModal isOpen={isModalOpen} onClose={closeModal} />

            {/* Command Palette */}
            <CommandPalette isOpen={isCommandPaletteOpen} onClose={() => setCommandPaletteOpen(false)} />

            {shopDetails?.onboardingStatus === 'PENDING' && showOnboarding && (
                <OnboardingWizardModal onClose={() => setShowOnboarding(false)} />
            )}
        </div>
    );
}
