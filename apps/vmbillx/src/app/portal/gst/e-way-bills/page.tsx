'use client';
import React, { useState, useEffect } from 'react';
import { Truck, MapPin, Search, ChevronRight, CheckCircle2, Download, AlertTriangle, PlayCircle, Loader2 } from 'lucide-react';
import { PremiumPanel, PremiumKpiCard } from '@/components/dashboard/premium';
import { getTokenFromStorage } from '@/lib/auth/token';

export default function EWayBillsPage() {
    const [selectedInvoice, setSelectedInvoice] = useState<any>(null);
    const [summary, setSummary] = useState({ pending: 0, active: 0 });
    const [pendingInvoices, setPendingInvoices] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isActioning, setIsActioning] = useState(false);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

    const fetchSummary = async () => {
        try {
            const token = getTokenFromStorage();
            const res = await fetch(`${API_URL}/gst/summary`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setSummary(data.eWayBill);
            }
        } catch (error) {
            console.error('Error fetching EWB summary:', error);
        }
    };

    const fetchPending = async () => {
        setIsLoading(true);
        try {
            const token = getTokenFromStorage();
            const res = await fetch(`${API_URL}/gst/invoices?type=E_WAY_BILL&status=pending`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setPendingInvoices(data);
            }
        } catch (error) {
            console.error('Error fetching pending EWBs:', error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchSummary();
        fetchPending();
    }, []);

    const handleGenerateEwb = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedInvoice) return;
        
        setIsActioning(true);
        try {
            const token = getTokenFromStorage();
            const res = await fetch(`${API_URL}/gst/invoices/${selectedInvoice.id}/generate-ewaybill`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                setSelectedInvoice(null);
                fetchSummary();
                fetchPending();
            }
        } catch (error) {
            console.error('Error generating EWB:', error);
        } finally {
            setIsActioning(false);
        }
    };

    return (
        <div className="flex flex-col h-full animate-fade-in relative z-10 w-full overflow-hidden pb-12 bg-surface">
            <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-md border-b border-border px-8 py-5 flex items-center justify-between">
                <div>
                    <h1 className="text-lg font-bold text-[var(--text-primary)] tracking-tight">E-Way Bills Management</h1>
                    <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-caption font-bold text-primary uppercase tracking-wider bg-primary/10 px-2 py-0.5 rounded-xl">Compliance</span>
                        <div className="h-1 w-1 rounded-full bg-emerald-500 animate-pulse" />
                        <span className="text-caption font-black text-success uppercase tracking-widest">Active Transit Monitor</span>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <div className="relative group">
                        <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)] group-focus-within:text-primary transition-colors" />
                        <input 
                            type="text" 
                            placeholder="Find Invoice or EWB..." 
                            className="bg-background border border-border text-xs font-bold rounded-xl pl-10 pr-4 py-2.5 focus:outline-none focus:ring-4 focus:ring-primary/5 focus:border-primary transition-all w-[240px]"
                        />
                    </div>
                </div>
            </header>

            <div className="flex-1 overflow-auto p-4 md:p-5 lg:p-5 flex flex-col lg:flex-row gap-5">
                
                {/* Left Panel: High Value Invoices (Part-A) */}
                <div className="w-full lg:w-1/2 xl:w-5/12 flex flex-col gap-5">
                    <div className="grid grid-cols-2 gap-5">
                        <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                            <PremiumKpiCard
                                label="Action Required"
                                value={summary.pending.toString()}
                                meta="Invoices > ₹50,000"
                                tone="gradient"
                                icon={<AlertTriangle size={24} className="text-indigo-500" />}
                            />
                        </div>
                        <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                            <PremiumKpiCard
                                label="Active Transit"
                                value={summary.active.toString()}
                                meta="Generated E-Way Bills"
                                tone="teal"
                                icon={<Truck size={24} className="text-emerald-500" />}
                            />
                        </div>
                    </div>
                    <div className="bg-background rounded-xl border border-border flex-1 flex flex-col overflow-hidden shadow-xl shadow-black/[0.02] relative min-h-[400px]">
                        {isLoading && (
                            <div className="absolute inset-0 bg-background/50 backdrop-blur-sm flex items-center justify-center z-20">
                                <Loader2 className="animate-spin text-primary" size={32} />
                            </div>
                        )}
                        <div className="p-5 border-b border-border bg-surface/50">
                            <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase">Pending Generation</h3>
                            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-[var(--text-muted)])] mt-1">Select an invoice to attach Part-B details.</p>
                        </div>
                        <div className="overflow-y-auto flex-1 p-4 space-y-3">
                            {pendingInvoices.length === 0 && !isLoading ? (
                                <div className="p-20 text-center text-[var(--text-muted)] font-bold text-sm italic tracking-tight opacity-50">No high-value invoices pending E-Way bill.</div>
                            ) : pendingInvoices.map(inv => (
                                <div 
                                    key={inv.id}
                                    onClick={() => setSelectedInvoice(inv)}
                                    className={`p-5 rounded-xl border cursor-pointer transition-all ${selectedInvoice?.id === inv.id ? 'bg-primary border-primary shadow-2xl shadow-[var(--primary)]/20 text-white' : 'bg-background border-border hover:border-primary text-[var(--text-primary)] hover:-translate-y-0.5'}`}
                                >
                                    <div className="flex justify-between items-start">
                                        <div>
                                            <h4 className={`font-black text-sm tracking-tight ${selectedInvoice?.id === inv.id ? 'text-white' : 'text-[var(--text-primary)]'}`}>{inv.customer?.name}</h4>
                                            <p className={`text-[10px] font-bold uppercase tracking-[0.12em] mt-1 opacity-60`}>{inv.number}</p>
                                        </div>
                                        <span className={`font-black text-sm font-mono ${selectedInvoice?.id === inv.id ? 'text-white' : 'text-primary'}`}>₹{Number(inv.grandTotal).toLocaleString('en-IN')}</span>
                                    </div>
                                    <div className="flex items-center gap-2 mt-4 text-caption font-bold uppercase tracking-tight opacity-70">
                                        <MapPin size={12} /> {inv.placeOfDelivery || inv.customer?.state || 'Unknown'} • {inv.customer?.pincode || 'No PIN'}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Right Panel: Part-B Form */}
                <div className="w-full lg:w-1/2 xl:w-7/12">
                    {selectedInvoice ? (
                        <div className="bg-background rounded-xl h-full flex flex-col p-10 shadow-2xl border border-border">
                            <div className="flex items-center justify-between mb-8 pb-6 border-b border-border">
                                <div>
                                    <h2 className="text-2xl font-black text-[var(--text-primary)] tracking-tight">Generate E-Way Bill</h2>
                                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] mt-1">Invoice <span className="text-primary">{selectedInvoice.number}</span></p>
                                </div>
                                <div className="h-16 w-16 bg-primary/10 rounded-xl flex items-center justify-center text-primary shadow-inner">
                                    <Truck size={32} />
                                </div>
                            </div>

                            <form className="space-y-8 flex-1" onSubmit={handleGenerateEwb}>
                                <div className="grid grid-cols-2 gap-5">
                                    <div className="col-span-2">
                                        <label className="block text-caption font-black text-[var(--text-muted)] uppercase tracking-widest mb-3">Transporter ID (GSTIN)</label>
                                        <input type="text" className="w-full bg-surface border border-border rounded-xl px-5 py-3.5 text-sm font-black font-mono uppercase focus:bg-background focus:ring-4 focus:ring-primary/5 focus:border-primary transition-all outline-none" placeholder="Enter 15-digit GSTIN" />
                                    </div>
                                    <div className="col-span-2 sm:col-span-1">
                                        <label className="block text-caption font-black text-[var(--text-muted)] uppercase tracking-widest mb-3">Transporter Name</label>
                                        <input type="text" className="w-full bg-surface border border-border rounded-xl px-5 py-3.5 text-sm font-black focus:bg-background focus:ring-4 focus:ring-primary/5 focus:border-primary transition-all outline-none" placeholder="e.g. VRL Logistics" />
                                    </div>
                                    <div className="col-span-2 sm:col-span-1">
                                        <label className="block text-caption font-black text-[var(--text-muted)] uppercase tracking-widest mb-3">Distance (Kms)</label>
                                        <input type="number" className="w-full bg-surface border border-border rounded-xl px-5 py-3.5 text-sm font-black focus:bg-background focus:ring-4 focus:ring-primary/5 focus:border-primary transition-all outline-none" placeholder="Auto-calculated" />
                                    </div>
                                    <div className="col-span-2">
                                        <label className="block text-caption font-black text-[var(--text-muted)] uppercase tracking-widest mb-3">Vehicle Number</label>
                                        <input type="text" className="w-full bg-surface border border-border rounded-xl px-5 py-3.5 text-sm font-black font-mono uppercase focus:bg-background focus:ring-4 focus:ring-primary/5 focus:border-primary transition-all outline-none" placeholder="e.g. MH 12 AB 1234" />
                                    </div>
                                </div>
                            </form>

                            <div className="pt-8 border-t border-border flex justify-end gap-5 mt-8">
                                <button className="px-8 py-3.5 rounded-xl font-black text-caption uppercase tracking-widest text-[var(--text-muted)] hover:bg-surface transition-all" onClick={() => setSelectedInvoice(null)}>Discard Selection</button>
                                <button 
                                    onClick={handleGenerateEwb}
                                    disabled={isActioning}
                                    className="px-8 py-3.5 bg-primary text-white gap-3 rounded-xl font-black text-caption uppercase tracking-widest shadow-xl shadow-[var(--primary)]/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center disabled:opacity-50"
                                >
                                    {isActioning ? <Loader2 size={16} className="animate-spin" /> : <PlayCircle size={16} />} 
                                    Generate E-Way Bill
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="h-full border-[3px] border-dashed border-border rounded-xl flex flex-col items-center justify-center text-[var(--text-muted)] bg-surface/50 p-5">
                            <div className="h-24 w-24 bg-background rounded-xl flex items-center justify-center shadow-2xl mb-8 group-hover:scale-110 transition-transform">
                                <Truck size={40} className="opacity-20" />
                            </div>
                            <h3 className="text-lg font-bold text-[var(--text-primary)] tracking-tight">No Selection Active</h3>
                            <p className="text-caption font-bold uppercase tracking-widest text-center mt-3 max-w-xs leading-relaxed">Select a pending high-value invoice from the left to attach Part-B details and initiate transit.</p>
                        </div>
                    )}
                </div>

            </div>
        </div>
    );
}
