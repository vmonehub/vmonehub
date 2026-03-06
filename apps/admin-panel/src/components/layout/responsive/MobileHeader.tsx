'use client';

import React from 'react';
import Link from 'next/link';
import { Menu } from 'lucide-react';
import { useSystemState } from '@/context/SystemStateContext';

interface MobileHeaderProps {
    title?: string;
    onMenuToggle?: () => void;
    actions?: React.ReactNode;
}

export function MobileHeader({ title = 'VMBillX', onMenuToggle, actions }: MobileHeaderProps) {
    const { toggleSidebar } = useSystemState();

    const handleMenuClick = () => {
        if (onMenuToggle) {
            onMenuToggle();
        } else {
            toggleSidebar();
        }
    };

    return (
        <header className="md:hidden h-14 bg-[var(--bg-secondary)] border-b border-[var(--card-border)] sticky top-0 z-40 flex items-center justify-between px-3">
            <div className="flex items-center gap-3">
                <button
                    onClick={handleMenuClick}
                    className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--glass-bg)] hover:text-[var(--text-primary)] transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                    aria-label="Open Menu"
                >
                    <Menu size={20} />
                </button>
                <span className="font-semibold text-base line-clamp-1" style={{ color: 'var(--text-primary)' }}>
                    {title}
                </span>
            </div>

            {actions && (
                <div className="flex items-center gap-2">
                    {actions}
                </div>
            )}
        </header>
    );
}
