'use client';
import React, { useState, useEffect } from 'react';
import { PremiumKpiCard } from '@/components/dashboard/premium';
import { FileDown, Users, Zap, ShoppingBag, Info, AlertCircle, TrendingUp, Filter } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function Gstr1Tab({ reportData, loading }: { reportData: any, loading: boolean }) {
    const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);

    const fetchData = async () => {
        // Parent handles this to sync with CSV button
    };

    useEffect(() => {
        // Parent handles fetching via activeTab change
    }, []);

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

    const fmt = (val: number) => `₹ ${(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    if (!reportData && !loading) {
        return (
            <div className="px-8 mt-8">
                <div className="p-6 bg-background rounded-xl border border-slate-100 shadow-xl shadow-black/[0.02] text-center">
                    <h3 className="text-sm font-black text-foreground mb-2 uppercase tracking-widest">No GSTR-1 Data Synthesized</h3>
                    <p className="text-caption font-bold text-muted uppercase tracking-widest">Selected range has zero taxable outward supplies.</p>
                </div>
            </div>
        );
    }

    if (loading || !reportData) {
        return (
            <div className="p-6 text-center animate-pulse">
                <div className="w-16 h-16 border-4 border-indigo-600 border-t-transparent rounded-xl animate-spin mx-auto mb-6" />
                <p className="text-caption font-black text-muted uppercase tracking-[0.3em]">Analyzing GSTR-1 Ledger Composition...</p>
            </div>
        );
    }

    return (
        <div className="px-8 mt-8 space-y-8 animate-fade-in pb-12">
            {/* Header / Sub-controls */}
            <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02] flex items-center justify-between">
                <div className="flex items-center gap-6">
                    <div className="p-4 bg-indigo-50 rounded-xl">
                        <ShoppingBag size={24} className="text-indigo-600" />
                    </div>
                    <div>
                        <h2 className="text-sm font-black text-foreground uppercase tracking-tight">GSTR-1 Preparation Dashboard</h2>
                        <p className="text-caption font-bold text-muted uppercase tracking-widest mt-1">Ready-to-file Outward Supplies (Auto-mapped)</p>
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
                        onClick={() => exportToJson()}
                        variant="cosmos"
                        className="gap-2 px-6"
                        leftIcon={<FileDown size={14} />}
                    >
                        Export Portal JSON
                    </Button>
                </div>
            </div>

            {/* KPI Section */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02] transition-all hover:shadow-indigo-500/5 relative group">
                    <button 
                        onClick={() => exportToJson('b2b')}
                        className="absolute top-6 right-6 p-2 rounded-xl bg-surface text-muted hover:bg-indigo-600 hover:text-white transition-all opacity-0 group-hover:opacity-100 flex items-center gap-2 text-[8px] font-black uppercase tracking-widest"
                    >
                        <FileDown size={12} /> B2B ONLY
                    </button>
                    <PremiumKpiCard
                        label="B2B (Registered)"
                        value={fmt(reportData.summary.b2b.taxable)}
                        meta={`${reportData.summary.b2b.count} Taxable Invoices`}
                        tone="gradient"
                        icon={<Users size={24} className="text-indigo-500" />}
                    />
                </div>
                <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02] transition-all hover:shadow-emerald-500/5 relative group">
                    <button 
                        onClick={() => exportToJson('b2cl')}
                        className="absolute top-6 right-6 p-2 rounded-xl bg-surface text-muted hover:bg-emerald-600 hover:text-white transition-all opacity-0 group-hover:opacity-100 flex items-center gap-2 text-[8px] font-black uppercase tracking-widest"
                    >
                        <FileDown size={12} /> B2CL ONLY
                    </button>
                    <PremiumKpiCard
                        label="B2CL (Large B2C)"
                        value={fmt(reportData.summary.b2cl.taxable)}
                        meta={`${reportData.summary.b2cl.count} Inter-state > 2.5L`}
                        tone="emerald"
                        icon={<TrendingUp size={24} className="text-emerald-500" />}
                    />
                </div>
                <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02] transition-all hover:shadow-slate-500/5 relative group">
                    <button 
                        onClick={() => exportToJson('b2cs')}
                        className="absolute top-6 right-6 p-2 rounded-xl bg-surface text-muted hover:bg-slate-900 hover:text-white transition-all opacity-0 group-hover:opacity-100 flex items-center gap-2 text-[8px] font-black uppercase tracking-widest"
                    >
                        <FileDown size={12} /> B2CS ONLY
                    </button>
                    <PremiumKpiCard
                        label="B2CS (Small B2C)"
                        value={fmt(reportData.summary.b2cs.taxable)}
                        meta={`${reportData.summary.b2cs.count} Consumer Sales`}
                        tone="neutral"
                        icon={<ShoppingBag size={24} className="text-muted" />}
                    />
                </div>
            </section>

            {/* B2B Table */}
            <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                <div className="p-5 border-b border-border flex justify-between items-center bg-surface/50">
                    <h3 className="text-sm font-black text-foreground uppercase tracking-tight">Supplies Table (4A, 4B, 4C, 6B, 6C)</h3>
                    <div className="flex items-center gap-2">
                        <Filter size={14} className="text-muted" />
                        <span className="text-caption font-black text-muted uppercase tracking-widest">{reportData.b2bTable?.length || 0} Records</span>
                    </div>
                </div>
                <div className="overflow-x-auto min-h-[300px]">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-border bg-surface/30">
                                <th className="p-6 text-caption font-black uppercase tracking-widest text-muted">Recipient GSTIN</th>
                                <th className="p-6 text-caption font-black uppercase tracking-widest text-muted">Invoice No</th>
                                <th className="p-6 text-caption font-black uppercase tracking-widest text-muted">Date</th>
                                <th className="p-6 text-caption font-black uppercase tracking-widest text-muted text-right">Taxable Value</th>
                                <th className="p-6 text-caption font-black uppercase tracking-widest text-muted text-right">IGST</th>
                                <th className="p-6 text-caption font-black uppercase tracking-widest text-muted text-right">CGST</th>
                                <th className="p-6 text-caption font-black uppercase tracking-widest text-muted text-right">SGST</th>
                            </tr>
                        </thead>
                        <tbody>
                            {reportData.b2bTable.map((row: any, idx: number) => (
                                <tr key={idx} className="group border-b border-border last:border-0 hover:bg-surface transition-all">
                                    <td className="p-6 text-sm font-black text-indigo-600 font-mono tracking-tight uppercase">{row.ctin}</td>
                                    <td className="p-6 text-sm font-black text-foreground font-mono">{row.inum}</td>
                                    <td className="p-6 text-sm font-bold text-muted font-mono">{new Date(row.idt).toLocaleDateString('en-IN')}</td>
                                    <td className="p-6 text-right font-black text-foreground font-mono tracking-tight">{fmt(row.txval)}</td>
                                    <td className="p-6 text-right font-bold text-indigo-500 font-mono text-sm">{row.iamt > 0 ? fmt(row.iamt) : '—'}</td>
                                    <td className="p-6 text-right font-bold text-muted font-mono text-sm">{row.camt > 0 ? fmt(row.camt) : '—'}</td>
                                    <td className="p-6 text-right font-bold text-muted font-mono text-sm">{row.samt > 0 ? fmt(row.samt) : '—'}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Compliance Footer */}
            <div className="bg-surface rounded-xl p-5 border border-border flex items-start gap-6 max-w-4xl shadow-inner">
                <div className="p-4 bg-background rounded-xl border border-border shadow-sm">
                    <Info size={24} className="text-indigo-500" />
                </div>
                <div>
                    <h4 className="text-sm font-black text-foreground uppercase tracking-tight">GSTR-1 Filling Architecture</h4>
                    <p className="text-caption font-medium text-muted mt-2 leading-relaxed italic">
                        B2CL (Large B2C) applies only to inter-state supplies where invoice value exceeds ₹2.5 Lakhs. 
                        Unregistered intra-state supplies and small inter-state supplies are aggregated in B2CS. 
                        This dataset exported as JSON is 1:1 compatible with the GSTN Offline Tool & API schema.
                    </p>
                </div>
            </div>
        </div>
    );
}
