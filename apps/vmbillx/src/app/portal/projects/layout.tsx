'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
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
  LogOut,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Lock,
} from 'lucide-react';
import { useTenantCapabilities } from '@/context/TenantCapabilitiesContext';
import { useShop } from '@/context/ShopContext';
import { getAuthClaimsFromStorage } from '@/lib/auth/token';
import { logoutAndRedirect } from '@/lib/auth/session';
import { useKeyboardShortcutsContext } from '@/context/KeyboardShortcutsContext';
import { KeyboardShortcutsModal } from '@/components/ui/KeyboardShortcutsModal';
import { CommandPalette } from '@/components/ui/CommandPalette';
import { useGlobalShortcuts } from '@/hooks/useGlobalShortcuts';
import '@/styles/admin-premium.css';

export default function TaskPortalLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { shopDetails } = useShop();
  const { hasCapability, loadingCapabilities } = useTenantCapabilities();
  const { isModalOpen, closeModal, isCommandPaletteOpen, setCommandPaletteOpen } = useKeyboardShortcutsContext();
  useGlobalShortcuts();
  const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [authRole, setAuthRole] = useState('Business Owner');
  const [authEmail, setAuthEmail] = useState('');
  const [tenantOptions, setTenantOptions] = useState<Array<{ id: string; label: string }>>([]);
  const [activeTenantId, setActiveTenantId] = useState('');
  const [switchingTenant, setSwitchingTenant] = useState(false);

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
      logoutAndRedirect('/?auth=login');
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
      window.location.replace('/portal/projects');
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
    '/portal/accounts',
    '/portal/projects',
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

  useEffect(() => {
    const originalFetch = window.fetch.bind(window);
    window.fetch = async (...args) => {
      try {
        const response = await originalFetch(...args);
        if (response.status === 401) {
          logoutAndRedirect('/?auth=login');
        }
        return response;
      } catch (error) {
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

  const goToUpgrade = () => router.push('/portal/subscription');
  const isRestrictedAccess = isTrialBlocked || isCAAccount;

  const links = isRestrictedAccess ? [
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
      }]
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
    logoutAndRedirect('/?auth=login');
  };

  const isPortal = true;
  const themeBg = 'var(--portal-sidebar-bg, linear-gradient(180deg, #0f3f34 0%, #0a2f27 100%))';
  const themeHeaderBg = 'var(--portal-sidebar-header-bg, rgba(12,56,46,0.7))';
  const themeBorder = 'var(--portal-sidebar-border, rgba(30,200,158,0.22))';
  const themeLogoBg = 'var(--portal-logo-bg, linear-gradient(135deg, #1ec89e 0%, #0ba97f 100%))';
  const themeLogoShadow = 'var(--portal-logo-shadow, 0 3px 12px rgba(11,169,127,0.35))';
  const themeActiveText = 'text-primary';
  const themeActiveBg = 'bg-[var(--sidebar-link-active)]';
  const themeActiveSubBg = 'bg-[var(--sidebar-link-active)]';

  const linkBase = `flex items-center gap-3 px-3 py-2 rounded-[12px] transition-all duration-150 group text-sm font-medium`;
  const linkActive = `${themeActiveText} ${themeActiveBg}`;
  const linkInactive = 'text-white/55 hover:text-white/90 hover:bg-background/[0.06]';
  const iconActive = themeActiveText;
  const iconInactive = 'text-white/40 group-hover:text-white/70';

  const isActive = (href: string) => pathname.startsWith(href);

  return (
    <div className="admin-premium portal-theme admin-premium-bg min-h-[100dvh] lg:h-[100dvh] flex flex-col flex-1 bg-surface portal-fresh font-sans text-foreground transition-colors duration-300 lg:overflow-hidden">
      <aside
        className={`
          fixed top-0 left-0 z-[50]
          min-h-[100dvh] flex flex-col border-r
          transition-all duration-300 ease-in-out
          flex flex-col custom-scrollbar
          ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
          ${isSidebarCollapsed ? 'w-20' : 'w-64'}
          print:hidden
        `}
        style={{
          background: themeBg,
          borderRight: `1px solid ${themeBorder}`,
          boxShadow: '2px 0 20px rgba(0,0,0,0.30)',
        }}
      >
        <div className={`relative flex items-center border-b transition-all duration-300 ${isSidebarCollapsed ? 'h-16 justify-center px-3' : 'h-16 px-4'} backdrop-blur-md`}
          style={{ background: themeHeaderBg, borderColor: themeBorder }}
        >
          <div className="flex items-center justify-center w-8 h-8 rounded-lg flex-shrink-0 bg-background/10"
            style={{ boxShadow: themeLogoShadow }}
          >
            <img src="/assets/logo.png" alt="VM BillX" className="w-6 h-6 object-contain" />
          </div>

          {!isSidebarCollapsed && (
            <div className="ml-2.5 flex-1 min-w-0">
              <Link href='/portal/dashboard' className="block hover:opacity-80 transition-opacity">
                <h1 className="text-sm font-bold leading-none truncate" style={{ color: '#F1F5F9' }}>VM TaskX</h1>
                <p className="text-caption mt-0.5 font-semibold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>Project Management</p>
              </Link>
            </div>
          )}

          <button
            onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            className={`hidden md:flex items-center justify-center w-6 h-6 rounded-md transition-all duration-150 flex-shrink-0 ${isSidebarCollapsed ? 'ml-0' : 'ml-auto'}`}
            style={{ color: '#64748B' }}
          >
            {isSidebarCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>

          <button
            onClick={() => setIsMobileMenuOpen(false)}
            className="md:hidden ml-auto p-1 rounded-md"
            style={{ color: '#64748B' }}
          >
            <ChevronLeft size={18} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-2.5 space-y-0.5 custom-scrollbar">
          {links.map((link) => {
            const active = isActive(link.href);
            const hasSubLinks = link.subLinks && link.subLinks.length > 0;

            return (
              <div key={link.href} className="space-y-0.5">
                {hasSubLinks ? (
                  <button
                    className={`
                      flex items-center gap-3 w-full px-3 py-2 rounded-lg
                      transition-all duration-150 group text-sm font-medium
                      ${active ? `${themeActiveText} ${themeActiveSubBg}` : 'text-white/55 hover:text-white/90 hover:bg-background/[0.06]'}
                      ${isSidebarCollapsed ? 'justify-center' : ''}
                    `}
                  >
                    <span className={`flex-shrink-0 ${active ? themeActiveText : 'text-white/40 group-hover:text-white/70'}`}>
                      {link.icon || <FileText size={18} />}
                    </span>
                    {!isSidebarCollapsed && (
                      <span className="truncate flex-1 text-left">{link.label}</span>
                    )}
                  </button>
                ) : link.locked ? (
                  <button
                    onClick={() => link.onLockedClick?.()}
                    className={`flex w-full items-center gap-3 rounded-[12px] px-3 py-2 text-amber-500/70 transition-all duration-150 hover:bg-amber-500/10 text-sm font-medium ${isSidebarCollapsed ? 'justify-center' : ''}`}
                  >
                    <span className="flex-shrink-0">{link.icon || <FileText size={18} />}</span>
                    {!isSidebarCollapsed && (
                      <>
                        <span className="truncate flex-1 text-left">{link.label}</span>
                        <Lock size={13} className="ml-auto flex-shrink-0" />
                      </>
                    )}
                  </button>
                ) : (
                  <Link
                    href={link.href}
                    className={`
                      ${linkBase}
                      ${active ? linkActive : linkInactive}
                      ${isSidebarCollapsed ? 'justify-center' : ''}
                    `}
                    title={isSidebarCollapsed ? link.label : undefined}
                  >
                    <span className={`flex-shrink-0 ${active ? iconActive : iconInactive}`}>
                      {link.icon || <FileText size={18} />}
                    </span>
                    {!isSidebarCollapsed && (
                      <span className="truncate">{link.label}</span>
                    )}
                    {active && !isSidebarCollapsed && (
                      <span className="ml-auto w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0" />
                    )}
                  </Link>
                )}
              </div>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/[0.04]">
          <button
            onClick={handleLogout}
            className={`
              flex items-center gap-3 w-full px-3 py-2.5 rounded-lg
              text-white/50 hover:text-white hover:bg-background/[0.10]
              transition-all duration-150 text-sm font-medium group
              ${isSidebarCollapsed ? 'justify-center' : ''}
            `}
            title="Logout"
          >
            <LogOut size={17} className="flex-shrink-0 transition-colors" />
            {!isSidebarCollapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      <div className={`admin-premium-content flex-1 flex flex-col min-w-0 min-h-0 transition-all duration-300 print:pl-0 ${isSidebarCollapsed ? 'md:pl-24' : 'md:pl-64'}`}>
        <header className="flex items-center justify-between px-6 py-4 bg-background border-b border-[var(--task-border)]">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setIsMobileMenuOpen(true)}
              className="md:hidden p-2 hover:bg-[var(--task-hover)] rounded-lg"
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div>
              <h2 className="text-lg font-semibold text-[var(--task-text)]">Task Management</h2>
              <p className="text-sm text-[var(--task-text-secondary)]">{shopDetails?.name || 'Your Workspace'}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-[var(--task-text-secondary)]">{authEmail || shopDetails?.email}</span>
          </div>
        </header>

        <main className="flex-1 lg:flex lg:flex-col lg:min-h-0 p-6 overflow-y-auto overflow-x-hidden">
          <div className="max-w-[1600px] mx-auto w-full animate-fade-in lg:flex-1 lg:flex lg:flex-col lg:min-h-0">
            {children}
          </div>
        </main>
      </div>

      <KeyboardShortcutsModal isOpen={isModalOpen} onClose={closeModal} />
      <CommandPalette isOpen={isCommandPaletteOpen} onClose={() => setCommandPaletteOpen(false)} />
    </div>
  );
}