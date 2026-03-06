'use client';

import React, { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useSystemState } from '@/context/SystemStateContext';
import { X } from 'lucide-react';

interface DrawerSidebarProps {
    children: React.ReactNode;
}

export function DrawerSidebar({ children }: DrawerSidebarProps) {
    const { sidebarExpanded, toggleSidebar, closeSidebar } = useSystemState();
    const pathname = usePathname();

    // Close sidebar on navigation (mobile)
    useEffect(() => {
        if (window.innerWidth < 768 && sidebarExpanded) {
            closeSidebar();
        }
    }, [pathname, closeSidebar, sidebarExpanded]);

    // Lock body scroll when drawer is open
    useEffect(() => {
        if (window.innerWidth < 768) {
            if (sidebarExpanded) {
                document.body.style.overflow = 'hidden';
            } else {
                document.body.style.overflow = 'auto'; // Will leave global css to handle
            }
        }

        return () => {
            document.body.style.overflow = 'auto';
        };
    }, [sidebarExpanded]);

    return (
        <>
            {/* Mobile Backdrop */}
            {sidebarExpanded && (
                <div
                    className="md:hidden fixed inset-0 z-40 backdrop-blur-sm bg-black/40 transition-opacity"
                    onClick={closeSidebar}
                    aria-hidden="true"
                />
            )}

            {/* Drawer Container */}
            <aside
                className={`
          fixed md:relative top-0 left-0 z-50 h-[100dvh] transition-transform duration-300 ease-in-out
          flex flex-col bg-[var(--bg-secondary)] border-r border-[var(--card-border)] overflow-hidden
          ${sidebarExpanded ? 'translate-x-0 w-64 md:w-64' : '-translate-x-full md:translate-x-0 md:w-20'}
        `}
            >
                {/* Mobile Close Button */}
                <button
                    onClick={closeSidebar}
                    className="md:hidden absolute top-4 right-4 p-1 rounded-md text-[var(--text-secondary)] hover:bg-[var(--glass-bg)]"
                    aria-label="Close sidebar"
                >
                    <X size={20} />
                </button>

                {children}
            </aside>
        </>
    );
}
