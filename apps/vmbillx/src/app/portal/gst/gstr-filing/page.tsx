'use client';
import React, { useState, useCallback } from 'react';
import {
    Send, FileJson, CheckCircle2, ShieldCheck, Download,
    AlertCircle, Loader2, RefreshCw, Building2, Receipt, FileText, ChevronRight,
} from 'lucide-react';
import { getTokenFromStorage } from '@/lib/auth/token';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
];

type Gstr1Preview = {
    period: string;
    totalInvoices: number;
    b2b: { count: number; taxable: number; tax: number };
    b2cl: { count: number; taxable: number; tax: number };
    b2cs: { count: number; taxable: number; tax: number };
    creditNotes: { count: number; total: number };
    totalTaxable: number;
    totalTax: number;
};

function fmt(n: number) {
    return new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
}

export default function GSTRFilingPage() {
    const now = new Date();
    const [activeTab, setActiveTab] = useState<'gstr1' | 'gstr3b'>('gstr1');
    const [month, setMonth] = useState(now.getMonth() + 1);
    const [year, setYear] = useState(now.getFullYear());
    const [loading, setLoading] = useState(false);
    const [downloading, setDownloading] = useState(false);
    const [preview, setPreview] = useState<Gstr1Preview | null>(null);
    const [error, setError] = useState('');

    const fetchPreview = useCallback(async () => {
        setLoading(true);
        setError('');
        setPreview(null);
        try {
            const token = getTokenFromStorage();
            const res = await fetch(`${API_URL}/gst/gstr1/preview?month=${month}&year=${year}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) throw new Error(await res.text());
            const data = await res.json();
            setPreview(data);
        } catch (err: any) {
            setError(err.message || 'Failed to load GSTR-1 preview.');
        } finally {
            setLoading(false);
        }
    }, [month, year]);

    const downloadJson = useCallback(async () => {
        setDownloading(true);
        try {
            const token = getTokenFromStorage();
            const res = await fetch(`${API_URL}/gst/gstr1/download?month=${month}&year=${year}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) throw new Error(await res.text());
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `GSTR1_${String(month).padStart(2, '0')}_${year}.json`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
        } catch (err: any) {
            setError(err.message || 'Failed to download GSTR-1 JSON.');
        } finally {
            setDownloading(false);
        }
    }, [month, year]);

    const yearOptions = Array.from({ length: 8 }, (_, i) => now.getFullYear() - i);

    return (
        <div className="flex flex-col h-full animate-fade-in relative z-10 w-full overflow-hidden pb-12">
            {/* Header */}
            <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-md border-b border-border px-6 md:px-8 py-5 flex items-center justify-between gap-4">
                <div>
                    <h1 className="text-xl font-black text-foreground tracking-tight">GST Return Filing</h1>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        <span className="text-caption font-bold text-primary uppercase tracking-wider bg-primary/10 px-2 py-0.5 rounded-full">Offline Tool Ready</span>
                        <div className="h-1 w-1 rounded-full bg-emerald-500 animate-pulse" />
                        <span className="text-caption font-black text-success uppercase tracking-widest">JSON Export Available</span>
                    </div>
                </div>
                <span className="flex items-center gap-2 h-[42px] px-5 rounded-xl bg-[var(--primary)] text-white text-xs font-bold uppercase tracking-wider shrink-0 shadow-sm hover:opacity-90 transition-all">
                    <ShieldCheck size={14} /> Secure Filing
                </span>
            </header>

            <div className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
                <div className="max-w-5xl mx-auto space-y-6">

                    {/* Tab Nav */}
                    <div className="flex bg-[var(--bg-secondary)] border border-[var(--card-border)] rounded-lg p-1 w-fit gap-1">
                        {(['gstr1', 'gstr3b'] as const).map((tab) => (
                            <button key={tab} onClick={() => setActiveTab(tab)}
                                className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-md transition-all ${activeTab === tab ? 'bg-white text-[var(--primary)] shadow-sm' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}>
                                {tab === 'gstr1' ? 'GSTR-1 Outward' : 'GSTR-3B Summary'}
                            </button>
                        ))}
                    </div>

                    {/* GSTR-1 Tab */}
                    {activeTab === 'gstr1' && (
                        <div className="space-y-6">

                            {/* Period Selector */}
                            <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--card-border)] shadow-sm p-6">
                                <div className="flex items-center gap-3 mb-6">
                                    <div className="w-8 h-8 rounded-lg bg-[var(--primary)]/10 flex items-center justify-center text-[var(--primary)]">
                                        <FileJson size={20} />
                                    </div>
                                    <div>
                                        <h2 className="text-sm font-bold text-[var(--text-primary)] uppercase">Generate GSTR-1 JSON</h2>
                                        <p className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-[0.12em] mt-0.5">Select period then preview before downloading</p>
                                    </div>
                                </div>
                                <div className="flex flex-wrap gap-4 items-end">
                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] block mb-1">Month</label>
                                        <select
                                            value={month}
                                            onChange={(e) => { setMonth(Number(e.target.value)); setPreview(null); setError(''); }}
                                            className="v-select min-w-[160px]"
                                        >
                                            {MONTHS.map((m, i) => (
                                                <option key={m} value={i + 1}>{m}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] block mb-1">Year</label>
                                        <select
                                            value={year}
                                            onChange={(e) => { setYear(Number(e.target.value)); setPreview(null); setError(''); }}
                                            className="v-select min-w-[120px]"
                                        >
                                            {yearOptions.map((y) => (
                                                <option key={y} value={y}>{y}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <button
                                        onClick={fetchPreview}
                                        disabled={loading}
                                        className="flex items-center justify-center gap-2 h-[42px] px-6 rounded-xl bg-[var(--primary)] text-white text-xs font-bold shadow-sm hover:opacity-90 disabled:opacity-60 transition-all"
                                    >
                                        {loading ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                                        {loading ? 'Loading...' : 'Load Preview'}
                                    </button>
                                </div>

                                {error && (
                                    <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-100 flex items-center gap-2 text-rose-600 text-xs font-bold">
                                        <AlertCircle size={14} /> {error}
                                    </div>
                                )}
                            </div>

                            {/* Preview Panel */}
                            {preview && (
                                <>
                                    {/* KPI Summary */}
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                        {[
                                            { label: 'Total Invoices', value: preview.totalInvoices.toString(), sub: preview.period, icon: <Receipt size={18} />, color: 'text-primary' },
                                            { label: 'B2B (Registered)', value: preview.b2b.count.toString(), sub: `₹${fmt(preview.b2b.taxable)} taxable`, icon: <Building2 size={18} />, color: 'text-success' },
                                            { label: 'B2CL (Large)', value: preview.b2cl.count.toString(), sub: `₹${fmt(preview.b2cl.taxable)} taxable`, icon: <FileText size={18} />, color: 'text-warning' },
                                            { label: 'B2CS (Small)', value: preview.b2cs.count.toString(), sub: `₹${fmt(preview.b2cs.taxable)} taxable`, icon: <CheckCircle2 size={18} />, color: 'text-info' },
                                        ].map((kpi) => (
                                            <div key={kpi.label} className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl p-5 shadow-sm">
                                                <div className={`${kpi.color} mb-3`}>{kpi.icon}</div>
                                                <div className="text-2xl font-black text-foreground tracking-tight">{kpi.value}</div>
                                                <div className="text-caption font-black text-muted uppercase tracking-widest mt-1">{kpi.label}</div>
                                                <div className="text-caption font-bold text-muted mt-0.5">{kpi.sub}</div>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Tax Summary Table */}
                                    <div className="bg-card-bg rounded-[32px] border border-card-border shadow-xl shadow-black/[0.02] overflow-hidden">
                                        <div className="px-8 py-6 border-b border-card-border flex items-center justify-between">
                                            <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase">GSTR-1 Tax Summary — {MONTHS[month - 1]} {year}</h3>
                                            <ChevronRight size={16} className="text-muted" />
                                        </div>
                                        <table className="w-full text-left border-collapse">
                                            <thead>
                                                <tr className="bg-bg-secondary border-b border-card-border">
                                                    <th className="px-8 py-4 text-caption font-black text-muted uppercase tracking-widest">Section</th>
                                                    <th className="px-8 py-4 text-caption font-black text-muted uppercase tracking-widest text-right">Count</th>
                                                    <th className="px-8 py-4 text-caption font-black text-muted uppercase tracking-widest text-right">Taxable (₹)</th>
                                                    <th className="px-8 py-4 text-caption font-black text-muted uppercase tracking-widest text-right">Tax (₹)</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {[
                                                    { section: 'B2B — Registered Buyers (Table 4)', ...preview.b2b },
                                                    { section: 'B2CL — Large Unregistered >₹2.5L (Table 5)', ...preview.b2cl },
                                                    { section: 'B2CS — All Other B2C (Table 7)', ...preview.b2cs },
                                                ].map((row) => (
                                                    <tr key={row.section} className="border-b border-card-border hover:bg-bg-secondary/50 transition-all">
                                                        <td className="px-8 py-4 text-sm font-bold text-foreground">{row.section}</td>
                                                        <td className="px-8 py-4 text-sm font-mono text-right text-foreground">{row.count}</td>
                                                        <td className="px-8 py-4 text-sm font-mono text-right text-foreground">{fmt(row.taxable)}</td>
                                                        <td className="px-8 py-4 text-sm font-mono text-right text-primary font-black">{fmt(row.tax)}</td>
                                                    </tr>
                                                ))}
                                                <tr key="cdn" className="border-b border-card-border hover:bg-bg-secondary/50 transition-all">
                                                    <td className="px-8 py-4 text-sm font-bold text-foreground">CDN — Credit Notes</td>
                                                    <td className="px-8 py-4 text-sm font-mono text-right text-foreground">{preview.creditNotes.count}</td>
                                                    <td className="px-8 py-4 text-sm font-mono text-right text-foreground">{fmt(preview.creditNotes.total)}</td>
                                                    <td className="px-8 py-4 text-sm font-mono text-right text-danger">-</td>
                                                </tr>
                                                <tr className="bg-primary/5">
                                                    <td className="px-8 py-5 text-sm font-black text-foreground uppercase tracking-wide">Total Outward Supplies</td>
                                                    <td className="px-8 py-5 text-sm font-mono text-right font-black text-foreground">{preview.totalInvoices}</td>
                                                    <td className="px-8 py-5 text-sm font-mono text-right font-black text-foreground">{fmt(preview.totalTaxable)}</td>
                                                    <td className="px-8 py-5 text-sm font-mono text-right font-black text-primary text-base">{fmt(preview.totalTax)}</td>
                                                </tr>
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Download Action */}
                                    <div className="bg-card-bg rounded-[32px] border border-card-border shadow-xl shadow-black/[0.02] p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
                                        <div>
                                            <h3 className="text-sm font-black text-foreground uppercase tracking-tight mb-1">Download Offline JSON</h3>
                                            <p className="text-caption font-bold text-muted uppercase tracking-widest">
                                                Compatible with <span className="text-primary">GST Offline Tool v3.0</span> — Upload directly to the Government portal.
                                            </p>
                                            <div className="flex items-center gap-4 mt-3">
                                                {[
                                                    { label: 'B2B', ok: preview.b2b.count > 0 },
                                                    { label: 'B2CL', ok: preview.b2cl.count > 0 },
                                                    { label: 'B2CS', ok: true },
                                                    { label: 'HSN', ok: preview.totalInvoices > 0 },
                                                    { label: 'DOC', ok: preview.totalInvoices > 0 },
                                                ].map((s) => (
                                                    <span key={s.label} className={`flex items-center gap-1 text-caption font-black uppercase ${s.ok ? 'text-success' : 'text-muted'}`}>
                                                        <CheckCircle2 size={10} /> {s.label}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                        <button
                                            onClick={downloadJson}
                                            disabled={downloading}
                                            className="flex items-center gap-3 px-8 py-4 bg-primary text-white text-caption font-black uppercase tracking-widest rounded-2xl shadow-xl shadow-[var(--primary)]/20 hover:opacity-90 disabled:opacity-60 transition-all whitespace-nowrap"
                                        >
                                            {downloading ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
                                            {downloading ? 'Generating...' : 'Download GSTR-1 JSON'}
                                        </button>
                                    </div>
                                </>
                            )}

                            {/* Empty State */}
                            {!preview && !loading && !error && (
                                <div className="bg-card-bg rounded-[32px] border border-card-border shadow-xl shadow-black/[0.02] p-16 flex flex-col items-center justify-center text-center gap-4">
                                    <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center text-primary mb-2">
                                        <FileJson size={36} />
                                    </div>
                                    <h3 className="text-lg font-black text-foreground tracking-tight">Select Period and Load Preview</h3>
                                    <p className="text-caption font-bold text-muted uppercase tracking-widest max-w-xs">
                                        Choose the filing month and year above, then click Load Preview to see your GSTR-1 summary before downloading.
                                    </p>
                                </div>
                            )}
                        </div>
                    )}

                    {/* GSTR-3B Tab (informational) */}
                    {activeTab === 'gstr3b' && (
                        <div className="bg-card-bg rounded-[32px] border border-card-border shadow-xl shadow-black/[0.02] p-12 flex flex-col items-center text-center gap-4">
                            <div className="w-16 h-16 rounded-full bg-warning/10 flex items-center justify-center text-warning mb-2">
                                <Send size={28} />
                            </div>
                            <h3 className="text-lg font-black text-foreground tracking-tight">GSTR-3B Direct Filing</h3>
                            <p className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-[0.12em] max-w-sm">
                                GSTR-3B auto-computation and direct portal push is coming soon. Currently use GSTR-1 JSON export to file offline.
                            </p>
                            <span className="px-4 py-2 rounded-full bg-warning/10 text-warning text-caption font-black uppercase tracking-widest border border-warning/20">
                                Coming Soon
                            </span>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
