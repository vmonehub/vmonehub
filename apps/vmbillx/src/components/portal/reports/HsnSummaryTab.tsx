'use client';

import React, { useState } from 'react';
import { Layers, Download, Search, Tag, Info } from 'lucide-react';
import * as XLSX from 'xlsx';
import { Button } from '@/components/ui/Button';

export default function HsnSummaryTab({ reportData: hsnData, loading }: { reportData: any[], loading: boolean }) {
    const [search, setSearch] = useState('');

    const exportToExcel = () => {
        if (!hsnData || hsnData.length === 0) return;
        
        const worksheet = XLSX.utils.json_to_sheet(hsnData.map(row => ({
            "HSN/SAC": row.hsnCode,
            "Description": row.description,
            "Total Qty": row.totalQty,
            "UOM": row.uqc,
            "Taxable Value": row.taxableValue,
            "IGST": row.igstAmount,
            "CGST": row.cgstAmount,
            "SGST": row.sgstAmount,
            "Total Value": row.taxableValue + row.totalTaxAmount
        })));

        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "HSN Summary");
        XLSX.writeFile(workbook, "GST_HSN_Summary.xlsx");
    };

    const fmt = (val: number) => `₹${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    if (!hsnData && !loading) {
        return (
            <div className="rounded-lg border border-gray-200 bg-white p-12 text-center">
                <h3 className="text-sm font-semibold text-gray-900 mb-1">No HSN Summary Available</h3>
                <p className="text-[12px] text-gray-500">Check selection for taxable supply transactions.</p>
            </div>
        );
    }

    const filteredData = (hsnData || []).filter(d => (d.hsnCode || '').includes(search) || (d.description || '').toLowerCase().includes(search.toLowerCase()));

    return (
        <div className="space-y-6">
            {/* Header Controls */}
            <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-md bg-teal-50 text-teal-600">
                        <Layers size={18} />
                    </div>
                    <div>
                        <h2 className="text-sm font-semibold text-gray-900">HSN / SAC Summary (Table 12)</h2>
                        <p className="text-[12px] text-gray-500">Aggregated commodity-level tax breakdown for GSTR-1</p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <div className="relative w-full sm:w-64">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input 
                            type="text" 
                            placeholder="Filter HSN or description..." 
                            className="h-9 w-full rounded-md border border-gray-200 bg-white pl-9 pr-3 text-[13px] text-gray-900 placeholder:text-gray-400 outline-none focus:border-blue-500"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                    <Button 
                        onClick={exportToExcel}
                        variant="outline"
                        size="sm"
                        className="h-9 text-[13px] border-gray-200"
                        leftIcon={<Download size={14} />}
                    >
                        Export Excel
                    </Button>
                </div>
            </div>

            {/* Table Area */}
            <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="min-w-[700px] w-full text-left text-[12px]">
                        <thead className="bg-gray-50 text-[11px] font-medium text-gray-500 uppercase tracking-wider">
                            <tr>
                                <th className="px-4 py-2.5">HSN/SAC</th>
                                <th className="px-4 py-2.5">Description</th>
                                <th className="px-4 py-2.5 text-right">Quantity</th>
                                <th className="px-4 py-2.5 text-right">Taxable Value</th>
                                <th className="px-4 py-2.5 text-right">Tax Amount</th>
                                <th className="px-4 py-2.5 text-right">Gross Total</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-gray-700">
                            {loading ? (
                                [1, 2, 3].map(i => (
                                    <tr key={i} className="animate-pulse h-11">
                                        <td colSpan={6} className="px-4"><div className="h-4 bg-gray-100 rounded w-full" /></td>
                                    </tr>
                                ))
                            ) : filteredData.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="p-12 text-center text-gray-400">
                                        No aggregated supplies found matching query.
                                    </td>
                                </tr>
                            ) : (
                                filteredData.map((row, idx) => {
                                    const totalValue = (row.taxableValue || 0) + (row.totalTaxAmount || 0);
                                    return (
                                        <tr key={idx} className="h-11 hover:bg-gray-50 transition-colors">
                                            <td className="px-4 font-mono font-medium text-blue-600">
                                                {row.hsnCode || 'N/A'}
                                            </td>
                                            <td className="px-4 text-gray-900 font-medium max-w-xs truncate">
                                                {row.description || 'General Supplies'}
                                            </td>
                                            <td className="px-4 text-right tabular-nums text-gray-700">
                                                {row.totalQty} <span className="text-[10px] text-gray-400 font-medium">{row.uqc || 'NOS'}</span>
                                            </td>
                                            <td className="px-4 text-right tabular-nums text-gray-900 font-medium">
                                                {fmt(row.taxableValue)}
                                            </td>
                                            <td className="px-4 text-right tabular-nums text-gray-600">
                                                {fmt(row.totalTaxAmount)}
                                            </td>
                                            <td className="px-4 text-right tabular-nums font-semibold text-gray-900">
                                                {fmt(totalValue)}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Compliance Info */}
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 text-[12px] text-gray-600 flex items-start gap-3">
                <Info size={16} className="text-teal-600 mt-0.5 shrink-0" />
                <p>
                    HSN summary Table 12 is mandatory for all B2B outward supplies and B2C supplies based on annual aggregate turnover thresholds (4-digit for ≤ ₹5 Cr, 6-digit for &gt; ₹5 Cr).
                </p>
            </div>
        </div>
    );
}
