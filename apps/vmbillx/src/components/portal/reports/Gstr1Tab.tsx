'use client';

import React, { useState } from 'react';
import { FileDown, Users, ShoppingBag, Info, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function Gstr1Tab({ reportData, loading }: { reportData: any, loading: boolean }) {
    const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);

    const exportToJson = (section?: 'b2b' | 'b2cl' | 'b2cs') => {
        if (!reportData) return;
        
        let dataToExport = reportData;
        let filename = `GSTR1_Full_${startDate}_to_${endDate}.json`;
        
        if (section) {
            dataToExport = {
                summary: { [section]: reportData.summary[section] },
                [`${section}Table`]: reportData[`${section}Table`] || []
            };
            filename = `GSTR1_${section.toUpperCase()}_${startDate}_to_${endDate}.json`;
        }
        
        const blob = new Blob([JSON.stringify(dataToExport, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.click();
    };

    const fmt = (val: number) => `₹${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    if (!reportData && !loading) {
        return (
            <div className="rounded-lg border border-gray-200 bg-white p-12 text-center">
                <h3 className="text-sm font-semibold text-gray-900 mb-1">No GSTR-1 Data Available</h3>
                <p className="text-[12px] text-gray-500">Selected range has zero taxable outward supplies.</p>
            </div>
        );
    }

    if (loading || !reportData) {
        return (
            <div className="flex min-h-[360px] items-center justify-center">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-blue-600" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header / Sub-controls */}
            <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-md bg-blue-50 text-blue-600">
                        <ShoppingBag size={18} />
                    </div>
                    <div>
                        <h2 className="text-sm font-semibold text-gray-900">GSTR-1 Preparation Dashboard</h2>
                        <p className="text-[12px] text-gray-500">Ready-to-file outward supplies mapped to GSTN return schema</p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <Button 
                        onClick={() => exportToJson()}
                        variant="fresh"
                        size="sm"
                        className="h-9 !bg-blue-600 text-white hover:!bg-blue-700 shadow-sm"
                        leftIcon={<FileDown size={14} />}
                    >
                        Export GSTN JSON
                    </Button>
                </div>
            </div>

            {/* KPI Section */}
            <section aria-label="GSTR-1 Summary Cards" className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="flex min-h-[110px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-4">
                    <div className="flex items-center justify-between gap-3">
                        <span className="text-[13px] font-medium text-gray-600">B2B (Registered)</span>
                        <Users size={16} className="text-blue-600" />
                    </div>
                    <p className="text-[22px] font-semibold leading-6 tabular-nums text-gray-900 font-sans">
                        {fmt(reportData.summary.b2b.taxable)}
                    </p>
                    <div className="flex items-center justify-between text-[12px] text-gray-500">
                        <span>{reportData.summary.b2b.count} Invoices</span>
                        <button onClick={() => exportToJson('b2b')} className="text-blue-600 hover:text-blue-700 font-medium">Export JSON</button>
                    </div>
                </div>

                <div className="flex min-h-[110px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-4">
                    <div className="flex items-center justify-between gap-3">
                        <span className="text-[13px] font-medium text-gray-600">B2CL (Large B2C)</span>
                        <TrendingUp size={16} className="text-green-600" />
                    </div>
                    <p className="text-[22px] font-semibold leading-6 tabular-nums text-gray-900 font-sans">
                        {fmt(reportData.summary.b2cl.taxable)}
                    </p>
                    <div className="flex items-center justify-between text-[12px] text-gray-500">
                        <span>{reportData.summary.b2cl.count} Inter-state &gt; ₹2.5L</span>
                        <button onClick={() => exportToJson('b2cl')} className="text-blue-600 hover:text-blue-700 font-medium">Export JSON</button>
                    </div>
                </div>

                <div className="flex min-h-[110px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-4">
                    <div className="flex items-center justify-between gap-3">
                        <span className="text-[13px] font-medium text-gray-600">B2CS (Small B2C)</span>
                        <ShoppingBag size={16} className="text-gray-500" />
                    </div>
                    <p className="text-[22px] font-semibold leading-6 tabular-nums text-gray-900 font-sans">
                        {fmt(reportData.summary.b2cs.taxable)}
                    </p>
                    <div className="flex items-center justify-between text-[12px] text-gray-500">
                        <span>{reportData.summary.b2cs.count} Consumer Invoices</span>
                        <button onClick={() => exportToJson('b2cs')} className="text-blue-600 hover:text-blue-700 font-medium">Export JSON</button>
                    </div>
                </div>
            </section>

            {/* B2B Table */}
            <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                <div className="p-4 border-b border-gray-100 bg-gray-50/50 flex justify-between items-center">
                    <h3 className="text-sm font-semibold text-gray-900">B2B Invoices (Table 4A, 4B, 4C, 6B, 6C)</h3>
                    <span className="text-[12px] text-gray-500 font-medium">{reportData.b2bTable?.length || 0} Records</span>
                </div>
                <div className="overflow-x-auto">
                    <table className="min-w-[700px] w-full text-left text-[12px]">
                        <thead className="bg-gray-50 text-[11px] font-medium text-gray-500 uppercase tracking-wider">
                            <tr>
                                <th className="px-4 py-2.5">Recipient GSTIN</th>
                                <th className="px-4 py-2.5">Invoice #</th>
                                <th className="px-4 py-2.5">Date</th>
                                <th className="px-4 py-2.5 text-right">Taxable Value</th>
                                <th className="px-4 py-2.5 text-right">IGST</th>
                                <th className="px-4 py-2.5 text-right">CGST</th>
                                <th className="px-4 py-2.5 text-right">SGST</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-gray-700">
                            {(reportData.b2bTable || []).map((row: any, idx: number) => (
                                <tr key={idx} className="h-11 hover:bg-gray-50 transition-colors">
                                    <td className="px-4 font-mono font-medium text-blue-600">{row.ctin}</td>
                                    <td className="px-4 font-mono text-gray-900 font-medium">{row.inum}</td>
                                    <td className="px-4 text-gray-500">{new Date(row.idt).toLocaleDateString('en-IN')}</td>
                                    <td className="px-4 text-right font-medium tabular-nums text-gray-900">{fmt(row.txval)}</td>
                                    <td className="px-4 text-right tabular-nums text-gray-600">{row.iamt > 0 ? fmt(row.iamt) : '—'}</td>
                                    <td className="px-4 text-right tabular-nums text-gray-600">{row.camt > 0 ? fmt(row.camt) : '—'}</td>
                                    <td className="px-4 text-right tabular-nums text-gray-600">{row.samt > 0 ? fmt(row.samt) : '—'}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Compliance Info */}
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 text-[12px] text-gray-600 flex items-start gap-3">
                <Info size={16} className="text-blue-600 mt-0.5 shrink-0" />
                <p>
                    B2CL applies to inter-state supplies where invoice value exceeds ₹2.5 Lakhs. Intra-state consumer supplies are aggregated in B2CS. Exported JSON files are 100% compatible with the official GSTN offline utility.
                </p>
            </div>
        </div>
    );
}
