'use client';
import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { GlassCard } from '@/components/ui/GlassCard';

interface GSTSummaryChartProps {
    data: any[];
}

export const GSTSummaryChart: React.FC<GSTSummaryChartProps> = ({ data }) => {
    return (
        <GlassCard className="h-80 p-6 flex flex-col">
            <h3 className="text-lg font-bold text-gray-700 mb-4">Tax Summary</h3>
            <div className="flex-1 w-full h-full min-h-0">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                        data={data}
                        margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
                    >
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                        <XAxis dataKey="month" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                        <YAxis hide />
                        <Tooltip
                            cursor={{ fill: 'transparent' }}
                            contentStyle={{
                                backgroundColor: 'rgba(255, 255, 255, 0.9)',
                                backdropFilter: 'blur(8px)',
                                borderRadius: '8px',
                                border: '1px solid #e5e7eb',
                            }}
                        />
                        <Legend />
                        <Bar dataKey="cgst" stackId="a" fill="#3b82f6" name="CGST" radius={[0, 0, 4, 4]} />
                        <Bar dataKey="sgst" stackId="a" fill="#8b5cf6" name="SGST" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="igst" stackId="a" fill="#f59e0b" name="IGST" radius={[4, 4, 0, 0]} />
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </GlassCard>
    );
};
