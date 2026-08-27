import React from 'react';
import { PremiumPanel } from './PremiumPanel';

type KpiTone = 'neutral' | 'teal' | 'emerald' | 'gradient' | 'danger';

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
        <PremiumPanel tone={tone} interactive className="flex h-full flex-col justify-between min-h-[120px] p-4">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-[13px] font-medium text-gray-500">
                        {label}
                    </p>
                    <p className="mt-1 text-2xl font-bold text-gray-900 truncate">
                        {value}
                    </p>
                    <p className="mt-1 text-[12px] font-medium text-gray-400">
                        {meta || 'Live business signal'}
                    </p>
                </div>
                {icon ? (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-gray-100 bg-gray-50 text-gray-400">
                        {icon}
                    </div>
                ) : null}
            </div>
        </PremiumPanel>
    );
}
