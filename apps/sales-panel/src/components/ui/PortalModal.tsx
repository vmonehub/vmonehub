
'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

interface PortalModalProps {
    isOpen: boolean;
    onClose: () => void;
    children: React.ReactNode;
    title?: string;
    size?: 'md' | 'xl' | 'full';
    disableBackdropClose?: boolean;
}


export const PortalModal: React.FC<PortalModalProps> = ({ isOpen, onClose, children, title, size = 'md', disableBackdropClose = false }) => {
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
        if (isOpen && mounted) {
            document.body.style.overflow = 'hidden';
        }
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, [isOpen, mounted]);

    if (!mounted || !isOpen) return null;

    const sizeClass =
        size === 'full'
            ? 'md:w-[95vw] md:max-w-none h-[96dvh] md:h-[92vh]'
            : size === 'xl'
                ? 'md:w-[85vw] md:max-w-5xl max-h-[95vh] md:max-h-[90vh]'
                : 'md:w-auto md:max-w-2xl max-h-[95vh] md:max-h-[90vh]';
    const contentClass =
        size === 'full'
            ? 'flex-1 min-h-0 overflow-y-auto'
            : 'flex-1 min-h-0 overflow-hidden';

    return createPortal(
        <div
            className="fixed inset-0 z-[9999] flex items-end md:items-center justify-center bg-black/50 backdrop-blur-sm animate-fade-in p-0 md:p-4"
            onClick={disableBackdropClose ? undefined : onClose}
        >
            <div
                className={`relative z-[10000] w-full ${sizeClass} overflow-hidden bg-[var(--card-bg)] border-[var(--border-primary)] rounded-t-2xl md:rounded-2xl shadow-2xl animate-slide-up md:animate-fade-in flex flex-col`}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Mobile drag indicator */}
                <div className="md:hidden flex justify-center pt-2 pb-1 shrink-0">
                    <div className="w-10 h-1 bg-gray-300 dark:bg-gray-700 rounded-full"></div>
                </div>

                {/* Optional Title Bar */}
                {title && (
                    <div className="sticky top-0 bg-[var(--card-bg)] border-b border-[var(--border-primary)] px-4 md:px-6 py-3 md:py-4 flex items-center justify-between z-10 shrink-0">
                        <h2 className="text-lg md:text-xl font-bold" style={{ color: 'var(--text-primary)' }}>{title}</h2>
                        <button
                            onClick={onClose}
                            className="tap-target p-2 hover:bg-[var(--hover-overlay)] rounded-lg transition-colors"
                            aria-label="Close"
                        >
                            <span className="text-xl" style={{ color: 'var(--text-secondary)' }}>×</span>
                        </button>
                    </div>
                )}

                {/* Content */}
                <div className={contentClass}>
                    {children}
                </div>
            </div>
        </div>,
        document.body
    );
};
