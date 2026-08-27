'use client';
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { FileCheck, ShieldAlert, Cpu, RefreshCw, Download, CheckCircle2, QrCode, Loader2, AlertTriangle, Building2, Receipt } from 'lucide-react';
import { PremiumPanel, PremiumKpiCard } from '@/components/dashboard/premium';
import { getTokenFromStorage } from '@/lib/auth/token';
import { PortalModal } from '@/components/ui/PortalModal';
import { useShop } from '@/context/ShopContext';
import { OriginalInvoiceDocument } from '@/components/invoices/OriginalInvoiceDocument';
import { printElementById } from '@/utils/print';

export default function EInvoicingPage() {
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<'pending' | 'generated' | 'failed'>('pending');
    const [summary, setSummary] = useState({ pending: 0, generatedMonth: 0, failed: 0 });
    const [invoices, setInvoices] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isActioning, setIsActioning] = useState<string | null>(null);
    const [confirmInvoice, setConfirmInvoice] = useState<any>(null);
    const [fetchError, setFetchError] = useState<string | null>(null);
    const { shopDetails } = useShop();

    const [printInvoice, setPrintInvoice] = useState<any>(null);
    const [isPrinting, setIsPrinting] = useState<string | null>(null);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

    const handlePrintInvoice = async (invoiceId: string) => {
        setIsPrinting(invoiceId);
        try {
            const token = getTokenFromStorage();
            const res = await fetch(`${API_URL}/reports/invoice-view/${invoiceId}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setPrintInvoice(data);
            } else {
                alert('Failed to load invoice details for printing');
            }
        } catch (error) {
            console.error('Error loading invoice details:', error);
            alert('Failed to load invoice details');
        } finally {
            setIsPrinting(null);
        }
    };

    useEffect(() => {
        if (printInvoice) {
            const timer = setTimeout(() => {
                const printed = printElementById('einvoicing-dashboard-print', {
                    title: `E-Invoice_${printInvoice.number || printInvoice.id}`
                });
                if (!printed) {
                    alert('Failed to generate print preview.');
                }
                setPrintInvoice(null);
            }, 100);
            return () => clearTimeout(timer);
        }
    }, [printInvoice]);

    const fetchSummary = async () => {
        try {
            const token = getTokenFromStorage();
            if (!token) { setFetchError('Not authenticated. Please log in again.'); return; }
            const res = await fetch(`${API_URL}/gst/summary`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setSummary(data.eInvoicing);
                setFetchError(null);
            } else {
                const err = await res.json().catch(() => ({}));
                setFetchError(`API Error ${res.status}: ${err.message || 'Failed to load summary'}`);
            }
        } catch (error) {
            console.error('Error fetching GST summary:', error);
            setFetchError('Network error. Is the backend running?');
        }
    };

    const fetchInvoices = async () => {
        setIsLoading(true);
        try {
            const token = getTokenFromStorage();
            if (!token) { setIsLoading(false); setFetchError('Not authenticated. Please log in again.'); return; }
            const res = await fetch(`${API_URL}/gst/invoices?type=E_INVOICE&status=${activeTab}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setInvoices(data);
                setFetchError(null);
            } else {
                const err = await res.json().catch(() => ({}));
                setFetchError(`HTTP ${res.status}: ${err.message || 'Failed to load invoices'}`);
                setInvoices([]);
            }
        } catch (error) {
            console.error('Error fetching compliance invoices:', error);
            setFetchError('Network error. Is the backend running?');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchSummary();
    }, []);

    useEffect(() => {
        fetchInvoices();
    }, [activeTab]);

    const handleGenerateIrn = async () => {
        if (!confirmInvoice) return;
        setIsActioning(confirmInvoice.id);
        try {
            const token = getTokenFromStorage();
            if (!token) throw new Error("Authentication required");

            // 1. Trigger Backend Compliance Proxy (Centralized Logic)
            const complianceRes = await fetch(`${API_URL}/gst/invoices/${confirmInvoice.id}/generate-irn`, {
                method: 'POST',
                headers: { 
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (!complianceRes.ok) {
                const errData = await complianceRes.json().catch(() => ({}));
                throw new Error(errData.message || "NIC Compliance Push Failed via Backend");
            }

            const result = await complianceRes.json();
            
            // Success
            setConfirmInvoice(null);
            fetchSummary();
            fetchInvoices();
            alert("IRN Generated & Synced Successfully!");
            
        } catch (error: any) {
            console.error('Error generating IRN:', error);
            alert(`Compliance Error: ${error.message || 'Verification Failed'}`);
        } finally {
            setIsActioning(null);
        }
    };

    return (
        <div className="flex flex-col h-full animate-fade-in relative z-10 w-full overflow-hidden pb-12 bg-surface">
            <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-md border-b border-border px-8 py-5 flex items-center justify-between">
                <div>
                    <h1 className="text-lg font-bold text-[var(--text-primary)] tracking-tight">E-Invoicing Dashboard</h1>
                    <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-caption font-bold text-primary uppercase tracking-wider bg-primary/10 px-2 py-0.5 rounded-xl">NIC Portal</span>
                        <div className="h-1 w-1 rounded-full bg-emerald-500 animate-pulse" />
                        <span className="text-caption font-black text-success uppercase tracking-widest">Live Connection</span>
                    </div>
                </div>
            </header>

            <div className="flex-1 overflow-auto p-4 md:p-5 lg:p-5">
                <div className="max-w-7xl mx-auto space-y-6">
                    
                    {/* Metrics Section */}
                    <section className="grid gap-5 sm:grid-cols-3">
                        <div className="group bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02] transition-all hover:shadow-indigo-500/5 hover:-translate-y-1">
                            <PremiumKpiCard
                                label="Action Required"
                                value={summary.pending.toString()}
                                meta="Pending B2B invoices awaiting IRN"
                                tone="gradient"
                                icon={<FileCheck size={24} className="text-indigo-500" />}
                            />
                        </div>
                        <div className="group bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02] transition-all hover:shadow-emerald-500/5 hover:-translate-y-1">
                            <PremiumKpiCard
                                label="Generated IRNs"
                                value={summary.generatedMonth.toString()}
                                meta="Successfully synced this month"
                                tone="emerald"
                                icon={<CheckCircle2 size={24} className="text-emerald-500" />}
                            />
                        </div>
                        <div className="group bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02] transition-all hover:shadow-rose-500/5 hover:-translate-y-1">
                            <PremiumKpiCard
                                label="Failed validations"
                                value={summary.failed.toString()}
                                meta="Requires format check"
                                tone="danger"
                                icon={<ShieldAlert size={24} className="text-rose-500" />}
                            />
                        </div>
                    </section>

                    {/* Operational Panel */}
                    <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                        <div className="border-b border-border flex gap-5 px-10 bg-surface/50">
                            <button 
                                onClick={() => setActiveTab('pending')}
                                className={`px-2 py-6 text-caption uppercase font-black tracking-[0.2em] transition-all border-b-2 ${activeTab === 'pending' ? 'border-primary text-primary' : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}
                            >
                                <span className="flex items-center gap-2">
                                    <RefreshCw size={14} className={activeTab === 'pending' ? 'animate-spin-slow' : ''} />
                                    Pending ({summary.pending})
                                </span>
                            </button>
                            <button 
                                onClick={() => setActiveTab('generated')}
                                className={`px-2 py-6 text-caption uppercase font-black tracking-[0.2em] transition-all border-b-2 ${activeTab === 'generated' ? 'border-emerald-500 text-success' : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}
                            >
                                <span className="flex items-center gap-2">
                                    <CheckCircle2 size={14} />
                                    Generated ({summary.generatedMonth})
                                </span>
                            </button>
                            <button 
                                onClick={() => setActiveTab('failed')}
                                className={`px-2 py-6 text-caption uppercase font-black tracking-[0.2em] transition-all border-b-2 ${activeTab === 'failed' ? 'border-red-500 text-danger' : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}
                            >
                                <span className="flex items-center gap-2">
                                    <ShieldAlert size={14} />
                                    Failed ({summary.failed})
                                </span>
                            </button>
                        </div>

                        <div className="p-0 overflow-x-auto relative min-h-[300px]">
                            {isLoading && (
                                <div className="absolute inset-0 bg-background/50 backdrop-blur-sm flex items-center justify-center z-20">
                                    <Loader2 className="animate-spin text-[var(--brand-primary)]" size={32} />
                                </div>
                            )}

                            {fetchError && !isLoading && (
                                <div className="p-5 text-center">
                                    <div className="inline-flex items-center gap-2 px-4 py-3 bg-red-500/10 border border-red-500/30 rounded-xl text-danger text-sm font-medium">
                                        <AlertTriangle size={16} />
                                        {fetchError}
                                    </div>
                                </div>
                            )}

                            {activeTab === 'pending' && (
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b border-border bg-surface/30">
                                            <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Invoice No.</th>
                                            <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Customer</th>
                                            <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">GSTIN</th>
                                            <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right">Value</th>
                                            <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {invoices.length === 0 && !isLoading ? (
                                            <tr><td colSpan={5} className="p-20 text-center text-[var(--text-muted)] font-bold text-sm tracking-tight italic">No pending B2B invoices found.</td></tr>
                                        ) : invoices.map((inv) => (
                                            <tr key={inv.id} className="group border-b border-border last:border-0 hover:bg-surface transition-all">
                                                <td className="p-5 text-sm font-black text-[var(--text-primary)] font-mono">{inv.number}</td>
                                                <td className="p-5 text-sm font-bold text-[var(--text-muted)]">{inv.customer?.name}</td>
                                                <td className="p-5 text-sm text-[var(--text-muted)] font-mono">{inv.customer?.gstin}</td>
                                                <td className="p-5 text-sm font-black text-primary text-right font-mono">₹{Number(inv.grandTotal).toLocaleString('en-IN')}</td>
                                                <td className="p-5 text-right">
                                                    <button 
                                                        onClick={() => router.push(`/portal/gst/e-invoicing/prepare/${inv.id}`)}
                                                        className="px-5 py-2 bg-primary text-white text-[10px] font-bold uppercase tracking-[0.12em] rounded-xl hover:scale-105 active:scale-95 transition-all shadow-lg shadow-[var(--primary)]/20"
                                                    >
                                                        <span className="flex items-center gap-2">
                                                            <QrCode size={12} /> Prepare & Generate
                                                        </span>
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}

                            {activeTab === 'generated' && (
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b border-border bg-surface/30">
                                            <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Invoice No.</th>
                                            <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Customer</th>
                                            <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">IRN Hash</th>
                                            <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {invoices.length === 0 && !isLoading ? (
                                            <tr><td colSpan={4} className="p-20 text-center text-[var(--text-muted)] font-bold text-sm tracking-tight italic">No invoices with generated IRNs found.</td></tr>
                                        ) : invoices.map((inv) => (
                                            <tr key={inv.id} className="group border-b border-border last:border-0 hover:bg-surface transition-all">
                                                <td className="p-5 text-sm font-black text-[var(--text-primary)] font-mono">{inv.number}</td>
                                                <td className="p-5 text-sm font-bold text-[var(--text-muted)]">{inv.customer?.name}</td>
                                                <td className="p-5 text-caption text-[var(--text-muted)] font-mono tracking-tighter truncate max-w-[300px] uppercase">{inv.irn}</td>
                                                <td className="p-5 text-right">
                                                    <div className="flex justify-end gap-2">
                                                         <button 
                                                             onClick={() => router.push(`/portal/billing/list?view=${inv.id}`)}
                                                             className="h-[42px] px-4 border border-border text-[var(--text-muted)] hover:text-[var(--text-primary)] text-[10px] font-bold uppercase tracking-[0.12em] rounded-xl hover:bg-surface transition-all font-mono font-bold"
                                                         >
                                                             View
                                                         </button>
                                                         <button 
                                                             onClick={() => handlePrintInvoice(inv.id)}
                                                             disabled={isPrinting === inv.id}
                                                             className="px-5 py-2 bg-emerald-600 text-white text-[10px] font-bold uppercase tracking-[0.12em] rounded-xl hover:scale-105 transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-50 flex items-center gap-2"
                                                         >
                                                             {isPrinting === inv.id ? (
                                                                 <Loader2 size={12} className="animate-spin" />
                                                             ) : (
                                                                 <Download size={12} />
                                                             )}
                                                             {isPrinting === inv.id ? 'Loading...' : 'Download E-Invoice'}
                                                         </button>
                                                     </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}

                            {activeTab === 'failed' && (
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b border-border bg-surface/30">
                                            <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Invoice No.</th>
                                            <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Reason</th>
                                            <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {invoices.length === 0 && !isLoading ? (
                                            <tr><td colSpan={3} className="p-20 text-center text-[var(--text-muted)] font-bold text-sm tracking-tight italic">No failed compliance records found.</td></tr>
                                        ) : invoices.map((inv) => (
                                            <tr key={inv.id} className="group border-b border-border last:border-0 bg-rose-50/30 hover:bg-rose-50/50 transition-all">
                                                <td className="p-5 text-sm font-black text-[var(--text-primary)] font-mono">{inv.number}</td>
                                                <td className="p-5 text-sm text-rose-600 font-bold tracking-tight">Compliance Error Block</td>
                                                <td className="p-5 text-right">
                                                    <button className="px-5 py-2 bg-rose-600 text-white text-[10px] font-bold uppercase tracking-[0.12em] rounded-xl hover:scale-105 transition-all shadow-lg shadow-rose-500/20 font-mono">
                                                        <span className="flex items-center gap-2">
                                                            <RefreshCw size={12} /> Fix & Retry
                                                        </span>
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <PortalModal
                isOpen={!!confirmInvoice}
                onClose={() => setConfirmInvoice(null)}
                title="Authenticate Government E-Invoice"
            >
                {confirmInvoice && (
                    <div className="p-5 space-y-4 w-full sm:w-[460px] bg-background">
                        {/* Status Indicator */}
                        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-teal-500/10 border border-teal-500/20 w-fit">
                            <Cpu size={12} className="text-teal-500 animate-pulse" />
                            <span className="text-caption font-bold text-teal-600 uppercase tracking-widest">Direct NIC Link Active</span>
                        </div>

                        <div className="p-4 bg-teal-500/5 border border-teal-500/20 rounded-xl flex items-start gap-3 shadow-sm">
                            <div className="p-2 bg-teal-500/20 text-teal-600 rounded-lg">
                                <AlertTriangle size={20} />
                            </div>
                            <div>
                                <h4 className="text-xs font-bold text-teal-700 tracking-tight">Legal Push to NIC Portal</h4>
                                <p className="text-caption text-teal-600/80 mt-0.5 font-medium leading-relaxed">
                                    You are pushing official document data to the NIC Portal via **GSTZen**. This action is irreversible once IRN is active.
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="p-4 bg-surface-alt/40 rounded-xl border border-[var(--border-color)] group hover:border-teal-500/30 transition-all cursor-default">
                                <div className="flex items-center gap-2 text-caption font-bold text-[var(--text-muted)] uppercase tracking-wider mb-2">
                                    <Building2 size={11} className="text-teal-500" /> Buyer Identity
                                </div>
                                <div className="text-sm font-mono font-bold text-[var(--text-primary)] tracking-wide">
                                    {confirmInvoice.customer?.gstin || "UNREGISTERED"}
                                </div>
                                <div className="text-caption font-bold text-[var(--text-muted)] mt-1 truncate opacity-70">
                                    {confirmInvoice.customer?.name}
                                </div>
                            </div>
                            <div className="p-4 bg-surface-alt/40 rounded-xl border border-[var(--border-color)] group hover:border-emerald-500/30 transition-all cursor-default">
                                <div className="flex items-center gap-2 text-caption font-bold text-[var(--text-muted)] uppercase tracking-wider mb-2">
                                    <Receipt size={11} className="text-emerald-500" /> Parcel Value
                                </div>
                                <div className="text-xl font-mono font-black text-success">
                                    ₹{Number(confirmInvoice.grandTotal).toLocaleString()}
                                </div>
                                <div className="text-caption font-bold text-[var(--text-muted)] mt-0.5 opacity-70">
                                    Inv #{confirmInvoice.number}
                                </div>
                            </div>
                        </div>

                        <div className="flex gap-2 pt-2 border-t border-[var(--border-color)]">
                            <button
                                onClick={() => setConfirmInvoice(null)}
                                className="flex-1 py-2.5 rounded-lg font-bold text-xs border border-[var(--border-color)] bg-background hover:bg-surface text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-all"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleGenerateIrn}
                                disabled={!!isActioning}
                                className="flex-[2] py-2.5 rounded-lg font-black text-xs bg-primary hover:bg-primary-hover text-white transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-[var(--primary)]/20"
                            >
                                {isActioning === confirmInvoice.id ? (
                                    <><Loader2 size={14} className="animate-spin" /> Authenticating...</>
                                ) : (
                                    <><QrCode size={14} /> Confirm & Push to NIC</>
                                )}
                            </button>
                        </div>
                    </div>
                )}
            </PortalModal>

            {printInvoice && (
                <div id="einvoicing-dashboard-print" className="hidden print:block text-black bg-background">
                    <OriginalInvoiceDocument invoice={printInvoice} copyLabel="ORIGINAL FOR RECIPIENT" />
                </div>
            )}
        </div>
    );
}
