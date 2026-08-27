'use client';
import React, { useState } from 'react';
import { PremiumKpiCard } from '@/components/dashboard/premium';
import { Landmark, FileText, UploadCloud, AlertCircle, CheckCircle2, ShieldCheck, Info, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function Gstr9Tab({ reportData, loading }: { reportData: any, loading: boolean }) {
    const currentYear = new Date().getMonth() >= 3 ? new Date().getFullYear() : new Date().getFullYear() - 1;
    const defaultFY = `${currentYear}-${currentYear + 1}`;
    
    const [year, setYear] = useState(defaultFY);

    const fetchData = async () => {
        // Parent handles
    };

    React.useEffect(() => {
        // Parent handles fetching via activeTab change
    }, []);

    const exportToJson = () => {
        if (!reportData) return;
        
        const exportData = {
            gstin: "YOUR_GSTIN",
            fp: year.replace('-', ''),
            outward_supplies: {
                b2b: reportData.outwardSupplies.b2b,
                b2c: reportData.outwardSupplies.b2c,
                exp: reportData.outwardSupplies.exports,
                total_taxable: reportData.outwardSupplies.totalTurnover,
                total_tax: reportData.outwardSupplies.totalTax
            },
            itc_availed: {
                cgst: reportData.itcClaimed.cgst,
                sgst: reportData.itcClaimed.sgst,
                igst: reportData.itcClaimed.igst,
                total: reportData.itcClaimed.total
            }
        };

        const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `GSTR9_${year}_Export.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const fmt = (val: number) => `₹ ${(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    if (!reportData && !loading) {
        return (
            <div className="px-8 mt-8">
                <div className="p-6 bg-background rounded-xl border border-slate-100 shadow-xl shadow-black/[0.02] text-center">
                    <h3 className="text-sm font-black text-foreground mb-2 uppercase tracking-widest">No GSTR-9 Data Available</h3>
                    <p className="text-caption font-bold text-muted uppercase tracking-widest">Selected Fiscal Year has no consolidated records.</p>
                </div>
            </div>
        );
    }

    if (loading || !reportData) {
        return (
            <div className="px-8 mt-8 space-y-8 animate-pulse">
                <div className="h-24 bg-surface rounded-xl border border-slate-100" />
                <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
                    {[1, 2, 3, 4].map(i => <div key={i} className="h-44 bg-surface rounded-xl" />)}
                </div>
                <div className="grid lg:grid-cols-2 gap-8">
                    <div className="h-96 bg-surface rounded-xl" />
                    <div className="h-96 bg-surface rounded-xl" />
                </div>
            </div>
        );
    }

    return (
        <div className="px-8 mt-8 space-y-8 animate-fade-in pb-12">
            
            {/* Annual Header */}
            <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02] flex items-center justify-between">
                <div className="flex items-center gap-6">
                    <div className="p-4 bg-teal-50 rounded-xl">
                        <Landmark size={24} className="text-teal-600" />
                    </div>
                    <div>
                        <h2 className="text-sm font-black text-foreground uppercase tracking-tight">GSTR-9 Annual Return Builder</h2>
                        <p className="text-caption font-bold text-muted uppercase tracking-widest mt-1">Full Fiscal Year Consolidation (Outward + ITC)</p>
                    </div>
                </div>
                
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-3 bg-surface pl-6 pr-3 py-1.5 rounded-xl border border-border">
                        <Calendar size={14} className="text-muted" />
                        <select 
                            value={year} 
                            onChange={(e) => setYear(e.target.value)}
                            className="bg-transparent border-none text-caption font-black uppercase focus:ring-0 outline-none pr-8 cursor-pointer"
                        >
                            <option value="2025-2026">FY 2025-2026</option>
                            <option value="2024-2025">FY 2024-2025</option>
                            <option value="2023-2024">FY 2023-2024</option>
                        </select>
                    </div>
                    <Button 
                        onClick={exportToJson}
                        variant="cosmos"
                        className="gap-2 px-6"
                        leftIcon={<UploadCloud size={14} />}
                    >
                        Export JSON File
                    </Button>
                </div>
            </div>

            {/* KPI Grid */}
            <section className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
                <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02] transition-all hover:shadow-teal-500/5">
                    <PremiumKpiCard
                        label="Gross Turnover"
                        value={fmt(reportData.outwardSupplies.totalTurnover)}
                        meta="B2B + B2C Revenue"
                        tone="gradient"
                        icon={<FileText size={24} className="text-indigo-500" />}
                    />
                </div>
                <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02] transition-all hover:shadow-emerald-500/5">
                    <PremiumKpiCard
                        label="Annual ITC Claimed"
                        value={fmt(reportData.itcClaimed.total)}
                        meta="Total Input Credits"
                        tone="emerald"
                        icon={<ShieldCheck size={24} className="text-emerald-500" />}
                    />
                </div>
                <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02] transition-all hover:shadow-rose-500/5">
                    <PremiumKpiCard
                        label="Total Tax Liability"
                        value={fmt(reportData.liability.totalPayable)}
                        meta="Annual Output Tax"
                        tone="neutral"
                        icon={<CheckCircle2 size={24} className="text-rose-500" />}
                    />
                </div>
                <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02] transition-all hover:shadow-slate-500/5">
                    <PremiumKpiCard
                        label="Net Cash Payable"
                        value={fmt(reportData.liability.netCashPayable)}
                        meta="Adjusted for Credits"
                        tone="neutral"
                        icon={<Landmark size={24} className="text-muted" />}
                    />
                </div>
            </section>

            <div className="grid lg:grid-cols-2 gap-8">
                
                {/* Outward Supplies Breakdown */}
                <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                    <div className="p-5 border-b border-border flex items-center justify-between bg-surface/50">
                        <h3 className="text-sm font-black text-foreground uppercase tracking-tight">Outward Supplies (Pt. II)</h3>
                    </div>
                    <div className="p-4 space-y-4">
                        {[
                            { label: "B2B Supplies (Table 4B)", val: reportData.outwardSupplies.b2b, tone: "indigo" },
                            { label: "B2C Supplies (Table 4A)", val: reportData.outwardSupplies.b2c, tone: "slate" },
                            { label: "Zero Rated / Exports (Table 4C)", val: reportData.outwardSupplies.exports, tone: "slate" }
                        ].map((row, i) => (
                            <div key={i} className="px-8 py-5 flex justify-between items-center rounded-xl bg-surface group hover:bg-background border border-transparent hover:border-slate-100 transition-all">
                                <span className="text-caption font-black text-muted uppercase tracking-widest">{row.label}</span>
                                <span className="font-mono font-black text-foreground text-sm">{fmt(row.val)}</span>
                            </div>
                        ))}
                        <div className="px-8 py-6 rounded-xl bg-teal-50 border border-teal-100 flex justify-between items-center shadow-inner">
                            <span className="text-xs font-black text-teal-900 uppercase tracking-tight">Annual Taxable Revenue</span>
                            <span className="font-mono text-lg font-black text-teal-600">{fmt(reportData.outwardSupplies.totalTurnover)}</span>
                        </div>
                    </div>
                </div>

                {/* ITC Breakdown */}
                <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                    <div className="p-5 border-b border-border flex items-center justify-between bg-surface/50">
                        <h3 className="text-sm font-black text-foreground uppercase tracking-tight">ITC Availed (Pt. III)</h3>
                    </div>
                    <div className="p-4 space-y-4">
                        {[
                            { label: "Central Tax (CGST)", val: reportData.itcClaimed.cgst },
                            { label: "State Tax (SGST)", val: reportData.itcClaimed.sgst },
                            { label: "Integrated Tax (IGST)", val: reportData.itcClaimed.igst }
                        ].map((row, i) => (
                            <div key={i} className="px-8 py-5 flex justify-between items-center rounded-xl bg-surface group hover:bg-background border border-transparent hover:border-slate-100 transition-all">
                                <span className="text-caption font-black text-muted uppercase tracking-widest">{row.label}</span>
                                <span className="font-mono font-black text-foreground text-sm">{fmt(row.val)}</span>
                            </div>
                        ))}
                        <div className="px-8 py-6 rounded-xl bg-success/10 border border-emerald-100 flex justify-between items-center shadow-inner">
                            <span className="text-xs font-black text-emerald-900 uppercase tracking-tight">Total ITC Portfolio</span>
                            <span className="font-mono text-lg font-black text-success">{fmt(reportData.itcClaimed.total)}</span>
                        </div>
                    </div>
                </div>

            </div>

            {/* Compliance Alert */}
            <div className="bg-indigo-50/30 rounded-xl p-5 border border-indigo-100 flex items-start gap-6 max-w-4xl shadow-sm">
                <div className="p-4 bg-background rounded-xl border border-indigo-100 shadow-sm">
                    <Info size={24} className="text-indigo-600" />
                </div>
                <div>
                    <h4 className="text-sm font-black text-indigo-900 uppercase tracking-tight">Statutory Filing Rules</h4>
                    <p className="text-caption font-medium text-indigo-700 mt-2 leading-relaxed italic">
                        Businesses with turnover exceeding ₹2 Crores are constitutionally mandated to file GSTR-9. 
                        If turnover exceeds ₹5 Crores, GSTR-9C (audit reconciliation) is also required. 
                        Verify all taxable values and tax credits against GSTR-1 and GSTR-3B filings.
                    </p>
                </div>
            </div>

        </div>
    );
}
