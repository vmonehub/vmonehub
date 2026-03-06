'use client';
import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { GlassCard } from '@/components/ui/GlassCard';

interface CategorySalesChartProps {
    data: any[];
}

const COLORS = ['#0BA97F', '#12B76A', '#14B8A6', '#0F766E', '#34D399'];

interface CategoryTooltipProps {
    active?: boolean;
    payload?: Array<{
        value?: number;
        payload?: {
            category?: string;
        };
    }>;
}

const CategoryTooltip: React.FC<CategoryTooltipProps> = ({ active, payload }) => {
    if (!active || !payload || payload.length === 0) return null;
    const point = payload[0];
    const value = Number(point?.value || 0);
    const category = String(point?.payload?.category || 'Category');

    return (
        <div
            className="min-w-[170px] rounded-xl border px-3 py-2 text-xs"
            style={{
                background: 'var(--card-bg)',
                borderColor: 'var(--card-border)',
                boxShadow: 'var(--card-shadow)',
            }}
        >
            <div className="font-semibold text-[var(--text-primary)] truncate" title={category}>
                {category}
            </div>
            <div className="mt-1 flex items-center justify-between gap-3">
                <span className="text-[var(--text-muted)]">Revenue</span>
                <span className="font-semibold text-[var(--text-primary)]">
                    ₹{value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
            </div>
        </div>
    );
};

export const CategorySalesChart: React.FC<CategorySalesChartProps> = ({ data }) => {
    return (
        <GlassCard className="h-80 p-6 flex flex-col">
            <h3 className="text-lg font-bold mb-4" style={{ color: 'var(--text-primary)' }}>Sales by Category</h3>
            <div className="flex-1 w-full h-full min-h-0">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                        data={data}
                        layout="vertical"
                        margin={{ top: 5, right: 30, left: 40, bottom: 5 }}
                    >
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--chart-grid)" />
                        <XAxis type="number" hide />
                        <YAxis
                            dataKey="category"
                            type="category"
                            tick={{ fontSize: 12, fill: 'var(--text-muted)', width: 100 }}
                            axisLine={false}
                            tickLine={false}
                            width={100}
                        />
                        <Tooltip cursor={false} content={<CategoryTooltip />} />
                        <Bar dataKey="sales" radius={[0, 4, 4, 0]} barSize={20}>
                            {data.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </GlassCard>
    );
};
