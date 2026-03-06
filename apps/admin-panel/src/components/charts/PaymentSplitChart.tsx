'use client';
import React from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { GlassCard } from '@/components/ui/GlassCard';

interface PaymentSplitChartProps {
    data: any[];
    cardClassName?: string;
    title?: string;
}

const COLORS = [
    'var(--primary)',
    'var(--color-success)',
    '#14B8A6',
    '#0F766E',
];

const formatPaymentLabel = (name: unknown) =>
    String(name || 'Unknown')
        .replace(/_/g, ' ')
        .replace(/\s*\+\s*/g, ' + ')
        .replace(/\s+/g, ' ')
        .trim();

interface PaymentMixTooltipProps {
    active?: boolean;
    payload?: Array<{
        name?: string;
        value?: number;
        color?: string;
        payload?: { fill?: string; name?: string };
    }>;
    totalValue: number;
}

const PaymentMixTooltip: React.FC<PaymentMixTooltipProps> = ({ active, payload, totalValue }) => {
    if (!active || !payload || payload.length === 0) return null;

    const point = payload[0];
    const value = Number(point?.value || 0);
    const color = point?.payload?.fill || point?.color || 'var(--primary)';
    const label = formatPaymentLabel(point?.name || point?.payload?.name);
    const share = totalValue > 0 ? (value / totalValue) * 100 : 0;

    return (
        <div
            className="min-w-[170px] rounded-xl border px-3 py-2"
            style={{
                background: 'var(--card-bg)',
                borderColor: 'var(--card-border)',
                boxShadow: 'var(--card-shadow)',
            }}
        >
            <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
                <span className="text-xs font-semibold text-[var(--text-primary)]">{label}</span>
            </div>
            <div className="mt-1 flex items-center justify-between gap-3 text-xs">
                <span className="text-[var(--text-muted)]">Amount</span>
                <span className="font-semibold text-[var(--text-primary)]">
                    ₹{value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
            </div>
            <div className="mt-1 flex items-center justify-between gap-3 text-xs">
                <span className="text-[var(--text-muted)]">Share</span>
                <span className="font-semibold text-[var(--text-primary)]">{share.toFixed(1)}%</span>
            </div>
        </div>
    );
};

export const PaymentSplitChart: React.FC<PaymentSplitChartProps> = ({
    data,
    cardClassName = '',
    title = 'Payment Methods',
}) => {
    const hasData = Array.isArray(data) && data.some((item) => Number(item?.value || 0) > 0);
    const normalizedData = data
        .map((row, idx) => ({
            ...row,
            name: formatPaymentLabel(row?.name),
            fill: COLORS[idx % COLORS.length],
        }))
        .filter((row) => Number(row?.value || 0) > 0)
        .sort((a, b) => Number(b?.value || 0) - Number(a?.value || 0));

    const compactData =
        normalizedData.length > 4
            ? [
                ...normalizedData.slice(0, 3),
                {
                    name: 'Others',
                    value: normalizedData
                        .slice(3)
                        .reduce((sum, row) => sum + Number(row?.value || 0), 0),
                    fill: '#6B7280',
                },
            ]
            : normalizedData;

    const totalValue = compactData.reduce((sum, row) => sum + Number(row?.value || 0), 0);

    return (
        <GlassCard className={`h-full min-h-[360px] p-6 flex flex-col backdrop-blur-0 ${cardClassName}`}>
            <h3 className="mb-4 text-2xl font-medium leading-8" style={{ color: 'var(--text-primary)' }}>{title}</h3>
            <div className="flex-1 w-full h-full min-h-0 flex flex-col">
                {!hasData ? (
                    <div className="h-full flex items-center justify-center text-sm font-medium text-[var(--text-muted)]">
                        No data available for selected period
                    </div>
                ) : (
                    <>
                        <div className="h-[190px] w-full min-h-0">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={compactData}
                                        cx="50%"
                                        cy="50%"
                                        innerRadius={56}
                                        outerRadius={86}
                                        paddingAngle={2}
                                        dataKey="value"
                                    >
                                        {compactData.map((entry, index) => (
                                            <Cell
                                                key={`cell-${index}`}
                                                fill={entry.fill}
                                                stroke="var(--card-bg)"
                                                strokeWidth={2}
                                            />
                                        ))}
                                    </Pie>
                                    <Tooltip
                                        cursor={false}
                                        content={
                                            <PaymentMixTooltip
                                                totalValue={totalValue}
                                            />
                                        }
                                    />
                                    <Legend content={() => null} />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>

                        <div className="mt-3 space-y-1.5 pr-1 text-xs">
                            {compactData.map((entry, index) => {
                                const value = Number(entry?.value || 0);
                                const share = totalValue > 0 ? (value / totalValue) * 100 : 0;
                                return (
                                    <div key={`${entry.name}-${index}`} className="flex items-center justify-between gap-3">
                                        <div className="min-w-0 flex items-center gap-2">
                                            <span
                                                className="h-2.5 w-2.5 rounded-full"
                                                style={{ backgroundColor: entry.fill }}
                                            />
                                            <span
                                                className="truncate font-medium text-[var(--text-secondary)]"
                                                title={entry.name}
                                            >
                                                {entry.name}
                                            </span>
                                        </div>
                                        <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                                            {share.toFixed(1)}%
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </>
                )}
            </div>
        </GlassCard>
    );
};
