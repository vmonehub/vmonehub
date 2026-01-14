'use client';
import Link from 'next/link';
import React from 'react';

interface SidebarLink {
    label: string;
    href: string;
    icon?: string; // For now just a string placeholder, later we can use Lucide/Heroicons
}

interface SidebarProps {
    title: string;
    links: SidebarLink[];
    variant?: 'fresh' | 'cosmos';
    logoutAction?: () => void;
}

import { usePathname } from 'next/navigation';

export const Sidebar: React.FC<SidebarProps> = ({
    title,
    links,
    variant = 'fresh',
    logoutAction
}) => {
    const pathname = usePathname();
    const isCosmos = variant === 'cosmos';

    const bgClass = isCosmos
        ? 'bg-slate-900 border-r border-slate-800'
        : 'bg-white/80 backdrop-blur-md border-r border-emerald-100';

    const titleClass = isCosmos
        ? 'text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400'
        : 'text-emerald-800';

    const linkBaseClass = "flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-medium mb-1";

    const getLinkClass = (href: string) => {
        const isActive = pathname === href || pathname?.startsWith(href + '/');

        if (isCosmos) {
            return isActive
                ? 'bg-indigo-900/50 text-white shadow-lg shadow-indigo-900/20'
                : 'text-slate-400 hover:bg-slate-800 hover:text-white';
        }
        return isActive
            ? 'bg-emerald-100 text-emerald-800 shadow-sm'
            : 'text-gray-600 hover:bg-emerald-50 hover:text-emerald-700';
    };

    return (
        <aside className={`h-screen w-64 flex flex-col fixed left-0 top-0 ${bgClass} shadow-xl z-50`}>
            <div className="p-6">
                <h2 className={`text-2xl font-bold tracking-tight ${titleClass}`}>
                    {title}
                </h2>
            </div>

            <nav className="flex-1 px-4 overflow-y-auto">
                {links.map((link) => (
                    <Link key={link.href} href={link.href} className={`${linkBaseClass} ${getLinkClass(link.href)}`}>
                        {/* Icon placeholder if needed */}
                        <span>{link.label}</span>
                    </Link>
                ))}
            </nav>

            <div className="p-4 border-t border-opacity-10 border-gray-500">
                <button
                    onClick={logoutAction}
                    className={`w-full text-left px-4 py-2 rounded-lg text-sm font-medium ${isCosmos ? 'text-red-400 hover:bg-red-900/20' : 'text-red-600 hover:bg-red-50'}`}
                >
                    Sign Out
                </button>
            </div>
        </aside>
    );
};
