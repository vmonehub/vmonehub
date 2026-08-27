'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { CheckCircle2, FileText, Share2, ArrowLeft, Building2, Zap, Download, Loader2 } from 'lucide-react';
import { OriginalInvoiceDocument } from '@/components/invoices/OriginalInvoiceDocument';
import { printElementById } from '@/utils/print';

export default function EInvoiceSuccessPage() {
    const router = useRouter();
    const { id } = useParams();

    const [invoice, setInvoice] = useState<any>(null);
    const [shareData, setShareData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [tokenCopied, setTokenCopied] = useState(false);
    const [copied, setCopied] = useState(false);
    const [printInvoice, setPrintInvoice] = useState<any>(null);
    const [isPrinting, setIsPrinting] = useState(false);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

    useEffect(() => {
        if (!id) return;
        const token = localStorage.getItem('token');
        const headers = { 'Authorization': `Bearer ${token}` };

        const loadData = async () => {
            try {
                // 1. Fetch invoice details
                const res = await fetch(`${API_URL}/reports/invoice-view/${id}`, { headers });
                if (res.ok) {
                    const data = await res.json();
                    setInvoice(data);
                }

                // 2. Fetch share link/token
                const shareRes = await fetch(`${API_URL}/invoices/${id}/share-link`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    }
                });
                if (shareRes.ok) {
                    const sData = await shareRes.json();
                    setShareData(sData);
                }
            } catch (e) {
                console.error('Error loading success page data:', e);
            } finally {
                setLoading(false);
            }
        };

        loadData();
    }, [id]);

    useEffect(() => {
        if (printInvoice) {
            const timer = setTimeout(() => {
                const printed = printElementById('einvoice-success-print-container', {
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

    const handlePrint = () => {
        if (invoice) {
            setPrintInvoice(invoice);
        } else {
            alert('Invoice details are still loading. Please wait.');
        }
    };

    const handleCopyToken = () => {
        if (!shareData?.token) return;
        navigator.clipboard.writeText(shareData.token);
        setTokenCopied(true);
        setTimeout(() => setTokenCopied(false), 2000);
    };

    const handleShare = () => {
        const publicUrl = shareData?.publicUrl || (shareData?.publicPath ? `${window.location.origin}${shareData.publicPath}` : '');
        if (!publicUrl) return;
        navigator.clipboard.writeText(publicUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div className="min-h-screen bg-surface flex flex-col items-center justify-center p-5">
            <div className="w-full max-w-lg bg-background rounded-[48px] p-5 border border-border shadow-2xl text-center space-y-8 animate-fade-in">
                {/* Success Animation Container */}
                <div className="relative mx-auto w-32 h-32">
                    <div className="absolute inset-0 bg-emerald-100 rounded-xl animate-ping opacity-25" />
                    <div className="relative w-32 h-32 bg-emerald-500 text-white rounded-xl flex items-center justify-center shadow-xl shadow-emerald-500/20">
                        <CheckCircle2 size={64} />
                    </div>
                </div>

                <div>
                    <h1 className="text-2xl font-black text-[var(--text-primary)] tracking-tight">Government Authenticated!</h1>
                    <p className="text-[var(--text-muted)] font-bold mt-2 uppercase tracking-widest text-xs">NIC IRP Compliance Success</p>
                </div>

                <div className="bg-surface/50 rounded-3xl p-5 border border-border text-left space-y-4">
                    <div className="flex justify-between items-center text-xs font-black uppercase tracking-wider text-[var(--text-muted)]">
                        <span>Invoice Status</span>
                        <span className="text-success flex items-center gap-1"><Zap size={12} /> Live / IRN Generated</span>
                    </div>
                    <div className="h-px bg-[var(--card-border)]" />
                    
                    {loading ? (
                        <div className="flex items-center justify-center py-4">
                            <Loader2 className="animate-spin text-primary" size={24} />
                        </div>
                    ) : (
                        <>
                            {invoice && (
                                <>
                                    <div className="flex items-center gap-4">
                                        <div className="w-10 h-10 bg-primary/10 text-primary rounded-xl flex items-center justify-center">
                                            <FileText size={20} />
                                        </div>
                                        <div>
                                            <p className="text-caption font-black text-[var(--text-muted)] uppercase tracking-widest">Invoice Number</p>
                                            <p className="font-mono text-sm font-bold text-[var(--text-primary)]">{invoice.number}</p>
                                        </div>
                                    </div>
                                    
                                    {invoice.irn && (
                                        <>
                                            <div className="h-px bg-[var(--card-border)]" />
                                            <div className="space-y-1">
                                                <p className="text-caption font-black text-[var(--text-muted)] uppercase tracking-widest">IRN Hash</p>
                                                <p className="font-mono text-caption break-all bg-surface p-3 rounded-xl border border-border text-[var(--text-muted)] uppercase select-all">{invoice.irn}</p>
                                            </div>
                                        </>
                                    )}

                                    {invoice.ackNo && (
                                        <>
                                            <div className="h-px bg-[var(--card-border)]" />
                                            <div className="grid grid-cols-2 gap-4">
                                                <div>
                                                    <p className="text-caption font-black text-[var(--text-muted)] uppercase tracking-widest">Ack No</p>
                                                    <p className="font-mono text-xs font-bold text-[var(--text-primary)]">{invoice.ackNo}</p>
                                                </div>
                                                {invoice.ackDate && (
                                                    <div>
                                                        <p className="text-caption font-black text-[var(--text-muted)] uppercase tracking-widest">Ack Date</p>
                                                        <p className="font-mono text-xs font-bold text-[var(--text-primary)]">
                                                            {new Date(invoice.ackDate).toLocaleString('en-IN')}
                                                        </p>
                                                    </div>
                                                )}
                                            </div>
                                        </>
                                    )}
                                </>
                            )}

                            {shareData?.token && (
                                <>
                                    <div className="h-px bg-[var(--card-border)]" />
                                    <div className="space-y-1.5">
                                        <p className="text-caption font-black text-[var(--text-muted)] uppercase tracking-widest">E-Invoice Share Token Key</p>
                                        <div className="flex gap-2">
                                            <input 
                                                type="text" 
                                                readOnly 
                                                value={shareData.token} 
                                                className="flex-1 bg-surface border border-border rounded-xl px-3 py-2 text-xs font-mono text-[var(--text-primary)] focus:outline-none select-all"
                                            />
                                            <button 
                                                onClick={handleCopyToken}
                                                className="h-[42px] px-4 bg-primary text-white text-xs font-black uppercase tracking-wider rounded-xl hover:scale-105 active:scale-95 transition-all shadow-md shadow-[var(--primary)]/15 shrink-0"
                                            >
                                                {tokenCopied ? 'Copied' : 'Copy'}
                                            </button>
                                        </div>
                                        {shareData.publicUrl && (
                                            <p className="text-caption text-[var(--text-muted)] mt-1">
                                                Public Link: <a href={shareData.publicUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline break-all font-mono font-bold">{shareData.publicUrl}</a>
                                            </p>
                                        )}
                                    </div>
                                </>
                            )}
                        </>
                    )}
                </div>

                <div className="grid grid-cols-1 gap-4">
                    <button 
                        onClick={() => router.push(`/portal/billing/list?view=${id}`)}
                        className="w-full h-16 bg-primary text-white rounded-xl font-black text-lg shadow-lg shadow-[var(--primary)]/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3"
                    >
                        <FileText size={24} />
                        View Full Invoice
                    </button>
                    
                    <div className="grid grid-cols-2 gap-4">
                         <button 
                            onClick={handlePrint}
                            className="h-14 border-2 border-border text-[var(--text-muted)] rounded-xl font-bold hover:bg-surface transition-all flex items-center justify-center gap-2"
                         >
                             <Download size={18} />
                             Print / Download
                         </button>
                         <button 
                            onClick={handleShare}
                            className="h-14 border-2 border-border text-[var(--text-muted)] rounded-xl font-bold hover:bg-surface transition-all flex items-center justify-center gap-2"
                         >
                             <Share2 size={18} />
                             {copied ? 'Copied Link!' : 'Share'}
                         </button>
                    </div>
                </div>

                <div className="pt-4 flex justify-between items-center px-4">
                    <button 
                        onClick={() => router.push('/portal/gst/e-invoicing/create')}
                        className="text-xs font-black text-[var(--text-muted)] uppercase tracking-widest hover:text-primary transition-colors flex items-center gap-1.5"
                    >
                        <ArrowLeft size={14} /> Create New
                    </button>
                    <button 
                        onClick={() => router.push('/portal/dashboard')}
                        className="text-xs font-black text-[var(--text-muted)] uppercase tracking-widest hover:text-primary transition-colors"
                    >
                        Return to Dashboard
                    </button>
                </div>
            </div>

            {/* Hidden Print Container */}
            {printInvoice && (
                <div id="einvoice-success-print-container" className="hidden print:block text-black bg-background">
                    <OriginalInvoiceDocument invoice={printInvoice} copyLabel="ORIGINAL FOR RECIPIENT" />
                </div>
            )}

            <style jsx>{`
                .animate-fade-in {
                    animation: fadeIn 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
                }
                @keyframes fadeIn {
                    from { opacity: 0; transform: translateY(20px); }
                    to { opacity: 1; transform: translateY(0); }
                }
            `}</style>
        </div>
    );
}
