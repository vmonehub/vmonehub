'use client';
import React, { useState, useEffect } from 'react';
import { Warehouse, ArrowRightLeft, Store, Navigation, Box, Loader2, X, CheckCircle, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { PortalModal } from '@/components/ui/PortalModal';
import { EmptyState } from '@/components/system-states/EmptyState';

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
                fetchData();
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
            <div className="flex items-center justify-center p-16 rounded-lg border border-gray-200 bg-white">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header banner */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                        <Warehouse size={18} />
                    </div>
                    <div>
                        <h2 className="text-[14px] font-semibold text-gray-900">Multi-Godown Architecture</h2>
                        <p className="text-[12px] text-gray-500">
                            Distribute, route, and track inventory across physical warehouse locations and branches.
                        </p>
                    </div>
                </div>

                <Button 
                    variant="fresh"
                    size="sm"
                    className="h-9 rounded-md !bg-blue-600 px-3.5 text-[12px] font-medium text-white hover:!bg-blue-700 shadow-sm"
                    onClick={() => setShowTransfer(true)}
                    leftIcon={<ArrowRightLeft size={14} />}
                >
                    New Stock Transfer
                </Button>
            </div>

            {/* Warehouse Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {locations.map((loc) => (
                    <div key={loc.id} className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm space-y-3">
                        <div className="flex justify-between items-start">
                            <div className="p-2 bg-blue-50 text-blue-600 rounded-md">
                                {loc.type === 'WAREHOUSE' ? <Warehouse size={18} /> : loc.type === 'STOREFRONT' ? <Store size={18} /> : <Navigation size={18} />}
                            </div>
                            <span className="text-[10px] uppercase font-semibold text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                                {loc.type || 'LOCATION'}
                            </span>
                        </div>
                        
                        <div>
                            <h3 className="text-[14px] font-semibold text-gray-900">{loc.name}</h3>
                            <p className="font-mono text-[11px] text-gray-400 mt-0.5">ID: {loc.id}</p>
                        </div>

                        <div className="flex justify-between items-end border-t border-gray-100 pt-3 text-[12px]">
                            <div>
                                <span className="text-[11px] font-medium text-gray-400 block mb-0.5">Stock Value</span>
                                <span className="font-semibold text-gray-900 tabular-nums">₹{(loc.value || 0).toLocaleString('en-IN')}</span>
                            </div>
                            <div className="text-right">
                                <span className="text-[11px] font-medium text-gray-400 block mb-0.5">Utilization</span>
                                <div className="flex items-center gap-1.5">
                                    <div className="h-1.5 w-14 bg-gray-100 rounded-full overflow-hidden">
                                        <div className={`h-full ${loc.utilization > 80 ? 'bg-amber-500' : 'bg-blue-600'}`} style={{ width: `${loc.utilization || 0}%` }}></div>
                                    </div>
                                    <span className="text-[11px] font-semibold text-gray-700">{loc.utilization || 0}%</span>
                                </div>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Transfer Logs */}
            <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-200 bg-gray-50/50">
                    <h3 className="font-semibold text-[13px] text-gray-900">Inter-Warehouse Movement Challans</h3>
                    <p className="text-[11px] text-gray-500">History of stock transferred between branches.</p>
                </div>
                {recentTransfers.length === 0 ? (
                    <div className="p-8 text-center text-gray-400 text-[12px]">
                        No stock transfers recorded yet.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-gray-50/80 border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                                    <th className="px-3 py-2.5">Date</th>
                                    <th className="px-3 py-2.5">Challan Ref #</th>
                                    <th className="px-3 py-2.5">Source Godown</th>
                                    <th className="px-3 py-2.5">Destination</th>
                                    <th className="px-3 py-2.5 text-right">Items Moved</th>
                                    <th className="px-3 py-2.5">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 text-[12px] text-gray-700">
                                {recentTransfers.map((tx) => (
                                    <tr key={tx.id} className="h-10 hover:bg-gray-50/80 transition-colors">
                                        <td className="px-3 py-2 text-gray-500 tabular-nums">
                                            {new Date(tx.createdAt || tx.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                        </td>
                                        <td className="px-3 py-2 font-mono text-[11px] font-medium text-gray-900">
                                            {tx.referenceNo || `TRF-${tx.id.slice(0, 6)}`}
                                        </td>
                                        <td className="px-3 py-2 text-gray-700">{tx.fromBranchName || tx.fromBranchId}</td>
                                        <td className="px-3 py-2 text-gray-700">{tx.toBranchName || tx.toBranchId}</td>
                                        <td className="px-3 py-2 text-right font-medium text-gray-900 tabular-nums">{tx.quantity || 1} units</td>
                                        <td className="px-3 py-2">
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                                                Completed
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Modal */}
            <PortalModal isOpen={showTransfer} onClose={() => setShowTransfer(false)}>
                <div className="relative w-full max-w-lg my-auto p-4">
                    <div className="bg-white rounded-xl shadow-2xl border border-gray-200 overflow-hidden flex flex-col max-h-[90vh]">
                        <div className="px-5 py-3.5 border-b border-gray-200 flex justify-between items-center bg-gray-50/50">
                            <h3 className="font-semibold text-[14px] text-gray-900 flex items-center gap-2">
                                <ArrowRightLeft size={16} className="text-blue-600" />
                                Transfer Stock Between Godowns
                            </h3>
                            <button onClick={() => setShowTransfer(false)} className="text-gray-400 hover:text-gray-600">
                                <X size={18} />
                            </button>
                        </div>

                        <div className="p-5 space-y-4 text-[12px] overflow-y-auto">
                            <div>
                                <label className="block text-[11px] font-medium text-gray-500 mb-1">Select Product *</label>
                                <select
                                    className="w-full px-3 h-8 text-[12px] border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                    value={transferForm.itemId}
                                    onChange={(e) => setTransferForm({ ...transferForm, itemId: e.target.value })}
                                >
                                    <option value="">-- Choose Product --</option>
                                    {items.map((p) => (
                                        <option key={p.id} value={p.id}>{p.name} ({p.sku || 'No SKU'})</option>
                                    ))}
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-medium text-gray-500 mb-1">From Location *</label>
                                    <select
                                        className="w-full px-3 h-8 text-[12px] border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                        value={transferForm.fromBranchId}
                                        onChange={(e) => setTransferForm({ ...transferForm, fromBranchId: e.target.value })}
                                    >
                                        <option value="">-- Source --</option>
                                        {locations.map((loc) => (
                                            <option key={loc.id} value={loc.id}>{loc.name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium text-gray-500 mb-1">To Destination *</label>
                                    <select
                                        className="w-full px-3 h-8 text-[12px] border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                        value={transferForm.toBranchId}
                                        onChange={(e) => setTransferForm({ ...transferForm, toBranchId: e.target.value })}
                                    >
                                        <option value="">-- Destination --</option>
                                        {locations.map((loc) => (
                                            <option key={loc.id} value={loc.id}>{loc.name}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-medium text-gray-500 mb-1">Transfer Qty *</label>
                                    <input
                                        type="number"
                                        step="any"
                                        placeholder="0.00"
                                        className="w-full px-3 h-8 text-[12px] border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                        value={transferForm.quantity}
                                        onChange={(e) => setTransferForm({ ...transferForm, quantity: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium text-gray-500 mb-1">Challan / Ref #</label>
                                    <input
                                        type="text"
                                        placeholder="Ex: DC-2026-001"
                                        className="w-full px-3 h-8 text-[12px] border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                        value={transferForm.referenceNo}
                                        onChange={(e) => setTransferForm({ ...transferForm, referenceNo: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-[11px] font-medium text-gray-500 mb-1">Transfer Notes</label>
                                <textarea
                                    rows={2}
                                    placeholder="Dispatch driver, vehicle #, or logistics notes..."
                                    className="w-full p-2.5 text-[12px] border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                    value={transferForm.note}
                                    onChange={(e) => setTransferForm({ ...transferForm, note: e.target.value })}
                                />
                            </div>
                        </div>

                        <div className="px-5 py-3 border-t border-gray-200 bg-gray-50/50 flex justify-end gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                className="h-8 text-[12px]"
                                onClick={() => setShowTransfer(false)}
                            >
                                Cancel
                            </Button>
                            <Button
                                variant="fresh"
                                size="sm"
                                className="h-8 !bg-blue-600 text-white hover:!bg-blue-700 text-[12px]"
                                disabled={isSubmitting}
                                onClick={handleTransfer}
                                leftIcon={<CheckCircle size={13} />}
                            >
                                {isSubmitting ? 'Transferring...' : 'Execute Transfer'}
                            </Button>
                        </div>
                    </div>
                </div>
            </PortalModal>
        </div>
    );
}
