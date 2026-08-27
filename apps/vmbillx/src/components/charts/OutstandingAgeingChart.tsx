'use client';
import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { GlassCard } from '@/components/ui/GlassCard';

interface OutstandingAgeingChartProps {
    data: any[];
    cardClassName?: string;
    title?: string;
    embedded?: boolean;
}

interface OutstandingTooltipProps {
    active?: boolean;
    payload?: Array<{
        value?: number;
        payload?: {
            name?: string;
        };
    }>;
}

const OutstandingTooltip: React.FC<OutstandingTooltipProps> = ({ active, payload }) => {
    if (!active || !payload || payload.length === 0) return null;
    const point = payload[0];
    const value = Number(point?.value || 0);
    const bucket = String(point?.payload?.name || '').replace('Days', 'D');

    return (
        <div
            className="min-w-[170px] rounded-xl border px-3 py-2 text-xs"
            style={{
                background: 'var(--card-bg)',
                borderColor: 'var(--card-border)',
                boxShadow: 'var(--card-shadow)',
            }}
        >
            <div className="font-semibold text-[var(--text-primary)]">{bucket || 'Bucket'}</div>
            <div className="mt-1 flex items-center justify-between gap-3">
                <span className="text-[var(--text-muted)]">Due</span>
                <span className="font-semibold text-[var(--text-primary)]">
                    ₹{value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
            </div>
        </div>
    );
};

export const OutstandingAgeingChart: React.FC<OutstandingAgeingChartProps> = ({
    data,
    cardClassName = '',
    title = 'Outstanding Ageing',
    embedded = false,
}) => {
    const hasData = Array.isArray(data) && data.some((item) => Number(item?.value || 0) > 0);
    const barColors = [
        'var(--color-success)',
        'var(--color-warning)',
        'var(--color-warning)',
        'var(--color-danger)',
    ];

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
                        <BarChart
                            data={data}
                            layout="vertical"
                            margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                        >
                            <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="var(--chart-grid)" />
                            <XAxis type="number" hide />
                            <YAxis
                                dataKey="name"
                                type="category"
                                tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
                                width={80}
                                axisLine={false}
                                tickLine={false}
                                tickFormatter={(value) => value.replace('Days', 'D')}
                            />
                            <Tooltip cursor={false} content={<OutstandingTooltip />} />
                            <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={20}>
                                {data.map((_, index) => (
                                    <Cell key={`cell-${index}`} fill={barColors[index % 4]} />
                                ))}
                            </Bar>
                        </BarChart>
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
