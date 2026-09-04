'use client';

import { X, AlertCircle, AlertTriangle, Info } from 'lucide-react';
import { SystemAlertItem } from '@/hooks/useSystemAlerts';

const severityStyles: Record<string, { bg: string; border: string; icon: React.ReactNode; text: string }> = {
    info: {
        bg: 'bg-teal-600',
        border: 'border-teal-500',
        icon: <Info size={16} />,
        text: 'text-white',
    },
    warning: {
        bg: 'bg-amber-500',
        border: 'border-amber-400',
        icon: <AlertTriangle size={16} />,
        text: 'text-white',
    },
    critical: {
        bg: 'bg-red-600',
        border: 'border-red-500',
        icon: <AlertCircle size={16} />,
        text: 'text-white',
    },
};

interface SystemAlertBannerProps {
    alerts: SystemAlertItem[];
    onDismiss: (id: string) => void;
}

export function SystemAlertBanner({ alerts, onDismiss }: SystemAlertBannerProps) {
    if (alerts.length === 0) return null;

    // Show highest severity first
    const priorityOrder = { critical: 0, warning: 1, info: 2 };
    const sorted = [...alerts].sort(
        (a, b) => (priorityOrder[a.severity] ?? 9) - (priorityOrder[b.severity] ?? 9),
    );

    return (
        <div className="z-50 flex flex-col gap-0">
            {sorted.map(alert => {
                const styles = severityStyles[alert.severity] || severityStyles.info;
                return (
                    <div
                        key={alert.id}
                        className={`w-full flex items-center justify-between px-4 py-2.5 ${styles.bg} ${styles.text} border-b ${styles.border}`}
                        role="alert"
                    >
                        <div className="flex items-center gap-2 min-w-0">
                            <span className="shrink-0">{styles.icon}</span>
                            <span className="text-sm font-semibold shrink-0">{alert.title}:</span>
                            <span className="text-sm truncate">{alert.message}</span>
                        </div>
                        <button
                            onClick={() => onDismiss(alert.id)}
                            className="shrink-0 ml-3 p-1 rounded hover:bg-white/20 transition-colors"
                            aria-label="Dismiss"
                        >
                            <X size={14} />
                        </button>
                    </div>
                );
            })}
        </div>
    );
}
