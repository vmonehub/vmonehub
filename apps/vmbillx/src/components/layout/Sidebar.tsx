'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
    LayoutDashboard,
    Users,
    Settings,
    FileText,
    Package,
    LogOut,
    ChevronLeft,
    ChevronRight,
    ChevronDown,
    PieChart,
    ShoppingBag,
    CreditCard,
    Lock,
    Zap
} from 'lucide-react';

export interface SidebarLink {
    label: string;
    href: string;
    icon?: React.ReactNode;
    subLinks?: SidebarLink[];
    locked?: boolean;
    lockReason?: string;
    onLockedClick?: () => void;
}

interface SidebarProps {
    title?: string;
    links: SidebarLink[];
    variant?: 'admin' | 'sales' | 'portal';
    logoutAction?: () => void;
    isOpen?: boolean;
    onToggle?: () => void;
    children?: React.ReactNode;
}

export const Sidebar: React.FC<SidebarProps & { isCollapsed?: boolean; onToggleCollapse?: () => void }> = ({
    title = 'VM BillX',
    links,
    variant = 'admin',
    logoutAction,
    isOpen = true,
    onToggle,
    isCollapsed = false,
    onToggleCollapse,
    children
}) => {
    const pathname = usePathname();
    const [internalCollapsed, setInternalCollapsed] = useState(false);
    const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});

    const isPortal = variant === 'portal';

    const themeBg = isPortal ? 'var(--portal-sidebar-bg, linear-gradient(180deg, #0f3f34 0%, #0a2f27 100%))' : '#1E293B';
    const themeHeaderBg = isPortal ? 'var(--portal-sidebar-header-bg, rgba(12,56,46,0.7))' : '#253347';
    const themeBorder = isPortal ? 'var(--portal-sidebar-border, rgba(30,200,158,0.22))' : 'rgba(148,163,184,0.10)';
    const themeLogoBg = isPortal ? 'var(--portal-logo-bg, linear-gradient(135deg, #1ec89e 0%, #0ba97f 100%))' : 'linear-gradient(135deg, #1ec89e 0%, #0ba97f 100%)';
    const themeLogoShadow = isPortal ? 'var(--portal-logo-shadow, 0 3px 12px rgba(11,169,127,0.35))' : '0 3px 12px rgba(11,169,127,0.35)';
    const themeActiveText = isPortal ? 'text-[var(--primary)]' : 'text-emerald-400';
    const themeActiveBg = isPortal ? 'bg-[var(--sidebar-link-active)]' : 'bg-gradient-to-r from-emerald-500/14 to-teal-500/5';
    const themeActiveSubBg = isPortal ? 'bg-[var(--sidebar-link-active)]' : 'bg-emerald-500/10';

    const linkBase = `flex items-center gap-3 px-3 py-2 rounded-[12px] transition-all duration-150 group text-sm font-medium`;
    const linkActive = `${themeActiveText} ${themeActiveBg}`;
    const linkInactive = 'text-white/55 hover:text-white/90 hover:bg-white/[0.06]';
    const iconActive = themeActiveText;
    const iconInactive = 'text-white/40 group-hover:text-white/70';

    const collapsed = onToggleCollapse ? isCollapsed : internalCollapsed;
    const handleCollapse = () => {
        if (onToggleCollapse) {
            onToggleCollapse();
        } else {
            setInternalCollapsed(!internalCollapsed);
        }
    };

    const isActive = (href: string) => pathname.startsWith(href);

    // Deduplicate links by href to prevent duplicate nav entries
    const uniqueLinks = links.filter(
        (link, idx, arr) => arr.findIndex(l => l.href === link.href) === idx
    );

    return (
        <>
            {/* Mobile Overlay */}
            <div
                className={`fixed inset-0 bg-black/60 z-[40] md:hidden transition-opacity duration-300 backdrop-blur-sm ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
                onClick={onToggle}
            />

            {/* Sidebar Container */}
            <aside
                className={`
                    fixed top-0 left-0 z-[50]
                    min-h-[100dvh] flex flex-col border-r
                    transition-all duration-300 ease-in-out
                    flex flex-col custom-scrollbar
                    ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
                    ${collapsed ? 'w-20' : 'w-64'}
                    print:hidden
                `}
                style={{
                    background: themeBg,
                    borderRight: `1px solid ${themeBorder}`,
                    boxShadow: '2px 0 20px rgba(0,0,0,0.30)',
                }}
            >
                {/* Brand Header */}
                <div className={`relative flex items-center border-b transition-all duration-300 ${collapsed ? 'h-16 justify-center px-3' : 'h-16 px-4'} ${isPortal ? 'backdrop-blur-md' : ''}`}
                    style={{ background: themeHeaderBg, borderColor: themeBorder }}
                >
                    {/* Logo Icon */}
                    <div className="flex items-center justify-center w-8 h-8 rounded-lg flex-shrink-0 bg-white/10"
                        style={{ boxShadow: themeLogoShadow }}
                    >
                        <img src="/assets/logo.png" alt="VM BillX" className="w-6 h-6 object-contain" />
                    </div>

                    {!collapsed && (
                        <div className="ml-2.5 flex-1 min-w-0">
                            <Link href={variant === 'admin' ? '/admin/dashboard' : variant === 'sales' ? '/sales/dashboard' : '/portal/dashboard'} className="block hover:opacity-80 transition-opacity">
                                <h1 className="text-sm font-bold leading-none truncate" style={{ color: '#F1F5F9' }}>{title}</h1>
                                <p className="text-[10px] mt-0.5 font-semibold uppercase tracking-wider" style={{ color: isPortal ? 'var(--accent)' : '#34D399' }}>{variant === 'admin' ? 'Admin Panel' : variant === 'sales' ? 'Partner Portal' : 'Store Panel'}</p>
                            </Link>
                        </div>
                    )}

                    {/* Desktop Collapse Button */}
                    <button
                        onClick={handleCollapse}
                        className={`hidden md:flex items-center justify-center w-6 h-6 rounded-md transition-all duration-150 flex-shrink-0 ${collapsed ? 'ml-0' : 'ml-auto'}`}
                        style={{ color: '#64748B' }}
                        onMouseEnter={e => (e.currentTarget.style.color = '#94A3B8')}
                        onMouseLeave={e => (e.currentTarget.style.color = '#64748B')}
                        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                    >
                        {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
                    </button>

                    {/* Mobile Close */}
                    <button
                        onClick={onToggle}
                        className="md:hidden ml-auto p-1 rounded-md"
                        style={{ color: '#64748B' }}
                    >
                        <ChevronLeft size={18} />
                    </button>
                </div>

                {/* Navigation */}
                <nav className="flex-1 overflow-y-auto py-4 px-2.5 space-y-0.5 custom-scrollbar">
                    {uniqueLinks.map((link) => {
                        const active = isActive(link.href);
                        const hasSubLinks = link.subLinks && link.subLinks.length > 0;
                        const isExpanded = expandedSections[link.href] ?? active;

                        return (
                            <div key={link.href} className="space-y-0.5">
                                {hasSubLinks ? (
                                    <>
                                        <button
                                            onClick={() => {
                                                if (link.locked) { link.onLockedClick?.(); return; }
                                                if (collapsed) return;
                                                setExpandedSections((prev) => {
                                                    const isExpanded = prev[link.href] ?? active;
                                                    // Close all others and toggle current
                                                    if (isExpanded) {
                                                        return { ...prev, [link.href]: false };
                                                    }
                                                    return { [link.href]: true };
                                                });
                                            }}
                                            className={`
                                                flex items-center gap-3 w-full px-3 py-2 rounded-lg
                                                transition-all duration-150 group text-sm font-medium
                                                ${active
                                                    ? `${themeActiveText} ${themeActiveSubBg}`
                                                    : 'text-white/55 hover:text-white/90 hover:bg-white/[0.06]'
                                                }
                                                ${collapsed ? 'justify-center' : ''}
                                            `}
                                            title={link.locked ? (link.lockReason || link.label) : undefined}
                                        >
                                            <span className={`flex-shrink-0 ${active ? themeActiveText : 'text-white/40 group-hover:text-white/70'}`}>
                                                {link.icon || <FileText size={18} />}
                                            </span>
                                            {!collapsed && (
                                                <>
                                                    <span className="truncate flex-1 text-left">{link.label}</span>
                                                    {link.locked ? (
                                                        <Lock size={13} className="ml-auto text-amber-500 flex-shrink-0" />
                                                    ) : (
                                                        <ChevronDown size={13} className={`ml-auto flex-shrink-0 transition-transform duration-150 ${isExpanded ? 'rotate-180' : ''}`} />
                                                    )}
                                                </>
                                            )}
                                        </button>

                                        {!collapsed && isExpanded && !link.locked && (
                                            <div className="ml-8 space-y-0.5 border-l border-white/[0.06] pl-3">
                                                {link.subLinks?.map((sub) => {
                                                    const subActive = pathname === sub.href;
                                                    if (sub.locked) {
                                                        return (
                                                            <button
                                                                key={sub.href}
                                                                onClick={() => sub.onLockedClick?.()}
                                                                className="flex w-full items-center gap-2 rounded-[12px] px-3 py-1.5 text-left text-xs text-amber-500/80"
                                                                title={sub.lockReason || sub.label}
                                                            >
                                                                {sub.label} <Lock size={11} />
                                                            </button>
                                                        );
                                                    }
                                                    return (
                                                        <Link
                                                            key={sub.href}
                                                            href={sub.href}
                                                            onClick={() => onToggle?.()}
                                                            className={`flex items-center gap-2 px-3 py-1.5 rounded-[12px] text-xs transition-colors duration-150 ${subActive ? `${themeActiveText} font-bold` : 'text-white/45 hover:text-white/80'}`}
                                                        >
                                                            {sub.label}
                                                        </Link>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </>
                                ) : (
                                    link.locked ? (
                                        <button
                                            onClick={() => link.onLockedClick?.()}
                                            className={`flex w-full items-center gap-3 rounded-[12px] px-3 py-2 text-amber-500/70 transition-all duration-150 hover:bg-amber-500/10 text-sm font-medium ${collapsed ? 'justify-center' : ''}`}
                                            title={link.lockReason || (collapsed ? link.label : undefined)}
                                        >
                                            <span className="flex-shrink-0">{link.icon || <FileText size={18} />}</span>
                                            {!collapsed && (
                                                <>
                                                    <span className="truncate flex-1 text-left">{link.label}</span>
                                                    <Lock size={13} className="ml-auto flex-shrink-0" />
                                                </>
                                            )}
                                        </button>
                                    ) : (
                                        <Link
                                            href={link.href}
                                            onClick={() => onToggle?.()}
                                            className={`
                                                ${linkBase}
                                                ${active ? linkActive : linkInactive}
                                                ${collapsed ? 'justify-center' : ''}
                                            `}
                                            style={{}}
                                            title={collapsed ? link.label : undefined}
                                        >
                                            <span className={`flex-shrink-0 ${active ? iconActive : iconInactive}`}>
                                                {link.icon || <FileText size={18} />}
                                            </span>
                                            {!collapsed && (
                                                <span className="truncate">{link.label}</span>
                                            )}
                                            {active && !collapsed && (
                                                <span className={`ml-auto w-1.5 h-1.5 rounded-full ${isPortal ? 'bg-[var(--primary)]' : 'bg-emerald-400'} flex-shrink-0`} />
                                            )}
                                        </Link>
                                    )
                                )}
                            </div>
                        );
                    })}
                </nav>

                {/* Additional Content (like Trial Banner) */}
                {children && !collapsed && (
                    <div className="px-3 pb-3">
                        {children}
                    </div>
                )}

                {/* Footer / Logout */}
                <div className="p-3 border-t border-white/[0.04]">
                    <button
                        onClick={logoutAction}
                        className={`
                            flex items-center gap-3 w-full px-3 py-2.5 rounded-lg
                            text-white/50 hover:text-white hover:bg-white/[0.10]
                            transition-all duration-150 text-sm font-medium group
                            ${collapsed ? 'justify-center' : ''}
                        `}
                        title="Logout"
                    >
                        <LogOut size={17} className="flex-shrink-0 transition-colors" />
                        {!collapsed && <span>Logout</span>}
                    </button>
                </div>
            </aside>
        </>
    );
};
