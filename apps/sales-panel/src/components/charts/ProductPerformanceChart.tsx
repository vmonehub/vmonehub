'use client';
import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { GlassCard } from '@/components/ui/GlassCard';

interface ProductPerformanceChartProps {
    data: any[];
    cardClassName?: string;
    title?: string;
}

interface ProductTooltipProps {
    active?: boolean;
    payload?: Array<{
        value?: number;
        payload?: {
            name?: string;
        };
    }>;
}

const ProductTooltip: React.FC<ProductTooltipProps> = ({ active, payload }) => {
    if (!active || !payload || payload.length === 0) return null;
    const point = payload[0];
    const qty = Number(point?.value || 0);
    const product = String(point?.payload?.name || 'Product');

    return (
        <div
            className="min-w-[170px] rounded-xl border px-3 py-2 text-xs"
            style={{
                background: 'var(--card-bg)',
                borderColor: 'var(--card-border)',
                boxShadow: 'var(--card-shadow)',
            }}
        >
            <div className="font-semibold text-[var(--text-primary)] truncate" title={product}>
                {product}
            </div>
            <div className="mt-1 flex items-center justify-between gap-3">
                <span className="text-[var(--text-muted)]">Qty</span>
                <span className="font-semibold text-[var(--text-primary)]">{qty.toLocaleString('en-IN')}</span>
            </div>
        </div>
    );
};

export const ProductPerformanceChart: React.FC<ProductPerformanceChartProps> = ({
    data,
    cardClassName = '',
    title = 'Top Products',
}) => {
    const hasData = Array.isArray(data) && data.some((item) => Number(item?.quantity || 0) > 0);

    return (
        <GlassCard className={`h-full min-h-[320px] p-6 flex flex-col backdrop-blur-0 ${cardClassName}`}>
            <h3 className="mb-4 text-2xl font-medium leading-8" style={{ color: 'var(--text-primary)' }}>{title}</h3>
            <div className="flex-1 w-full h-full min-h-0">
                {!hasData ? (
                    <div className="h-full flex items-center justify-center text-sm font-medium text-[var(--text-muted)]">
                        No data available for selected period
                    </div>
                ) : (
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                            data={data}
                            margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                        >
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
                            <XAxis
                                dataKey="name"
                                hide
                            />
                            <Tooltip cursor={false} content={<ProductTooltip />} />
                            <Bar dataKey="quantity" fill="var(--dashboard-accent)" radius={[6, 6, 0, 0]} barSize={30} />
                        </BarChart>
                    </ResponsiveContainer>
                )}
            </div>
        </GlassCard>
    );
};
