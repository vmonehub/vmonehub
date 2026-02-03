
'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

interface PortalModalProps {
    isOpen: boolean;
    onClose: () => void;
    children: React.ReactNode;
    title?: string;
}

export const PortalModal: React.FC<PortalModalProps> = ({ isOpen, onClose, children, title }) => {
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
        if (isOpen) {
            document.body.style.overflow = 'hidden';
        }
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, [isOpen]);

    if (!mounted || !isOpen) return null;

    return createPortal(
        <div
            className="fixed inset-0 z-[9999] flex items-end md:items-center justify-center bg-black/50 backdrop-blur-sm animate-fade-in p-0 md:p-4"
            onClick={onClose}
        >
            <div
                className="relative z-[10000] w-full md:w-auto md:max-w-2xl max-h-[95vh] md:max-h-[90vh] overflow-hidden bg-white dark:bg-slate-900 rounded-t-2xl md:rounded-2xl shadow-2xl animate-slide-up md:animate-fade-in"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Mobile drag indicator */}
                <div className="md:hidden flex justify-center pt-2 pb-1">
                    <div className="w-10 h-1 bg-gray-300 dark:bg-gray-700 rounded-full"></div>
                </div>

                {/* Optional Title Bar */}
                {title && (
                    <div className="sticky top-0 bg-white dark:bg-slate-900 border-b dark:border-slate-800 px-4 md:px-6 py-3 md:py-4 flex items-center justify-between z-10">
                        <h2 className="text-lg md:text-xl font-bold" style={{ color: 'var(--text-primary)' }}>{title}</h2>
                        <button
                            onClick={onClose}
                            className="tap-target p-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                            aria-label="Close"
                        >
                            <span className="text-xl" style={{ color: 'var(--text-secondary)' }}>×</span>
                        </button>
                    </div>
                )}

                {/* Content */}
                <div className="overflow-y-auto max-h-[calc(95vh-60px)] md:max-h-[calc(90vh-80px)]">
                    {children}
                </div>
            </div>
        </div>,
        document.body
    );
};
