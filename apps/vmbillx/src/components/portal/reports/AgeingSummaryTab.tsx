'use client';
import React, { useState } from 'react';
import { Download, Search, Hourglass, ArrowRight, AlertCircle, Printer, Users, ShieldAlert, FileText } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function AgeingSummaryTab({ reportData: ageingData, loading }: { reportData: any[], loading: boolean }) {
    const [search, setSearch] = useState('');

    const fetchData = async () => {
        // Parent
    };

    const exportToPdf = () => {
        window.print();
    };

    React.useEffect(() => {
        // Parent
    }, []);

    const fmt = (val: number) => `₹ ${(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    if (!ageingData && !loading) {
        return (
            <div className="px-8 mt-8">
                <div className="p-6 bg-background rounded-xl border border-slate-100 shadow-xl shadow-black/[0.02] text-center">
                    <h3 className="text-sm font-black text-foreground mb-2 uppercase tracking-widest">No Ageing Data Analyzed</h3>
                    <p className="text-caption font-bold text-muted uppercase tracking-widest">Selected ledger accounts have clear payment history.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="px-8 mt-8 space-y-8 animate-fade-in pb-12">
            
            {/* Header / Sub-controls */}
            <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02] flex items-center justify-between">
                <div className="flex items-center gap-6">
                    <div className="p-4 bg-orange-50 rounded-xl">
                        <Hourglass size={24} className="text-orange-600" />
                    </div>
                    <div>
                        <h2 className="text-sm font-black text-foreground uppercase tracking-tight">Receivables Ageing Matrix</h2>
                        <p className="text-caption font-bold text-muted uppercase tracking-widest mt-1">Chronological Risk Analysis of Outstanding Debt</p>
                    </div>
                </div>
                
                <div className="flex items-center gap-4">
                    <div className="relative w-64">
                        <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
                        <input 
                            type="text" 
                            placeholder="FILTER BY ENTITY..." 
                            className="w-full bg-surface border border-border rounded-xl pl-10 pr-4 py-2 text-caption font-black uppercase focus:ring-4 focus:ring-orange-500/5 outline-none transition-all"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                    <Button 
                        onClick={exportToPdf}
                        variant="cosmos"
                        className="gap-2 px-6"
                        leftIcon={<Printer size={14} />}
                    >
                        Print Matrix
                    </Button>
                </div>
            </div>

            {/* Ageing Table */}
            <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                <div className="overflow-x-auto min-h-[400px]">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-border bg-surface/30">
                                <th className="p-5 text-caption font-black uppercase tracking-widest text-muted">Customer Account</th>
                                <th className="p-6 text-caption font-black uppercase tracking-widest text-muted text-right">Current <span className="block opacity-40 font-bold mt-1 tracking-tight">Not Due</span></th>
                                <th className="p-6 text-caption font-black uppercase tracking-widest text-muted text-right">1-30 Days <span className="block text-amber-600 font-bold mt-1 tracking-tight">Watch</span></th>
                                <th className="p-6 text-caption font-black uppercase tracking-widest text-muted text-right">31-60 Days <span className="block text-orange-600 font-bold mt-1 tracking-tight">High Risk</span></th>
                                <th className="p-6 text-caption font-black uppercase tracking-widest text-muted text-right">61-90 Days <span className="block text-rose-600 font-bold mt-1 tracking-tight">Critical</span></th>
                                <th className="p-6 text-caption font-black uppercase tracking-widest text-muted text-right">90+ Days <span className="block text-rose-900 font-bold mt-1 tracking-tight">Bad Debt</span></th>
                                <th className="p-5 text-caption font-black uppercase tracking-widest text-foreground text-right bg-surface/50">Total Balance</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                [1, 2, 3, 4, 5].map(i => (
                                    <tr key={i} className="animate-pulse border-b border-border">
                                        <td colSpan={7} className="p-5"><div className="h-4 bg-surface rounded-xl w-full" /></td>
                                    </tr>
                                ))
                            ) : ageingData.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="p-32 text-center">
                                        <div className="p-6 bg-surface rounded-xl w-24 h-24 flex items-center justify-center mx-auto mb-6 border border-dashed border-border">
                                            <Hourglass className="text-slate-200" size={40} />
                                        </div>
                                        <p className="text-caption font-black text-muted uppercase tracking-[0.3em]">No Outstanding Receivables Detected</p>
                                    </td>
                                </tr>
                            ) : ageingData.filter(d => (d.customerName || '').toLowerCase().includes(search.toLowerCase())).map((row, idx) => (
                                <tr key={idx} className="group border-b border-border last:border-0 hover:bg-surface transition-all">
                                    <td className="p-5">
                                        <div className="flex items-center gap-3">
                                            <div className="p-2.5 bg-surface rounded-xl group-hover:bg-background transition-colors">
                                                <Users size={16} className="text-muted" />
                                            </div>
                                            <div>
                                                <p className="text-xs font-black text-foreground uppercase tracking-tight">{row.customerName}</p>
                                                {row.isHighRisk && (
                                                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-xl bg-rose-50 border border-rose-100 text-caption font-black text-rose-600 uppercase tracking-widest mt-1.5 animate-pulse">
                                                        <ShieldAlert size={10} /> Liquidity Risk
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </td>
                                    <td className="p-6 text-right font-black text-foreground font-mono text-xs">{row.current > 0 ? fmt(row.current) : '—'}</td>
                                    <td className="p-6 text-right font-black text-amber-600 font-mono text-xs bg-amber-500/[0.02]">{row.bucket0_30 > 0 ? fmt(row.bucket0_30) : '—'}</td>
                                    <td className="p-6 text-right font-black text-orange-600 font-mono text-xs bg-orange-500/[0.04]">{row.bucket31_60 > 0 ? fmt(row.bucket31_60) : '—'}</td>
                                    <td className="p-6 text-right font-black text-rose-600 font-mono text-xs bg-rose-500/[0.06]">{row.bucket61_90 > 0 ? fmt(row.bucket61_90) : '—'}</td>
                                    <td className="p-6 text-right font-black text-rose-900 font-mono text-sm bg-rose-900/[0.08]">{row.bucket90Plus > 0 ? fmt(row.bucket90Plus) : '—'}</td>
                                    <td className="p-5 text-right font-black text-indigo-600 font-mono text-base tracking-tighter bg-surface/30 border-l border-border">{fmt(row.total)}</td>
                                </tr>
                            ))}
                        </tbody>
                        {!loading && ageingData.length > 0 && (
                            <tfoot className="bg-slate-900 border-t-4 border-indigo-500">
                                <tr>
                                    <td className="p-5 font-black text-white text-caption uppercase tracking-[0.3em]">Aggregate Portfolio</td>
                                    <td className="p-6 font-mono font-black text-right text-muted text-xs">{fmt(ageingData.reduce((acc, r) => acc + (r.current || 0), 0))}</td>
                                    <td className="p-6 font-mono font-black text-right text-amber-500 text-xs">{fmt(ageingData.reduce((acc, r) => acc + (r.bucket0_30 || 0), 0))}</td>
                                    <td className="p-6 font-mono font-black text-right text-orange-500 text-xs">{fmt(ageingData.reduce((acc, r) => acc + (r.bucket31_60 || 0), 0))}</td>
                                    <td className="p-6 font-mono font-black text-right text-rose-500 text-xs">{fmt(ageingData.reduce((acc, r) => acc + (r.bucket61_90 || 0), 0))}</td>
                                    <td className="p-6 font-mono font-black text-right text-rose-700 text-sm">{fmt(ageingData.reduce((acc, r) => acc + (r.bucket90Plus || 0), 0))}</td>
                                    <td className="p-5 font-mono font-black text-right text-white text-lg tracking-tighter bg-indigo-600 shadow-2xl">{fmt(ageingData.reduce((acc, r) => acc + (r.total || 0), 0))}</td>
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>
            </div>

            {/* Risk Disclaimer */}
            <div className="bg-surface rounded-xl p-5 border border-border flex items-start gap-6 max-w-4xl shadow-inner italic">
                <div className="p-4 bg-background rounded-xl border border-border shadow-sm">
                    <FileText size={24} className="text-muted" />
                </div>
                <div>
                    <h4 className="text-sm font-black text-foreground uppercase tracking-tight text-foreground">Ageing Analysis Disclosure</h4>
                    <p className="text-caption font-medium text-muted mt-2 leading-relaxed text-slate-600">
                        Ageing is calculated based on invoice due dates. Accounts in red buckets (&gt;60 days) require immediate follow-up or provisioning for bad debt. 
                        High risk flags are automatically triggered for entities with consecutive overdue cycles.
                    </p>
                </div>
            </div>
        </div>
    );
}
