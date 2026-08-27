'use client';
import React from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { GlassCard } from '@/components/ui/GlassCard';

interface SalesTrendChartProps {
    data: any[];
    cardClassName?: string;
    title?: string;
    embedded?: boolean;
}

interface SalesTrendTooltipProps {
    active?: boolean;
    payload?: Array<{
        value?: number;
    }>;
    label?: string;
}

const SalesTrendTooltip: React.FC<SalesTrendTooltipProps> = ({ active, payload, label }) => {
    if (!active || !payload || payload.length === 0) return null;
    const value = Number(payload[0]?.value || 0);
    const shortDate = label
        ? new Date(label).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
        : '-';

    return (
        <div
            className="min-w-[150px] rounded-xl border px-3 py-2 text-xs"
            style={{
                background: 'var(--card-bg)',
                borderColor: 'var(--card-border)',
                boxShadow: 'var(--card-shadow)',
            }}
        >
            <div className="font-semibold text-[var(--text-primary)]">{shortDate}</div>
            <div className="mt-1 flex items-center justify-between gap-3">
                <span className="text-[var(--text-muted)]">Sales</span>
                <span className="font-semibold text-[var(--text-primary)]">
                    ₹{value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
            </div>
        </div>
    );
};

export const SalesTrendChart: React.FC<SalesTrendChartProps> = ({
    data,
    cardClassName = '',
    title = 'Sales Trend',
    embedded = false,
}) => {
    const hasData = Array.isArray(data) && data.some((item) => Number(item?.amount || 0) > 0);

    const chartContent = (
        <>
            {title ? (
                <h3 className="mb-3 text-[15px] font-semibold leading-5 text-gray-900">{title}</h3>
            ) : null}
            <div className="flex-1 w-full h-full min-h-0">
                {!hasData ? (
                    <div className="h-full flex items-center justify-center text-sm font-medium text-[var(--text-muted)]">
                        No data available for selected period
                    </div>
                ) : (
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart
                            data={data}
                            margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                        >
                            <defs>
                                <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.22} />
                                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0.02} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
                            <XAxis
                                dataKey="date"
                                tick={{ fontSize: 12, fill: 'var(--text-muted)' }}
                                axisLine={false}
                                tickLine={false}
                                tickFormatter={(value) => new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                            />
                            <YAxis
                                tick={{ fontSize: 12, fill: 'var(--text-muted)' }}
                                axisLine={false}
                                tickLine={false}
                                tickFormatter={(value) => `₹${value / 1000}k`}
                            />
                            <Tooltip cursor={false} content={<SalesTrendTooltip />} />
                            <Area
                                type="monotone"
                                dataKey="amount"
                                stroke="#2563EB"
                                strokeWidth={3}
                                fillOpacity={1}
                                fill="url(#colorSales)"
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                )}
            </div>
        </>
    );

    if (embedded) {
        return <div className={`flex h-full min-h-0 flex-col ${cardClassName}`}>{chartContent}</div>;
    }

    return (
        <GlassCard className={`h-full min-h-[320px] p-6 flex flex-col backdrop-blur-0 ${cardClassName}`}>
            {chartContent}
        </GlassCard>
    );
};
