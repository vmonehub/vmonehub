'use client';

import React, { useState } from 'react';
import { Search, Hourglass, Printer, Users, ShieldAlert, FileText } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function AgeingSummaryTab({ reportData: ageingData, loading }: { reportData: any[], loading: boolean }) {
    const [search, setSearch] = useState('');

    const exportToPdf = () => {
        window.print();
    };

    const fmt = (val: number) => `₹${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    if (!ageingData && !loading) {
        return (
            <div className="rounded-lg border border-gray-200 bg-white p-12 text-center">
                <h3 className="text-sm font-semibold text-gray-900 mb-1">No Ageing Data Analyzed</h3>
                <p className="text-[12px] text-gray-500">Selected customer accounts currently have clear payment records.</p>
            </div>
        );
    }

    const filteredData = (ageingData || []).filter(d => (d.customerName || '').toLowerCase().includes(search.toLowerCase()));

    return (
        <div className="space-y-6">
            {/* Header / Sub-controls */}
            <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-md bg-amber-50 text-amber-600">
                        <Hourglass size={18} />
                    </div>
                    <div>
                        <h2 className="text-sm font-semibold text-gray-900">Receivables Ageing Matrix</h2>
                        <p className="text-[12px] text-gray-500">Chronological analysis of outstanding debt and credit watch</p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <div className="relative w-full sm:w-64">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input 
                            type="text" 
                            placeholder="Filter by customer..." 
                            className="h-9 w-full rounded-md border border-gray-200 bg-white pl-9 pr-3 text-[13px] text-gray-900 placeholder:text-gray-400 outline-none focus:border-teal-500"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                    <Button 
                        onClick={exportToPdf}
                        variant="outline"
                        size="sm"
                        className="h-9 text-[13px] border-gray-200"
                        leftIcon={<Printer size={14} />}
                    >
                        Print Matrix
                    </Button>
                </div>
            </div>

            {/* Ageing Table */}
            <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="min-w-[800px] w-full text-left text-[12px]">
                        <thead className="bg-gray-50 text-[11px] font-medium text-gray-500 uppercase tracking-wider">
                            <tr>
                                <th className="px-4 py-2.5">Customer Account</th>
                                <th className="px-4 py-2.5 text-right">Current (Not Due)</th>
                                <th className="px-4 py-2.5 text-right">1-30 Days</th>
                                <th className="px-4 py-2.5 text-right">31-60 Days</th>
                                <th className="px-4 py-2.5 text-right">61-90 Days</th>
                                <th className="px-4 py-2.5 text-right">90+ Days</th>
                                <th className="px-4 py-2.5 text-right">Total Balance</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-gray-700">
                            {loading ? (
                                [1, 2, 3, 4, 5].map(i => (
                                    <tr key={i} className="animate-pulse h-11">
                                        <td colSpan={7} className="px-4"><div className="h-4 bg-gray-100 rounded w-full" /></td>
                                    </tr>
                                ))
                            ) : filteredData.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="p-12 text-center text-gray-400">
                                        No outstanding receivables detected matching filter.
                                    </td>
                                </tr>
                            ) : (
                                filteredData.map((row, idx) => (
                                    <tr key={idx} className="h-11 hover:bg-gray-50 transition-colors">
                                        <td className="px-4 font-medium text-gray-900">
                                            <div className="flex items-center gap-2">
                                                <span>{row.customerName}</span>
                                                {row.isHighRisk && (
                                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-red-200 bg-red-50 text-[10px] font-medium text-red-700">
                                                        <ShieldAlert size={10} /> Watch
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-4 text-right tabular-nums text-gray-600">{row.current > 0 ? fmt(row.current) : '—'}</td>
                                        <td className="px-4 text-right tabular-nums text-amber-700 font-medium">{row.bucket0_30 > 0 ? fmt(row.bucket0_30) : '—'}</td>
                                        <td className="px-4 text-right tabular-nums text-orange-700 font-medium">{row.bucket31_60 > 0 ? fmt(row.bucket31_60) : '—'}</td>
                                        <td className="px-4 text-right tabular-nums text-rose-700 font-medium">{row.bucket61_90 > 0 ? fmt(row.bucket61_90) : '—'}</td>
                                        <td className="px-4 text-right tabular-nums text-red-900 font-semibold">{row.bucket90Plus > 0 ? fmt(row.bucket90Plus) : '—'}</td>
                                        <td className="px-4 text-right tabular-nums font-semibold text-gray-900 border-l border-gray-100">{fmt(row.total)}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                        {!loading && filteredData.length > 0 && (
                            <tfoot className="border-t-2 border-gray-200 bg-gray-50 font-semibold text-gray-900 text-[12px]">
                                <tr>
                                    <td className="px-4 py-3 uppercase tracking-wider text-[11px]">Total Portfolio</td>
                                    <td className="px-4 py-3 text-right tabular-nums">{fmt(filteredData.reduce((acc, r) => acc + (r.current || 0), 0))}</td>
                                    <td className="px-4 py-3 text-right tabular-nums text-amber-700">{fmt(filteredData.reduce((acc, r) => acc + (r.bucket0_30 || 0), 0))}</td>
                                    <td className="px-4 py-3 text-right tabular-nums text-orange-700">{fmt(filteredData.reduce((acc, r) => acc + (r.bucket31_60 || 0), 0))}</td>
                                    <td className="px-4 py-3 text-right tabular-nums text-rose-700">{fmt(filteredData.reduce((acc, r) => acc + (r.bucket61_90 || 0), 0))}</td>
                                    <td className="px-4 py-3 text-right tabular-nums text-red-900">{fmt(filteredData.reduce((acc, r) => acc + (r.bucket90Plus || 0), 0))}</td>
                                    <td className="px-4 py-3 text-right tabular-nums font-bold text-teal-700 border-l border-gray-200">{fmt(filteredData.reduce((acc, r) => acc + (r.total || 0), 0))}</td>
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>
            </div>

            {/* Disclaimer */}
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 text-[12px] text-gray-600 flex items-start gap-3">
                <FileText size={16} className="text-gray-400 mt-0.5 shrink-0" />
                <p>
                    Ageing is computed relative to the invoice due dates. Accounts in red buckets (&gt;60 days) require immediate follow-up to maintain liquidity.
                </p>
            </div>
        </div>
    );
}
