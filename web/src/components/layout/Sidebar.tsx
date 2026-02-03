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
    Menu,
    ChevronLeft,
    ChevronRight,
    PieChart,
    ShoppingBag,
    CreditCard
} from 'lucide-react';

export interface SidebarLink {
    label: string;
    href: string;
    icon?: React.ReactNode;
}

interface SidebarProps {
    title?: string;
    links: SidebarLink[];
    variant?: 'admin' | 'sales' | 'portal';
    logoutAction?: () => void;
    isOpen?: boolean;
    onToggle?: () => void;
}

export const Sidebar: React.FC<SidebarProps & { isCollapsed?: boolean; onToggleCollapse?: () => void }> = ({
    title = 'VM BillX',
    links,
    variant = 'admin',
    logoutAction,
    isOpen = true,
    onToggle,
    isCollapsed = false,
    onToggleCollapse
}) => {
    const pathname = usePathname();
    // Fallback if not controlled, though we intend to control it
    const [internalCollapsed, setInternalCollapsed] = useState(false);

    const collapsed = onToggleCollapse ? isCollapsed : internalCollapsed;
    const handleCollapse = () => {
        if (onToggleCollapse) {
            onToggleCollapse();
        } else {
            setInternalCollapsed(!internalCollapsed);
        }
    };

    const isActive = (href: string) => pathname.startsWith(href);

    // Map variant to theme colors if needed, though we use CSS vars now
    const variantColor = {
        admin: 'var(--primary)',
        sales: 'var(--secondary)',
        portal: 'var(--accent)'
    };

    return (
        <>
            {/* Mobile Overlay */}
            <div
                className={`fixed inset-0 bg-black/50 z-[40] md:hidden transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
                    }`}
                onClick={onToggle}
            />

            {/* Sidebar Container */}
            <aside
                className={`
                    fixed top-0 left-0 z-[50]
                    h-screen bg-[var(--sidebar-bg)] border-r border-[var(--sidebar-border)]
                    transition-all duration-300 ease-in-out
                    flex flex-col
                    ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
                    ${collapsed ? 'w-20' : 'w-64'}
                `}
            >
                {/* Header */}
                <div className="h-16 flex items-center justify-between px-4 border-b border-[var(--sidebar-border)]">
                    {!collapsed && (
                        <h1 className="heading-3 font-bold truncate text-[var(--primary)]">
                            {title}
                        </h1>
                    )}
                    {collapsed && (
                        <div className="w-full flex justify-center">
                            <span className="font-bold text-xl text-[var(--primary)]">VM</span>
                        </div>
                    )}

                    <button
                        onClick={handleCollapse}
                        className="hidden md:flex p-1.5 rounded-lg hover:bg-[var(--hover-overlay)] text-[var(--text-secondary)]"
                    >
                        {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
                    </button>

                    {/* Mobile Close Button */}
                    <button
                        onClick={onToggle}
                        className="md:hidden p-1.5 rounded-lg hover:bg-[var(--hover-overlay)] text-[var(--text-secondary)]"
                    >
                        <ChevronLeft size={18} />
                    </button>
                </div>

                {/* Navigation Links */}
                <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
                    {links.map((link) => {
                        const active = isActive(link.href);
                        return (
                            <Link
                                key={link.href}
                                href={link.href}
                                className={`
                                    flex items-center gap-3 px-3 py-2.5 rounded-lg
                                    transition-all duration-200 group
                                    ${active
                                        ? 'bg-[var(--sidebar-link-active)] text-[var(--primary)] shadow-none border-l-2 border-[var(--primary)]'
                                        : 'text-[var(--text-secondary)] hover:bg-[var(--sidebar-link-hover)] hover:text-[var(--primary)]'
                                    }
                                    ${collapsed ? 'justify-center' : ''}
                                `}
                                title={collapsed ? link.label : undefined}
                            >
                                <span className={`${active ? 'text-[var(--primary)]' : 'text-[var(--text-tertiary)] group-hover:text-[var(--primary)]'}`}>
                                    {link.icon || <FileText size={20} />}
                                </span>

                                {!collapsed && (
                                    <span className="font-medium truncate">{link.label}</span>
                                )}
                            </Link>
                        );
                    })}
                </nav>

                {/* Footer / Logout */}
                <div className="p-4 border-t border-[var(--sidebar-border)]">
                    <button
                        onClick={logoutAction}
                        className={`
                            flex items-center gap-3 w-full px-3 py-2.5 rounded-lg
                            text-[var(--danger)] hover:bg-[var(--danger-50)] 
                            transition-colors duration-200
                            ${collapsed ? 'justify-center' : ''}
                        `}
                        title="Logout"
                    >
                        <LogOut size={20} />
                        {!collapsed && <span className="font-medium">Logout</span>}
                    </button>
                </div>
            </aside>
        </>
    );
};
