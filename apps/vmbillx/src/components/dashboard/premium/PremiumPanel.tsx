import React from 'react';

type PremiumTone = 'neutral' | 'teal' | 'emerald' | 'gradient' | 'danger';

interface PremiumPanelProps extends React.HTMLAttributes<HTMLDivElement> {
    tone?: PremiumTone;
    interactive?: boolean;
    children: React.ReactNode;
}

const toneClassMap: Record<PremiumTone, string> = {
    neutral: 'border-gray-200 bg-white',
    teal: 'border-teal-200 bg-white',
    emerald: 'border-emerald-200 bg-white',
    danger: 'border-rose-200 bg-white',
    gradient: 'border-indigo-200 bg-white',
};

export function PremiumPanel({
    tone = 'neutral',
    interactive = false,
    className = '',
    children,
    ...props
}: PremiumPanelProps) {
    return (
        <div
            className={[
                'relative overflow-hidden rounded-lg border shadow-sm',
                toneClassMap[tone],
                interactive ? 'transition-all duration-150 hover:-translate-y-[1px] hover:shadow-md' : '',
                className,
            ].join(' ')}
            {...props}
        >
            {children}
        </div>
    );
}
