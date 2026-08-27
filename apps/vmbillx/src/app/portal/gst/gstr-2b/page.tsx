'use client';
import React, { useState, useEffect } from 'react';
import { CloudDownload, Filter, CheckCircle2, XCircle, AlertTriangle, ArrowRightLeft, FileSpreadsheet, Loader2 } from 'lucide-react';
import { PremiumPanel, PremiumKpiCard } from '@/components/dashboard/premium';

export default function GSTR2BPage() {
    const [month, setMonth] = useState('March 2026');
    const [loading, setLoading] = useState(false);
    const [reconData, setReconData] = useState<any>(null);

    const pullFromPortal = async () => {
        setLoading(true);
        try {
            const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
            const token = localStorage.getItem('token');
            
            // Simulated portal data payload for the demo
            const simulatedPortalData = [
                { id: 'P-101', supplierGstin: '29ABCDE1234F1Z5', invoiceNumber: 'INV/2026/001', taxableValue: 150000, taxValue: 27000 },
                { id: 'P-102', supplierGstin: '27AXXPR4321Q1Z8', invoiceNumber: 'APEX/992', taxableValue: 85000, taxValue: 15300 },
                { id: 'P-103', supplierGstin: '07BZZPA9876M1Z2', invoiceNumber: 'OFF/SUP/12', taxableValue: 12000, taxValue: 2160 },
                { id: 'P-104', supplierGstin: '33CYYOP5678N1Z3', invoiceNumber: 'MP-8821', taxableValue: 50000, taxValue: 9000 },
            ];

            const res = await fetch(`${API_URL}/gst/reconcile-gstr2b`, {
                method: 'POST',
                headers: { 
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ portalInvoices: simulatedPortalData })
            });

            if (res.ok) {
                const data = await res.json();
                setReconData(data);
            }
        } catch (error) {
            console.error("GSTR-2B Recon Failed", error);
        } finally {
            setLoading(false);
        }
    };

    const kpis = reconData?.summary ? {
        totalITC: reconData.summary.totalPortalInvoices * 10000, // Just a placeholder for visual total
        matched: reconData.summary.matchedCount,
        unmatched: reconData.summary.mismatchedCount,
        missingInBiz: reconData.summary.missingCount,
    } : {
        totalITC: 0,
        matched: 0,
        unmatched: 0,
        missingInBiz: 0,
    };

    const flattenedList = reconData ? [
        ...reconData.details.matches.map((m: any) => ({ ...m.portal, status: 'matched', match: m.purchase })),
        ...reconData.details.mismatches.map((m: any) => ({ ...m.portal, status: 'unmatched', match: m.purchase, diff: m.diff })),
        ...reconData.details.missingInPurchases.map((m: any) => ({ ...m, status: 'missingInBiz' }))
    ] : [];

    return (
        <div className="flex flex-col h-full animate-fade-in relative z-10 w-full overflow-hidden pb-12 bg-surface">
            <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-md border-b border-border px-8 py-5 flex items-center justify-between">
                <div>
                    <h1 className="text-lg font-bold text-[var(--text-primary)] tracking-tight">GSTR-2B Reconciliation</h1>
                    <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-caption font-bold text-primary uppercase tracking-wider bg-primary/10 px-2 py-0.5 rounded-xl">Input Tax Credit</span>
                        <div className="h-1 w-1 rounded-full bg-emerald-500 animate-pulse" />
                        <span className="text-caption font-black text-success uppercase tracking-widest">Portal Sync Active</span>
                    </div>
                </div>
                <div className="flex gap-4">
                    <select 
                        value={month} 
                        onChange={(e) => setMonth(e.target.value)}
                        className="bg-background border border-border text-[10px] font-bold uppercase tracking-[0.12em] rounded-xl px-5 py-3 focus:outline-none focus:ring-4 focus:ring-primary/5 focus:border-primary transition-all outline-none"
                    >
                        <option value="March 2026">March 2026 Period</option>
                        <option value="February 2026">February 2026 Period</option>
                        <option value="January 2026">January 2026 Period</option>
                    </select>
                    <button 
                        className="px-8 py-3 bg-primary text-white text-[10px] font-bold uppercase tracking-[0.12em] rounded-xl shadow-xl shadow-[var(--primary)]/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-3 disabled:opacity-50"
                        onClick={pullFromPortal}
                        disabled={loading}
                    >
                        {loading ? <Loader2 className="animate-spin" size={16} /> : <CloudDownload size={16} />}
                        <span>{loading ? 'Reconciling...' : 'Pull from GSTN Portal'}</span>
                    </button>
                </div>
            </header>

            <div className="flex-1 overflow-auto p-4 md:p-5 lg:p-5">
                <div className="max-w-7xl mx-auto space-y-6">
                    
                    {/* KPI Section */}
                    <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                        <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02] transition-all hover:shadow-indigo-500/5">
                            <PremiumKpiCard
                                label="Total Portal Records"
                                value={kpis.totalITC ? String(reconData.summary.totalPortalInvoices) : "0"}
                                meta="As per GSTR-2B Download"
                                tone="gradient"
                                icon={<FileSpreadsheet size={24} className="text-indigo-500" />}
                            />
                        </div>
                        <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02] transition-all hover:shadow-emerald-500/5">
                            <PremiumKpiCard
                                label="Matched (Exact)"
                                value={String(kpis.matched)}
                                meta="100% matched with Books"
                                tone="emerald"
                                icon={<CheckCircle2 size={24} className="text-emerald-500" />}
                            />
                        </div>
                        <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02] transition-all hover:shadow-amber-500/5">
                            <PremiumKpiCard
                                label="Discrepancy"
                                value={String(kpis.unmatched)}
                                meta="Value/Date Mismatch"
                                tone="danger"
                                icon={<AlertTriangle size={24} className="text-amber-500" />}
                            />
                        </div>
                        <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02] transition-all hover:shadow-teal-500/5">
                            <PremiumKpiCard
                                label="Missing in Books"
                                value={String(kpis.missingInBiz)}
                                meta="In 2B but not in books"
                                tone="teal"
                                icon={<XCircle size={24} className="text-teal-500" />}
                            />
                        </div>
                    </section>

                    {/* Reconciliation Table */}
                    <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                        <div className="p-5 border-b border-border flex justify-between items-center bg-surface/50">
                            <div>
                                <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase">Reconciliation Details</h3>
                                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-[var(--text-muted)])] mt-1">Cross-verifying books with GSTN snapshots.</p>
                            </div>
                            <button className="px-5 py-2 bg-background border border-border rounded-xl text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-all flex items-center gap-2">
                                <Filter size={14} /> Filter Status
                            </button>
                        </div>
                        
                        <div className="overflow-x-auto min-h-[300px]">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-border bg-surface/30">
                                        <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Portal Invoice #</th>
                                        <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">GSTIN</th>
                                        <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right">Taxable Value</th>
                                        <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Matched Purchase</th>
                                        <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Status</th>
                                        <th className="p-5 text-right text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {!reconData ? (
                                        <tr>
                                            <td colSpan={6} className="p-32 text-center text-[var(--text-muted)]">
                                                <div className="h-24 w-24 bg-surface rounded-xl flex items-center justify-center mx-auto mb-8 shadow-inner">
                                                    <CloudDownload size={48} className="opacity-10" />
                                                </div>
                                                <h4 className="text-lg font-black text-[var(--text-primary)] tracking-tight">Sync Portal Data to Begin</h4>
                                                <p className="text-caption font-bold uppercase tracking-widest mt-3 opacity-60">Authentication with GSTN is required for reconciliation.</p>
                                            </td>
                                        </tr>
                                    ) : (
                                        flattenedList.map((row, idx) => (
                                            <tr key={idx} className="group border-b border-border last:border-0 hover:bg-surface transition-all">
                                                <td className="p-5 text-sm font-black text-[var(--text-primary)] font-mono">{row.inum || row.invoiceNumber}</td>
                                                <td className="p-5 text-sm font-bold text-[var(--text-muted)] font-mono">{row.ctin || row.supplierGstin}</td>
                                                <td className="p-5 text-sm font-black text-[var(--text-primary)] text-right font-mono">₹{(row.val || row.taxableValue || 0).toLocaleString()}</td>
                                                <td className="p-5 text-sm text-[var(--text-muted)]">
                                                    {row.match ? (
                                                        <div className="flex flex-col">
                                                            <span className="font-black text-[var(--text-primary)] tracking-tight">{row.match.invoiceNo}</span>
                                                            <span className="text-caption font-bold uppercase tracking-widest opacity-50">₹{Number(row.match.subtotal).toLocaleString()}</span>
                                                        </div>
                                                    ) : (
                                                        <span className="text-caption font-bold uppercase tracking-widest opacity-30 italic">No Book Entry</span>
                                                    )}
                                                </td>
                                                <td className="p-5">
                                                    {row.status === 'matched' && (
                                                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-500/10 text-success text-caption font-black tracking-widest uppercase">
                                                            <CheckCircle2 size={12} /> MATCHED
                                                        </span>
                                                    )}
                                                    {row.status === 'unmatched' && (
                                                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-rose-500/10 text-rose-600 text-caption font-black tracking-widest uppercase">
                                                            <AlertTriangle size={12} /> Mismatch
                                                        </span>
                                                    )}
                                                    {row.status === 'missingInBiz' && (
                                                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 text-[var(--text-muted)] text-caption font-black tracking-widest uppercase">
                                                            <ArrowRightLeft size={12} /> Missing In Books
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="p-5 text-right">
                                                    {row.status === 'missingInBiz' ? (
                                                        <button className="px-5 py-2 bg-primary text-white text-[10px] font-bold uppercase tracking-[0.12em] rounded-xl shadow-lg shadow-[var(--primary)]/10 hover:scale-105 transition-all">Create Purchase</button>
                                                    ) : row.status === 'unmatched' ? (
                                                        <button className="px-5 py-2 bg-rose-600 text-white text-[10px] font-bold uppercase tracking-[0.12em] rounded-xl shadow-lg shadow-rose-500/10 hover:scale-105 transition-all">Update Books</button>
                                                    ) : (
                                                        <span className="text-caption font-black text-emerald-500 uppercase tracking-widest flex items-center justify-end gap-2"><CheckCircle2 size={12} /> Verified</span>
                                                    )}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
}
