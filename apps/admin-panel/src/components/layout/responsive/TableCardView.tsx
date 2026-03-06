'use client';

import React from 'react';
import { GlassCard } from '@/components/ui/GlassCard';

interface TableCardViewProps<T> {
    data: T[];
    keyExtractor: (item: T) => string | number;
    renderTitle: (item: T) => React.ReactNode;
    renderSubtitle?: (item: T) => React.ReactNode;
    renderStatus?: (item: T) => React.ReactNode;
    renderRight?: (item: T) => React.ReactNode;
    renderDetails?: (item: T) => React.ReactNode;
    onClick?: (item: T) => void;
    className?: string;
}

export function TableCardView<T>({
    data,
    keyExtractor,
    renderTitle,
    renderSubtitle,
    renderStatus,
    renderRight,
    renderDetails,
    onClick,
    className = ''
}: TableCardViewProps<T>) {

    if (!data || data.length === 0) {
        return null;
    }

    return (
        <div className={`flex flex-col gap-3 md:hidden ${className}`}>
            {data.map((item, index) => (
                <GlassCard
                    key={keyExtractor(item)}
                    variant="fresh"
                    className={`px-4 py-3 ${onClick ? 'cursor-pointer active:scale-[0.99] transition-transform' : ''}`}
                    onClick={() => onClick && onClick(item)}
                >
                    {/* Top Row */}
                    <div className="flex justify-between items-start gap-2 mb-2">
                        <div className="flex-1 min-w-0">
                            <div className="font-semibold text-sm line-clamp-1" style={{ color: 'var(--text-primary)' }}>
                                {renderTitle(item)}
                            </div>
                            {renderSubtitle && (
                                <div className="text-xs mt-0.5 line-clamp-1" style={{ color: 'var(--text-muted)' }}>
                                    {renderSubtitle(item)}
                                </div>
                            )}
                        </div>

                        <div className="flex flex-col items-end shrink-0 gap-1.5">
                            {renderRight && (
                                <div className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                                    {renderRight(item)}
                                </div>
                            )}
                            {renderStatus && (
                                <div>
                                    {renderStatus(item)}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Bottom Details Row (Optional) */}
                    {renderDetails && (
                        <div className="mt-3 pt-2 border-t text-xs" style={{ borderColor: 'var(--glass-border)', color: 'var(--text-secondary)' }}>
                            {renderDetails(item)}
                        </div>
                    )}
                </GlassCard>
            ))}
        </div>
    );
}
