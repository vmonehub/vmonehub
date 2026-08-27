'use client';
import React, { useState } from 'react';
import { Layers, Download, Search, Tag, Filter, AlertCircle, Info, FileSpreadsheet } from 'lucide-react';
import * as XLSX from 'xlsx';
import { Button } from '@/components/ui/Button';

export default function HsnSummaryTab({ reportData: hsnData, loading }: { reportData: any[], loading: boolean }) {
    const [search, setSearch] = useState('');
    const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);

    const fetchData = async () => {
        // Parent handles
    };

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

    React.useEffect(() => {
        // Parent handles
    }, []);

    const fmt = (val: number) => `₹ ${(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    if (!hsnData && !loading) {
        return (
            <div className="px-8 mt-8">
                <div className="p-6 bg-background rounded-xl border border-slate-100 shadow-xl shadow-black/[0.02] text-center">
                    <h3 className="text-sm font-black text-foreground mb-2 uppercase tracking-widest">No HSN Data Available</h3>
                    <p className="text-caption font-bold text-muted uppercase tracking-widest">Check selection for taxable supply codes.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="px-8 mt-8 space-y-8 animate-fade-in pb-12">
            
            {/* Header Controls */}
            <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02] flex items-center justify-between">
                <div className="flex items-center gap-6">
                    <div className="p-4 bg-teal-50 rounded-xl">
                        <Layers size={24} className="text-teal-600" />
                    </div>
                    <div>
                        <h2 className="text-sm font-black text-foreground uppercase tracking-tight">HSN / SAC Summary (Table 12)</h2>
                        <p className="text-caption font-bold text-muted uppercase tracking-widest mt-1">Aggregated Item-wise Tax Composition</p>
                    </div>
                </div>
                
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2 bg-surface p-1.5 rounded-xl border border-border">
                        <input 
                            type="date" 
                            value={startDate} 
                            onChange={(e) => setStartDate(e.target.value)}
                            className="bg-transparent border-none text-caption font-black uppercase focus:ring-0 outline-none min-w-[125px]"
                        />
                        <span className="text-caption opacity-30 font-black">→</span>
                        <input 
                            type="date" 
                            value={endDate} 
                            onChange={(e) => setEndDate(e.target.value)}
                            className="bg-transparent border-none text-caption font-black uppercase focus:ring-0 outline-none min-w-[125px]"
                        />
                    </div>
                    <Button 
                        onClick={exportToExcel}
                        variant="cosmos"
                        className="gap-2 px-6"
                        leftIcon={<Download size={14} />}
                    >
                        Export Excel
                    </Button>
                </div>
            </div>

            {/* Table Area */}
            <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                <div className="p-5 border-b border-border bg-surface/50 flex justify-between items-center">
                    <h3 className="text-sm font-black text-foreground uppercase tracking-tight">Category Breakdown</h3>
                    <div className="relative w-64">
                        <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
                        <input 
                            type="text" 
                            placeholder="SEARCH HSN / CODE..." 
                            className="w-full bg-background border border-border rounded-xl pl-10 pr-4 py-2 text-caption font-black uppercase focus:ring-4 focus:ring-teal-500/5 outline-none transition-all"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-border bg-surface/30">
                                <th className="p-6 text-caption font-black uppercase tracking-widest text-muted">HSN/SAC</th>
                                <th className="p-6 text-caption font-black uppercase tracking-widest text-muted">Description</th>
                                <th className="p-6 text-caption font-black uppercase tracking-widest text-muted text-right">Qty (UOM)</th>
                                <th className="p-6 text-caption font-black uppercase tracking-widest text-muted text-right">Taxable Val</th>
                                <th className="p-6 text-caption font-black uppercase tracking-widest text-muted text-right">GST Credits</th>
                                <th className="p-6 text-caption font-black uppercase tracking-widest text-muted text-right font-black">Gross Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                [1, 2, 3].map(i => (
                                    <tr key={i} className="animate-pulse border-b border-border">
                                        <td colSpan={6} className="p-5"><div className="h-4 bg-slate-100 rounded-xl w-full" /></td>
                                    </tr>
                                ))
                            ) : hsnData.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="p-24 text-center">
                                        <div className="p-6 bg-surface rounded-xl w-20 h-20 flex items-center justify-center mx-auto mb-4 border border-dashed border-border">
                                            <FileSpreadsheet className="text-slate-200" size={32} />
                                        </div>
                                        <p className="text-caption font-black text-muted uppercase tracking-widest">No aggregated supplies found for this interval</p>
                                    </td>
                                </tr>
                            ) : hsnData.filter(d => (d.hsnCode || '').includes(search) || (d.description || '').toLowerCase().includes(search.toLowerCase())).map((row, idx) => {
                                const totalValue = (row.taxableValue || 0) + (row.totalTaxAmount || 0);

                                return (
                                    <tr key={idx} className="group border-b border-border last:border-0 hover:bg-surface transition-all">
                                        <td className="p-6">
                                            <span className="font-mono font-black text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-xl text-xs flex items-center gap-2 w-fit"><Tag size={12}/> {row.hsnCode || 'N/A'}</span>
                                        </td>
                                        <td className="p-6">
                                            <p className="text-xs font-black text-foreground leading-tight">{row.description || 'General Merchandise'}</p>
                                        </td>
                                        <td className="p-6 text-right">
                                            <span className="text-xs font-black text-foreground font-mono">{row.totalQty}</span>
                                            <span className="text-caption font-black text-muted uppercase ml-2 tracking-widest">{row.uqc || 'NOS'}</span>
                                        </td>
                                        <td className="p-6 text-right font-black text-muted font-mono text-sm">
                                            {fmt(row.taxableValue)}
                                        </td>
                                        <td className="p-6 text-right font-bold text-teal-600 font-mono text-sm">
                                            {fmt(row.totalTaxAmount)}
                                        </td>
                                        <td className="p-6 text-right font-black text-foreground font-mono text-sm tracking-tight">
                                            {fmt(totalValue)}
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                        {!loading && hsnData.length > 0 && (
                            <tfoot className="bg-surface/50 border-t-2 border-border">
                                <tr>
                                    <td colSpan={3} className="p-5 font-black text-right text-muted text-caption uppercase tracking-[0.2em]">Summary Aggregates</td>
                                    <td className="p-5 font-mono font-black text-right text-foreground text-sm">
                                        {fmt(hsnData.reduce((acc, r) => acc + r.taxableValue, 0))}
                                    </td>
                                    <td className="p-5 font-mono font-black text-right text-teal-600 text-sm">
                                        {fmt(hsnData.reduce((acc, r) => acc + r.totalTaxAmount, 0))}
                                    </td>
                                    <td className="p-5 font-mono font-black text-right text-indigo-600 text-base tracking-tighter">
                                        {fmt(hsnData.reduce((acc, r) => acc + (r.taxableValue + r.totalTaxAmount), 0))}
                                    </td>
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>
            </div>

            {/* Compliance Note */}
            <div className="bg-teal-50/30 rounded-xl p-5 border border-teal-100 flex items-start gap-6 max-w-4xl">
                 <div className="p-4 bg-background rounded-xl border border-teal-100 shadow-sm">
                    <Info size={24} className="text-teal-600" />
                </div>
                <div>
                    <h4 className="text-sm font-black text-teal-900 uppercase tracking-tight">HSN Code Requirements</h4>
                    <p className="text-caption font-medium text-teal-700 mt-2 leading-relaxed italic">
                        GST registered businesses with turnover exceeding ₹5 Cr must report 6-digit HSN codes for all invoices. 
                        This table aggregates supply values by unique HSN/SAC as per GSTR-1 Table 12 requirements.
                    </p>
                </div>
            </div>
        </div>
    );
}
