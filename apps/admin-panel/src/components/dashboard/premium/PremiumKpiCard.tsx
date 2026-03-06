import React from 'react';
import { PremiumPanel } from './PremiumPanel';

type KpiTone = 'neutral' | 'teal' | 'emerald' | 'gradient';

interface PremiumKpiCardProps {
    label: string;
    value: string;
    meta?: string;
    tone?: KpiTone;
    icon?: React.ReactNode;
}

export function PremiumKpiCard({
    label,
    value,
    meta,
    tone = 'neutral',
    icon,
}: PremiumKpiCardProps) {
    return (
        <PremiumPanel tone={tone} interactive className="flex h-full flex-col justify-between min-h-[152px] p-6">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-sm font-medium leading-5 text-[var(--dashboard-body)]">
                        {label}
                    </p>
                    <p className="mt-2 break-words text-[26px] font-bold leading-8 text-[var(--dashboard-heading)]">
                        {value}
                    </p>
                    <p className="mt-2 text-sm font-normal leading-5 text-[var(--dashboard-muted)]">
                        {meta || 'Live business signal'}
                    </p>
                </div>
                {icon ? (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border border-[var(--dashboard-border)] bg-[var(--dashboard-surface-alt)] text-[var(--dashboard-accent)]">
                        {icon}
                    </div>
                ) : null}
            </div>
        </PremiumPanel>
    );
}
