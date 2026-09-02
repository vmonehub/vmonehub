'use client';
import React, { useState, useCallback } from 'react';
import {
    Send, FileJson, CheckCircle2, ShieldCheck, Download,
    AlertCircle, Loader2, RefreshCw, Building2, Receipt, FileText, ChevronRight, Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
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
        <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6 py-6 pb-12">
            {/* 1. Header */}
            <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                    <div className="flex items-center gap-2">
                        <h1 className="text-[20px] font-semibold leading-6 text-gray-900">GST Statutory Return Filing</h1>
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                            Offline Tool v3.0 Ready
                        </span>
                    </div>
                    <p className="mt-1 text-[13px] text-gray-500">
                        Prepare outward supply tables and generate government-compliant GSTR JSON schemas.
                    </p>
                </div>
            </header>

            {/* 2. Segmented Pill Tabs */}
            <div className="mb-6 flex items-center gap-1 overflow-x-auto rounded-lg border border-gray-200 bg-gray-100 p-1 shadow-sm w-fit">
                {[
                    { id: 'gstr1', label: 'GSTR-1 (Outward Supplies)', icon: FileJson },
                    { id: 'gstr3b', label: 'GSTR-3B (Tax Summary)', icon: Send },
                ].map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id as any)}
                            className={`flex items-center gap-2 whitespace-nowrap rounded-md px-3.5 py-1.5 text-[12px] font-medium transition-all ${
                                isActive
                                    ? 'bg-white text-blue-700 shadow-sm border border-gray-200/80 font-semibold'
                                    : 'text-gray-600 hover:text-gray-900 hover:bg-white/50'
                            }`}
                        >
                            <Icon size={14} className={isActive ? 'text-blue-600' : 'text-gray-400'} />
                            <span>{tab.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* GSTR-1 Workspace */}
            {activeTab === 'gstr1' && (
                <div className="space-y-4">
                    {/* Period Selector Panel */}
                    <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <div className="flex flex-wrap items-center gap-3">
                                <div>
                                    <label className="block text-[11px] font-medium text-gray-500 mb-1">Return Period Month</label>
                                    <select
                                        value={month}
                                        onChange={(e) => { setMonth(Number(e.target.value)); setPreview(null); setError(''); }}
                                        className="h-8 px-2.5 text-[12px] font-medium rounded-md border border-gray-200 bg-white text-gray-800 focus:outline-none focus:border-blue-500"
                                    >
                                        {MONTHS.map((m, i) => (
                                            <option key={m} value={i + 1}>{m}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium text-gray-500 mb-1">Financial Year</label>
                                    <select
                                        value={year}
                                        onChange={(e) => { setYear(Number(e.target.value)); setPreview(null); setError(''); }}
                                        className="h-8 px-2.5 text-[12px] font-medium rounded-md border border-gray-200 bg-white text-gray-800 focus:outline-none focus:border-blue-500"
                                    >
                                        {yearOptions.map((y) => (
                                            <option key={y} value={y}>{y}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <Button
                                variant="fresh"
                                size="sm"
                                onClick={fetchPreview}
                                disabled={loading}
                                className="h-8 rounded-md !bg-blue-600 px-4 text-[12px] font-medium text-white hover:!bg-blue-700 shadow-sm"
                                leftIcon={loading ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
                            >
                                {loading ? 'Loading...' : 'Load Return Preview'}
                            </Button>
                        </div>

                        {error && (
                            <div className="mt-3 p-3 rounded-lg bg-rose-50 border border-rose-100 flex items-center gap-2 text-rose-700 text-[12px]">
                                <AlertCircle size={14} className="shrink-0" />
                                <span>{error}</span>
                            </div>
                        )}
                    </div>

                    {/* Preview Results */}
                    {preview ? (
                        <div className="space-y-4">
                            {/* KPI Metrics */}
                            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                                    <span className="text-[12px] font-medium text-gray-500">Total Invoices</span>
                                    <span className="text-[20px] font-semibold text-gray-900 font-sans tabular-nums">
                                        {preview.totalInvoices}
                                    </span>
                                    <span className="text-[11px] text-gray-400">Period {preview.period}</span>
                                </div>
                                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                                    <span className="text-[12px] font-medium text-gray-500">B2B Registered (Table 4)</span>
                                    <span className="text-[20px] font-semibold text-emerald-600 font-sans tabular-nums">
                                        {preview.b2b.count}
                                    </span>
                                    <span className="text-[11px] text-gray-400">₹{fmt(preview.b2b.taxable)} taxable</span>
                                </div>
                                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                                    <span className="text-[12px] font-medium text-gray-500">B2CL Large (Table 5)</span>
                                    <span className="text-[20px] font-semibold text-blue-700 font-sans tabular-nums">
                                        {preview.b2cl.count}
                                    </span>
                                    <span className="text-[11px] text-gray-400">₹{fmt(preview.b2cl.taxable)} taxable</span>
                                </div>
                                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                                    <span className="text-[12px] font-medium text-gray-500">B2CS Small (Table 7)</span>
                                    <span className="text-[20px] font-semibold text-purple-700 font-sans tabular-nums">
                                        {preview.b2cs.count}
                                    </span>
                                    <span className="text-[11px] text-gray-400">₹{fmt(preview.b2cs.taxable)} taxable</span>
                                </div>
                            </div>

                            {/* Section Table */}
                            <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                                <div className="px-4 py-3 border-b border-gray-200 bg-gray-50/50">
                                    <h3 className="font-semibold text-[13px] text-gray-900">
                                        GSTR-1 Statutory Section Breakdown — {MONTHS[month - 1]} {year}
                                    </h3>
                                </div>
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="bg-gray-50/80 border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                                            <th className="px-3 py-2.5">Statutory Section</th>
                                            <th className="px-3 py-2.5 text-right">Voucher Count</th>
                                            <th className="px-3 py-2.5 text-right">Taxable Amount (₹)</th>
                                            <th className="px-3 py-2.5 text-right">GST Liability (₹)</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 text-[12px] text-gray-700">
                                        <tr className="h-10 hover:bg-gray-50/80">
                                            <td className="px-3 py-2 font-medium text-gray-900">B2B — Registered Invoices (Table 4)</td>
                                            <td className="px-3 py-2 text-right font-mono tabular-nums">{preview.b2b.count}</td>
                                            <td className="px-3 py-2 text-right font-mono tabular-nums">{fmt(preview.b2b.taxable)}</td>
                                            <td className="px-3 py-2 text-right font-mono font-semibold text-emerald-600 tabular-nums">{fmt(preview.b2b.tax)}</td>
                                        </tr>
                                        <tr className="h-10 hover:bg-gray-50/80">
                                            <td className="px-3 py-2 font-medium text-gray-900">B2CL — Interstate Unregistered &gt; ₹2.5L (Table 5)</td>
                                            <td className="px-3 py-2 text-right font-mono tabular-nums">{preview.b2cl.count}</td>
                                            <td className="px-3 py-2 text-right font-mono tabular-nums">{fmt(preview.b2cl.taxable)}</td>
                                            <td className="px-3 py-2 text-right font-mono font-semibold text-emerald-600 tabular-nums">{fmt(preview.b2cl.tax)}</td>
                                        </tr>
                                        <tr className="h-10 hover:bg-gray-50/80">
                                            <td className="px-3 py-2 font-medium text-gray-900">B2CS — Consumer &amp; Retail Invoices (Table 7)</td>
                                            <td className="px-3 py-2 text-right font-mono tabular-nums">{preview.b2cs.count}</td>
                                            <td className="px-3 py-2 text-right font-mono tabular-nums">{fmt(preview.b2cs.taxable)}</td>
                                            <td className="px-3 py-2 text-right font-mono font-semibold text-emerald-600 tabular-nums">{fmt(preview.b2cs.tax)}</td>
                                        </tr>
                                        <tr className="h-10 hover:bg-gray-50/80">
                                            <td className="px-3 py-2 font-medium text-gray-900">CDN — Credit &amp; Debit Notes (Table 9)</td>
                                            <td className="px-3 py-2 text-right font-mono tabular-nums">{preview.creditNotes.count}</td>
                                            <td className="px-3 py-2 text-right font-mono tabular-nums">{fmt(preview.creditNotes.total)}</td>
                                            <td className="px-3 py-2 text-right font-mono text-gray-400">-</td>
                                        </tr>
                                        <tr className="bg-gray-50/90 font-semibold border-t border-gray-200">
                                            <td className="px-3 py-2.5 text-gray-900 uppercase text-[11px]">Total Outward Supplies</td>
                                            <td className="px-3 py-2.5 text-right font-mono tabular-nums text-gray-900">{preview.totalInvoices}</td>
                                            <td className="px-3 py-2.5 text-right font-mono tabular-nums text-gray-900">₹{fmt(preview.totalTaxable)}</td>
                                            <td className="px-3 py-2.5 text-right font-mono text-blue-700 tabular-nums">₹{fmt(preview.totalTax)}</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>

                            {/* Download Action Banner */}
                            <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
                                <div>
                                    <h4 className="font-semibold text-[13px] text-gray-900">Export Offline Return Package</h4>
                                    <p className="text-[11px] text-gray-500 mt-0.5">
                                        Generates standard GSTN-compliant JSON schema for direct upload via the government offline utility.
                                    </p>
                                </div>
                                <Button
                                    variant="fresh"
                                    size="sm"
                                    onClick={downloadJson}
                                    disabled={downloading}
                                    className="h-9 rounded-md !bg-blue-600 px-4 text-[12px] font-medium text-white hover:!bg-blue-700 shadow-sm shrink-0"
                                    leftIcon={downloading ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                                >
                                    {downloading ? 'Generating JSON...' : 'Download GSTR-1 JSON'}
                                </Button>
                            </div>
                        </div>
                    ) : (
                        !loading && (
                            <div className="p-16 rounded-lg border border-dashed border-gray-200 bg-gray-50/50 text-center space-y-2">
                                <FileJson size={32} className="text-gray-300 mx-auto" />
                                <h4 className="font-semibold text-gray-800 text-[13px]">Select Period &amp; Load Preview</h4>
                                <p className="text-[11px] text-gray-400 max-w-xs mx-auto">
                                    Choose the filing month and financial year above, then click &quot;Load Return Preview&quot; to review the schedule.
                                </p>
                            </div>
                        )
                    )}
                </div>
            )}

            {/* GSTR-3B Tab */}
            {activeTab === 'gstr3b' && (
                <div className="rounded-lg border border-gray-200 bg-white p-12 text-center space-y-3 shadow-sm">
                    <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                        <Send size={22} />
                    </div>
                    <h3 className="text-[14px] font-semibold text-gray-900">GSTR-3B Direct Summary Filing</h3>
                    <p className="text-[12px] text-gray-500 max-w-md mx-auto leading-relaxed">
                        Automatic calculation of outward tax liability and net ITC offset is active. Direct GSTN portal filing API sync is scheduled for rollout.
                    </p>
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                        Use GSTR-1 JSON export for monthly statutory compliance
                    </span>
                </div>
            )}
        </div>
    );
}
