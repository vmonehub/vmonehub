import React from 'react';

type PremiumTone = 'neutral' | 'teal' | 'emerald' | 'gradient';

interface PremiumPanelProps extends React.HTMLAttributes<HTMLDivElement> {
    tone?: PremiumTone;
    interactive?: boolean;
    children: React.ReactNode;
}

const toneClassMap: Record<PremiumTone, string> = {
    neutral: 'border-[var(--dashboard-border)] bg-[var(--dashboard-surface)]',
    teal: 'border-[var(--dashboard-border)] bg-[var(--dashboard-surface)] border-l-[3px] border-l-[var(--dashboard-teal)]',
    emerald:
        'border-[var(--dashboard-border)] bg-[var(--dashboard-surface)] border-l-[3px] border-l-[var(--dashboard-emerald)]',
    gradient:
        'border-[var(--dashboard-border)] bg-[var(--dashboard-surface)] border-l-[3px] border-l-[var(--dashboard-accent)]',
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
                'relative overflow-hidden rounded-[18px] border [box-shadow:var(--dashboard-card-shadow)]',
                toneClassMap[tone],
                interactive
                    ? 'transition-all duration-150 hover:-translate-y-[1px] hover:[box-shadow:var(--dashboard-card-shadow-hover)]'
                    : '',
                className,
            ].join(' ')}
            {...props}
        >
            {children}
        </div>
    );
}
