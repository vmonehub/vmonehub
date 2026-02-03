'use client';
import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { GlassCard } from '@/components/ui/GlassCard';

interface ProductPerformanceChartProps {
    data: any[];
}

export const ProductPerformanceChart: React.FC<ProductPerformanceChartProps> = ({ data }) => {
    return (
        <GlassCard className="h-80 p-6 flex flex-col">
            <h3 className="text-lg font-bold text-gray-700 mb-4">Top Products</h3>
            <div className="flex-1 w-full h-full min-h-0">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                        data={data}
                        margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                    >
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                        <XAxis
                            dataKey="name"
                            tick={{ fontSize: 10, fill: '#6b7280' }}
                            interval={0}
                            axisLine={false}
                            tickLine={false}
                        />
                        <YAxis
                            tick={{ fontSize: 12, fill: '#6b7280' }}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(value) => `${value}`}
                        />
                        <Tooltip
                            contentStyle={{
                                backgroundColor: 'rgba(255, 255, 255, 0.9)',
                                backdropFilter: 'blur(8px)',
                                borderRadius: '8px',
                                border: '1px solid #e5e7eb',
                            }}
                            formatter={(value: any) => [value, 'Qty Sold']}
                        />
                        <Bar dataKey="quantity" fill="#8b5cf6" radius={[4, 4, 0, 0]} barSize={30} />
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </GlassCard>
    );
};
