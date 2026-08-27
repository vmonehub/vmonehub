'use client';
import React, { useState, useEffect } from 'react';
import { PremiumPanel } from '@/components/dashboard/premium';
import { Warehouse, ArrowRightLeft, Store, Navigation, Box, Loader2, X, CheckCircle } from 'lucide-react';
import { PortalModal } from '@/components/ui/PortalModal';
import { GlassCard } from '@/components/ui/GlassCard';

export default function GodownsTab() {
    const [locations, setLocations] = useState<any[]>([]);
    const [recentTransfers, setRecentTransfers] = useState<any[]>([]);
    const [items, setItems] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    
    // Modal State
    const [showTransfer, setShowTransfer] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [transferForm, setTransferForm] = useState({
        itemId: '',
        fromBranchId: '',
        toBranchId: '',
        quantity: '',
        referenceNo: '',
        note: ''
    });

    const fetchData = async () => {
        const token = localStorage.getItem('token') || localStorage.getItem('vmbillx_token');
        if (!token) return;

        try {
            const [locRes, txRes, itemsRes] = await Promise.all([
                fetch(`${process.env.NEXT_PUBLIC_API_URL}/items/godowns/summary`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                }),
                fetch(`${process.env.NEXT_PUBLIC_API_URL}/items/godowns/transfers`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                }),
                fetch(`${process.env.NEXT_PUBLIC_API_URL}/items`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                })
            ]);

            const [locData, txData, itemsData] = await Promise.all([locRes.json(), txRes.json(), itemsRes.json()]);
            setLocations(Array.isArray(locData) ? locData : []);
            setRecentTransfers(Array.isArray(txData) ? txData : []);
            
            // Handle both array and object response from /items
            const products = Array.isArray(itemsData) ? itemsData : (itemsData.items || []);
            setItems(products);
        } catch (error) {
            console.error('Error fetching godown data:', error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const handleTransfer = async () => {
        if (!transferForm.itemId || !transferForm.fromBranchId || !transferForm.toBranchId || !transferForm.quantity) {
            alert("All mandatory fields are required.");
            return;
        }

        if (transferForm.fromBranchId === transferForm.toBranchId) {
            alert("Source and Destination branches cannot be the same.");
            return;
        }

        const token = localStorage.getItem('token') || localStorage.getItem('vmbillx_token');
        setIsSubmitting(true);
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/items/godowns/transfer`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    itemId: transferForm.itemId,
                    fromBranchId: transferForm.fromBranchId,
                    toBranchId: transferForm.toBranchId,
                    quantity: parseFloat(transferForm.quantity),
                    referenceNo: transferForm.referenceNo,
                    note: transferForm.note
                })
            });

            if (res.ok) {
                setShowTransfer(false);
                setTransferForm({
                    itemId: '',
                    fromBranchId: '',
                    toBranchId: '',
                    quantity: '',
                    referenceNo: '',
                    note: ''
                });
                fetchData(); // Refresh logs
                alert("Stock transfer completed successfully.");
            } else {
                const err = await res.json();
                alert(err.message || "Failed to transfer stock.");
            }
        } catch (error) {
            console.error(error);
            alert("An error occurred during transfer.");
        } finally {
            setIsSubmitting(false);
        }
    };

    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center py-20 gap-4">
                <Loader2 className="w-10 h-10 text-teal-500 animate-spin" />
                <p className="text-sm text-muted font-medium">Syncing Godown Architecture...</p>
            </div>
        );
    }

    return (
        <div className="space-y-6 animate-fade-in pb-12">
            <div className="flex justify-between items-center bg-[var(--dashboard-surface-alt)] p-4 rounded-2xl border border-[var(--border-color)]">
                <div>
                    <h2 className="text-lg font-bold text-foreground flex items-center gap-2"><Warehouse className="text-teal-500" size={20}/> Multi-Godown Architecture</h2>
                    <p className="text-sm text-muted mt-1">Distribute, route, and map inventory across physical locations.</p>
                </div>
                <button 
                    className="vm-btn-primary flex items-center gap-2"
                    onClick={() => setShowTransfer(true)}
                >
                    <ArrowRightLeft size={16} /> New Stock Transfer
                </button>
            </div>

            {/* Warehouse Visualizer */}
            <div className="grid lg:grid-cols-3 gap-6">
                {locations.map((loc) => (
                    <PremiumPanel key={loc.id} tone="neutral" className="p-5 border border-[var(--border-color)] group hover:border-teal-500/50 transition-all cursor-pointer">
                        <div className="flex justify-between items-start mb-4">
                            <div className="p-3 bg-teal-500/10 text-teal-600 rounded-xl">
                                {loc.type === 'WAREHOUSE' ? <Warehouse size={24} /> : loc.type === 'STOREFRONT' ? <Store size={24} /> : <Navigation size={24} />}
                            </div>
                            <span className="text-caption uppercase font-bold tracking-widest text-muted bg-surface-alt px-2 py-1 rounded">
                                {loc.type}
                            </span>
                        </div>
                        
                        <h3 className="text-lg font-bold text-foreground">{loc.name}</h3>
                        <p className="font-mono text-xs text-muted mt-1 mb-6">ID: {loc.id}</p>

                        <div className="flex justify-between items-end border-t border-[var(--border-color)] pt-4">
                            <div>
                                <p className="text-caption uppercase font-bold tracking-wider text-muted mb-1">Stock Value</p>
                                <p className="font-mono text-lg font-bold text-[var(--brand-primary)]">₹{(loc.value).toLocaleString()}</p>
                            </div>
                            <div className="text-right">
                                <p className="text-caption uppercase font-bold tracking-wider text-muted mb-1">Utilization</p>
                                <div className="flex items-center gap-2">
                                    <div className="h-1.5 w-16 bg-surface-alt rounded-full overflow-hidden">
                                        <div className={`h-full ${loc.utilization > 80 ? 'bg-orange-500' : 'bg-teal-500'}`} style={{ width: `${loc.utilization}%` }}></div>
                                    </div>
                                    <span className={`text-xs font-bold ${loc.utilization > 80 ? 'text-orange-500' : 'text-teal-600'}`}>{loc.utilization}%</span>
                                </div>
                            </div>
                        </div>
                    </PremiumPanel>
                ))}
            </div>

            {/* Transfer Logs */}
            <PremiumPanel tone="neutral" className="p-0 border border-[var(--border-color)] overflow-hidden">
                <div className="p-4 border-b border-[var(--border-color)] bg-[var(--dashboard-surface-alt)] border-l-4 border-l-indigo-500">
                    <h3 className="font-bold text-foreground">Movement & Delivery Challans</h3>
                    <p className="text-xs text-muted mt-0.5">Track inter-warehouse transfers natively.</p>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-surface-alt/30 border-b border-[var(--border-color)]">
                                <th className="p-4 text-xs font-bold text-muted uppercase tracking-wider">Challan No.</th>
                                <th className="p-4 text-xs font-bold text-muted uppercase tracking-wider">Items</th>
                                <th className="p-4 text-xs font-bold text-muted uppercase tracking-wider">Route</th>
                                <th className="p-4 text-xs font-bold text-muted uppercase tracking-wider text-right">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {recentTransfers.length > 0 ? recentTransfers.map((tx) => (
                                <tr key={tx.id} className="border-b border-[var(--border-color)] last:border-0 hover:bg-surface-alt/20">
                                    <td className="p-4">
                                        <div className="font-mono font-bold text-foreground text-sm">{tx.transferNo}</div>
                                        <div className="text-xs text-muted mt-0.5">{new Date(tx.createdAt).toLocaleDateString()}</div>
                                    </td>
                                    <td className="p-4">
                                        <div className="flex items-center gap-2">
                                            <div className="p-1 rounded bg-indigo-500/10 text-indigo-500"><Box size={14}/></div>
                                            <span className="text-sm font-medium text-foreground">
                                                {tx.item?.name || 'Unnamed Item'}
                                            </span>
                                        </div>
                                    </td>
                                    <td className="p-4">
                                        <div className="flex items-center gap-2 text-sm">
                                            <span className="text-muted">{tx.fromBranch.name}</span>
                                            <ArrowRightLeft size={12} className="text-muted" />
                                            <span className="font-medium text-foreground">{tx.toBranch.name}</span>
                                        </div>
                                    </td>
                                    <td className="p-4 text-right">
                                        <span className={`px-2 py-1 rounded-md text-caption uppercase font-bold tracking-widest ${tx.status === 'COMPLETED' ? 'bg-emerald-500/10 text-success border border-emerald-500/30' : 'bg-orange-500/10 text-orange-600 border border-orange-500/30'}`}>
                                            {tx.status}
                                        </span>
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={4} className="p-8 text-center text-muted italic text-sm">
                                        No recent stock movements found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </PremiumPanel>

            {/* Transfer Modal */}
            <PortalModal isOpen={showTransfer} onClose={() => setShowTransfer(false)}>
                <div className="w-full max-w-lg mx-auto">
                    <GlassCard variant="fresh" className="shadow-2xl border-none overflow-hidden">
                        <div className="px-6 py-4 border-b border-[var(--border-color)] flex justify-between items-center bg-[var(--dashboard-surface-alt)]">
                            <h2 className="font-bold text-lg flex items-center gap-2 text-foreground"><ArrowRightLeft size={20} className="text-teal-500" /> Inter-Branch Transfer</h2>
                            <button onClick={() => setShowTransfer(false)} className="text-muted hover:text-danger transition-colors">
                                <X size={20} />
                            </button>
                        </div>

                        <div className="p-6 space-y-4">
                            <div className="space-y-1.5">
                                <label className="text-caption font-bold text-muted uppercase tracking-wider">Select Product</label>
                                <select 
                                    className="w-full p-2.5 rounded-xl border border-[var(--border-color)] bg-background text-sm text-foreground outline-none focus:ring-2 focus:ring-teal-500/20"
                                    value={transferForm.itemId}
                                    onChange={e => setTransferForm({ ...transferForm, itemId: e.target.value })}
                                >
                                    <option value="">Search material...</option>
                                    {items.map(p => <option key={p.id} value={p.id}>{p.name} {p.sku ? `(${p.sku})` : ''}</option>)}
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <label className="text-caption font-bold text-muted uppercase tracking-wider">From Branch</label>
                                    <select 
                                        className="w-full p-2.5 rounded-xl border border-[var(--border-color)] bg-background text-sm text-foreground outline-none focus:ring-2 focus:ring-teal-500/20"
                                        value={transferForm.fromBranchId}
                                        onChange={e => setTransferForm({ ...transferForm, fromBranchId: e.target.value })}
                                    >
                                        <option value="">Source...</option>
                                        {locations.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                                    </select>
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-caption font-bold text-muted uppercase tracking-wider">To Branch</label>
                                    <select 
                                        className="w-full p-2.5 rounded-xl border border-[var(--border-color)] bg-background text-sm text-foreground outline-none focus:ring-2 focus:ring-teal-500/20"
                                        value={transferForm.toBranchId}
                                        onChange={e => setTransferForm({ ...transferForm, toBranchId: e.target.value })}
                                    >
                                        <option value="">Destination...</option>
                                        {locations.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <label className="text-caption font-bold text-muted uppercase tracking-wider">Quantity</label>
                                    <input 
                                        type="number" 
                                        placeholder="0.00"
                                        className="w-full p-2.5 rounded-xl border border-[var(--border-color)] bg-background text-sm text-foreground outline-none focus:ring-2 focus:ring-teal-500/20"
                                        value={transferForm.quantity}
                                        onChange={e => setTransferForm({ ...transferForm, quantity: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-caption font-bold text-muted uppercase tracking-wider">Challan Ref #</label>
                                    <input 
                                        type="text" 
                                        placeholder="ST-0001 (Optional)"
                                        className="w-full p-2.5 rounded-xl border border-[var(--border-color)] bg-background text-sm text-foreground outline-none focus:ring-2 focus:ring-teal-500/20"
                                        value={transferForm.referenceNo}
                                        onChange={e => setTransferForm({ ...transferForm, referenceNo: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-caption font-bold text-muted uppercase tracking-wider">Note / Remarks</label>
                                <textarea 
                                    placeholder="Brief explanation..."
                                    className="w-full p-2.5 rounded-xl border border-[var(--border-color)] bg-background text-sm text-foreground outline-none focus:ring-2 focus:ring-teal-500/20 h-20 resize-none"
                                    value={transferForm.note}
                                    onChange={e => setTransferForm({ ...transferForm, note: e.target.value })}
                                />
                            </div>
                        </div>

                        <div className="p-4 border-t border-[var(--border-color)] bg-[var(--dashboard-surface-alt)] flex justify-end gap-3">
                            <button 
                                onClick={() => setShowTransfer(false)}
                                className="px-4 py-2 text-sm font-bold text-muted hover:text-foreground transition-colors"
                            >
                                Cancel
                            </button>
                            <button 
                                onClick={handleTransfer}
                                disabled={isSubmitting}
                                className="vm-btn-primary px-6 flex items-center gap-2"
                            >
                                {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle size={16} />}
                                {isSubmitting ? 'Processing...' : 'Transfer Stock'}
                            </button>
                        </div>
                    </GlassCard>
                </div>
            </PortalModal>
        </div>
    );
}
