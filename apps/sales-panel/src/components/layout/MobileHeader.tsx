'use client';
import React from 'react';

interface MobileHeaderProps {
    title: string;
    onMenuToggle: () => void;
    isMenuOpen: boolean;
    children?: React.ReactNode; // For theme toggle and other actions
}

/**
 * Mobile-optimized header component
 * Layout: [☰ Hamburger]  [Centered Title]  [Theme Toggle]
 * Height: 56px, Padding: 16px
 */
export const MobileHeader: React.FC<MobileHeaderProps> = ({
    title,
    onMenuToggle,
    isMenuOpen,
    children
}) => {
    return (
        <header
            className="mobile-header md:hidden"
            style={{
                position: 'sticky',
                top: 0,
                zIndex: 60,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                height: '56px',
                padding: '0 16px',
                background: 'var(--background)',
                borderBottom: '1px solid var(--card-border)',
            }}
        >
            {/* Left: Hamburger Menu */}
            <button
                onClick={onMenuToggle}
                className="tap-target flex items-center justify-center w-12 h-12 -ml-2 rounded-lg transition-all"
                style={{
                    color: 'var(--primary)',
                }}
                aria-label="Toggle menu"
            >
                <svg
                    className="w-6 h-6"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                >
                    {isMenuOpen ? (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    ) : (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                    )}
                </svg>
            </button>

            {/* Center: Title */}
            <h1
                className="mobile-header-title"
                style={{
                    position: 'absolute',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    fontSize: '18px',
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    color: 'var(--primary)',
                }}
            >
                {title}
            </h1>

            {/* Right: Theme Toggle & Actions */}
            <div className="flex items-center gap-2">
                {children}
            </div>
        </header>
    );
};
