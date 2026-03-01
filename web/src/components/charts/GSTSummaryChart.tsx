'use client';
import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { GlassCard } from '@/components/ui/GlassCard';

interface GSTSummaryChartProps {
    data: any[];
    cardClassName?: string;
    title?: string;
}

interface GstTooltipProps {
    active?: boolean;
    payload?: Array<{
        value?: number;
        name?: string;
    }>;
    label?: string;
}

const GST_LABEL_MAP: Record<string, string> = {
    cgstSgst: 'Output',
    inputCgstSgst: 'Input',
    igst: 'Output',
    inputIgst: 'Input',
};

const GstTooltip: React.FC<GstTooltipProps> = ({ active, payload, label }) => {
    if (!active || !payload || payload.length === 0) return null;

    const point = payload[0];
    const value = Number(point?.value || 0);
    const kind = GST_LABEL_MAP[String(point?.name || '')] || 'Amount';
    const slab = String(label || '').trim() || 'GST';

    return (
        <div
            className="min-w-[150px] rounded-xl border px-3 py-2 text-xs"
            style={{
                background: 'var(--card-bg)',
                borderColor: 'var(--card-border)',
                boxShadow: 'var(--card-shadow)',
            }}
        >
            <div className="font-semibold text-[var(--text-primary)]">{slab}</div>
            <div className="mt-1 flex items-center justify-between gap-3">
                <span className="text-[var(--text-muted)]">{kind}</span>
                <span className="font-semibold text-[var(--text-primary)]">
                    ₹{value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
            </div>
        </div>
    );
};

export const GSTSummaryChart: React.FC<GSTSummaryChartProps> = ({
    data,
    cardClassName = '',
    title = 'Tax Summary',
}) => {
    // Check if there is any data (output OR input)
    const hasData = Array.isArray(data) && data.some((item) =>
        Number(item?.cgstSgst || 0) > 0 ||
        Number(item?.igst || 0) > 0 ||
        Number(item?.inputCgstSgst || 0) > 0 ||
        Number(item?.inputIgst || 0) > 0
    );

    return (
        <GlassCard className={`h-full min-h-[320px] p-4 flex flex-col overflow-hidden backdrop-blur-0 ${cardClassName}`}>
            <div className="flex justify-between items-center mb-2">
                <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{title}</h3>
                <div className="flex gap-3 text-[10px]">
                    <div className="flex items-center gap-1">
                        <div className="w-2 h-2 rounded-full bg-[var(--color-info)]"></div>
                        <span className="text-[var(--text-secondary)]">Output (Sales)</span>
                    </div>
                    <div className="flex items-center gap-1">
                        <div className="w-2 h-2 rounded-full bg-[var(--color-success)]"></div>
                        <span className="text-[var(--text-secondary)]">Input (Purchase)</span>
                    </div>
                </div>
            </div>

            <div className="flex flex-col gap-2 flex-1 min-h-0">
                {!hasData ? (
                    <div className="h-full flex items-center justify-center text-sm font-medium text-[var(--text-muted)]">
                        No data available for selected period
                    </div>
                ) : (
                    <>
                        {/* CGST / SGST Section */}
                        <div className="flex flex-col h-full min-h-0">
                            <p className="text-[10px] font-bold text-[var(--text-muted)] mb-1 uppercase tracking-widest">CGST / SGST</p>
                            <div className="flex-1 w-full min-h-0">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={data} margin={{ top: 5, right: 10, left: -25, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
                                        <XAxis dataKey="name" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                                        <YAxis hide />
                                        <Tooltip cursor={false} content={<GstTooltip />} />
                                        <Bar dataKey="cgstSgst" name="cgstSgst" fill="var(--color-info)" radius={[6, 6, 0, 0]} barSize={20} />
                                        <Bar dataKey="inputCgstSgst" name="inputCgstSgst" fill="var(--color-success)" radius={[6, 6, 0, 0]} barSize={20} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* IGST Section */}
                        <div className="flex flex-col h-full min-h-0">
                            <p className="text-[10px] font-bold text-[var(--text-muted)] mb-1 uppercase tracking-widest">IGST</p>
                            <div className="flex-1 w-full min-h-0">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={data} margin={{ top: 5, right: 10, left: -25, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
                                        <XAxis dataKey="name" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                                        <YAxis hide />
                                        <Tooltip cursor={false} content={<GstTooltip />} />
                                        <Bar dataKey="igst" name="igst" fill="var(--color-warning)" radius={[6, 6, 0, 0]} barSize={20} />
                                        <Bar dataKey="inputIgst" name="inputIgst" fill="var(--color-success)" radius={[6, 6, 0, 0]} barSize={20} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </GlassCard>
    );
};
