'use client';
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import { Search, RotateCcw, CheckCircle, X, Upload, Plus, Layers } from 'lucide-react';
import { PortalModal } from '@/components/ui/PortalModal';
import { useSystemState } from '@/context/SystemStateContext';
import { EmptyState } from '@/components/system-states/EmptyState';

interface StockAdjustment {
    id: string;
    itemId: string;
    type: 'ADDITION' | 'SUBTRACTION' | 'SET_ABSOLUTE' | 'DAMAGE' | 'RETURN';
    quantity: number;
    reason: string;
    referenceNo: string;
    adjustedAt: string;
    item: {
        name: string;
        unit: string;
    };
}

export default function StockAdjustmentsTab() {
    const [adjustments, setAdjustments] = useState<StockAdjustment[]>([]);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [showAdd, setShowAdd] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const { showServerError } = useSystemState();
    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

    const [products, setProducts] = useState<any[]>([]);
    const [formData, setFormData] = useState({
        itemId: '',
        type: 'ADDITION',
        quantity: '',
        reason: '',
        referenceNo: '',
        adjustedAt: new Date().toISOString().split('T')[0]
    });

    const fetchAdjustments = async () => {
        const token = localStorage.getItem('token') || localStorage.getItem('vmbillx_token');
        if (!token) return;
        try {
            setLoading(true);
            const res = await fetch(`${API_URL}/stock-adjustment`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setAdjustments(Array.isArray(data) ? data : []);
            }
        } catch (e) {
            console.error(e);
            showServerError();
        } finally {
            setLoading(false);
        }
    };

    const fetchProducts = async () => {
        const token = localStorage.getItem('token') || localStorage.getItem('vmbillx_token');
        if (!token) return;
        try {
            const res = await fetch(`${API_URL}/items`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                const productsList = Array.isArray(data) ? data : (data.items || []);
                setProducts(productsList);
            }
        } catch (e) {
            console.error(e);
        }
    };

    useEffect(() => {
        fetchAdjustments();
        fetchProducts();
    }, []);

    const handleSaveAdjustment = async () => {
        if (isSubmitting) return;

        if (!formData.itemId || !formData.quantity || !formData.type) {
            alert("Product, Type and Quantity are required");
            return;
        }

        const token = localStorage.getItem('token') || localStorage.getItem('vmbillx_token');
        setIsSubmitting(true);
        try {
            const res = await fetch(`${API_URL}/stock-adjustment`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    ...formData,
                    quantity: parseFloat(formData.quantity)
                })
            });

            if (res.ok) {
                setShowAdd(false);
                setFormData({
                    itemId: '',
                    type: 'ADDITION',
                    quantity: '',
                    reason: '',
                    referenceNo: '',
                    adjustedAt: new Date().toISOString().split('T')[0]
                });
                fetchAdjustments();
                alert("Stock adjusted successfully");
            } else {
                alert("Failed to adjust stock");
            }
        } catch (e) {
            console.error(e);
            alert("Error saving adjustment");
        } finally {
            setIsSubmitting(false);
        }
    };

    const filteredAdjustments = adjustments.filter(adj =>
        (adj.item?.name || '').toLowerCase().includes(search.toLowerCase()) ||
        (adj.reason && adj.reason.toLowerCase().includes(search.toLowerCase())) ||
        (adj.referenceNo && adj.referenceNo.toLowerCase().includes(search.toLowerCase()))
    );

    const handleExportAdjustments = (dataset = filteredAdjustments) => {
        const headers = ["Date", "Product", "Type", "Quantity", "Unit", "Reason", "Reference No"];
        const escapeCsv = (value: any) => {
            const str = String(value ?? '');
            return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
        };
        const rows = dataset.map((adj) => [
            new Date(adj.adjustedAt).toLocaleDateString(),
            escapeCsv(adj.item?.name || ''),
            adj.type,
            adj.quantity,
            adj.item?.unit || 'PCS',
            escapeCsv(adj.reason || ''),
            escapeCsv(adj.referenceNo || ''),
        ]);

        const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', dataset.length === filteredAdjustments.length ? 'stock_adjustments.csv' : 'selected_stock_adjustments.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const getTypeBadge = (type: string) => {
        switch (type) {
            case 'ADDITION':
                return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60">+ Addition</span>;
            case 'SUBTRACTION':
                return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200/60">- Subtraction</span>;
            case 'DAMAGE':
                return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200/60">Damage / Waste</span>;
            case 'RETURN':
                return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/60">Return</span>;
            case 'SET_ABSOLUTE':
                return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200/60">Physical Count</span>;
            default:
                return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gray-50 text-gray-600 border border-gray-200">{type}</span>;
        }
    };

    return (
        <div className="space-y-4">
            {/* Header banner / controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
                <div className="relative flex-1 min-w-[240px] max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                    <input
                        type="text"
                        placeholder="Search adjustments by product, reason, reference..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full pl-9 pr-3 h-8 bg-gray-50/50 border border-gray-200 rounded-md text-[12px] text-gray-900 placeholder:text-gray-400 focus:bg-white focus:border-blue-500 outline-none transition-colors"
                    />
                </div>

                <div className="flex items-center gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        className="h-8 rounded-md px-3 text-[12px] border-gray-200 bg-white text-gray-700 hover:bg-gray-50 shadow-sm"
                        leftIcon={<Upload size={12} />}
                        onClick={() => handleExportAdjustments()}
                    >
                        Export CSV
                    </Button>
                    <Button
                        variant="fresh"
                        size="sm"
                        className="h-8 rounded-md !bg-blue-600 px-3.5 text-[12px] font-medium text-white hover:!bg-blue-700 shadow-sm"
                        leftIcon={<Plus size={13} />}
                        onClick={() => setShowAdd(true)}
                    >
                        New Adjustment
                    </Button>
                </div>
            </div>

            {/* Table */}
            {loading ? (
                <div className="flex items-center justify-center p-16 rounded-lg border border-gray-200 bg-white">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                </div>
            ) : filteredAdjustments.length === 0 ? (
                <div className="p-8 rounded-lg border border-gray-200 bg-white">
                    <EmptyState
                        title={search ? "No matching adjustments" : "No stock adjustments recorded"}
                        message={search ? "Try adjusting your search criteria." : "Record stock increases, damages, write-offs or physical inventory reconciliations."}
                        action={!search ? <Button variant="primary" onClick={() => setShowAdd(true)}>+ New Adjustment</Button> : undefined}
                    />
                </div>
            ) : (
                <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-gray-50/80 border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                                    <th className="px-3 py-2.5">Date</th>
                                    <th className="px-3 py-2.5">Product Name</th>
                                    <th className="px-3 py-2.5">Adjustment Type</th>
                                    <th className="px-3 py-2.5 text-right">Adjusted Qty</th>
                                    <th className="px-3 py-2.5">Reason</th>
                                    <th className="px-3 py-2.5">Reference #</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 text-[12px] text-gray-700">
                                {filteredAdjustments.map((adj) => (
                                    <tr key={adj.id} className="h-10 hover:bg-gray-50/80 transition-colors">
                                        <td className="px-3 py-2 text-gray-500 tabular-nums">
                                            {new Date(adj.adjustedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                        </td>
                                        <td className="px-3 py-2 font-medium text-gray-900">
                                            {adj.item?.name || 'Unknown Item'}
                                        </td>
                                        <td className="px-3 py-2">
                                            {getTypeBadge(adj.type)}
                                        </td>
                                        <td className="px-3 py-2 text-right font-semibold tabular-nums text-gray-900">
                                            {adj.type === 'SUBTRACTION' || adj.type === 'DAMAGE' ? `-${adj.quantity}` : `+${adj.quantity}`}
                                            <span className="text-[10px] text-gray-400 uppercase ml-1">{adj.item?.unit || 'PCS'}</span>
                                        </td>
                                        <td className="px-3 py-2 text-gray-600 max-w-[200px] truncate">
                                            {adj.reason || '-'}
                                        </td>
                                        <td className="px-3 py-2 font-mono text-[11px] text-gray-500">
                                            {adj.referenceNo || '-'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Adjustment Modal */}
            <PortalModal isOpen={showAdd} onClose={() => setShowAdd(false)}>
                <div className="relative w-full max-w-lg my-auto p-4">
                    <div className="bg-white rounded-xl shadow-2xl border border-gray-200 overflow-hidden flex flex-col max-h-[90vh]">
                        <div className="px-5 py-3.5 border-b border-gray-200 flex justify-between items-center bg-gray-50/50">
                            <h3 className="font-semibold text-[14px] text-gray-900 flex items-center gap-2">
                                <Layers size={16} className="text-blue-600" />
                                Record Stock Adjustment
                            </h3>
                            <button onClick={() => setShowAdd(false)} className="text-gray-400 hover:text-gray-600">
                                <X size={18} />
                            </button>
                        </div>

                        <div className="p-5 space-y-4 text-[12px] overflow-y-auto">
                            <div>
                                <label className="block text-[11px] font-medium text-gray-500 mb-1">Select Product *</label>
                                <select
                                    className="w-full px-3 h-8 text-[12px] border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                    value={formData.itemId}
                                    onChange={(e) => setFormData({ ...formData, itemId: e.target.value })}
                                >
                                    <option value="">-- Choose Product --</option>
                                    {products.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            {p.name} (Stock: {p.stock} {p.unit || 'PCS'})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-medium text-gray-500 mb-1">Adjustment Type *</label>
                                    <select
                                        className="w-full px-3 h-8 text-[12px] border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                        value={formData.type}
                                        onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                                    >
                                        <option value="ADDITION">Addition (+)</option>
                                        <option value="SUBTRACTION">Subtraction (-)</option>
                                        <option value="DAMAGE">Damage / Breakage (-)</option>
                                        <option value="RETURN">Sales Return (+)</option>
                                        <option value="SET_ABSOLUTE">Set Absolute Qty</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium text-gray-500 mb-1">Quantity *</label>
                                    <input
                                        type="number"
                                        step="any"
                                        placeholder="0.00"
                                        className="w-full px-3 h-8 text-[12px] border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                        value={formData.quantity}
                                        onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-medium text-gray-500 mb-1">Date</label>
                                    <input
                                        type="date"
                                        className="w-full px-3 h-8 text-[12px] border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                        value={formData.adjustedAt}
                                        onChange={(e) => setFormData({ ...formData, adjustedAt: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium text-gray-500 mb-1">Reference No.</label>
                                    <input
                                        type="text"
                                        placeholder="Ex: AUDIT-2026-01"
                                        className="w-full px-3 h-8 text-[12px] border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                        value={formData.referenceNo}
                                        onChange={(e) => setFormData({ ...formData, referenceNo: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-[11px] font-medium text-gray-500 mb-1">Reason / Notes</label>
                                <textarea
                                    rows={2}
                                    placeholder="Explain reason for adjustment..."
                                    className="w-full p-2.5 text-[12px] border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                    value={formData.reason}
                                    onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                                />
                            </div>
                        </div>

                        <div className="px-5 py-3 border-t border-gray-200 bg-gray-50/50 flex justify-end gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                className="h-8 text-[12px]"
                                onClick={() => setShowAdd(false)}
                            >
                                Cancel
                            </Button>
                            <Button
                                variant="fresh"
                                size="sm"
                                className="h-8 !bg-blue-600 text-white hover:!bg-blue-700 text-[12px]"
                                disabled={isSubmitting}
                                onClick={handleSaveAdjustment}
                                leftIcon={<CheckCircle size={13} />}
                            >
                                {isSubmitting ? 'Saving...' : 'Save Adjustment'}
                            </Button>
                        </div>
                    </div>
                </div>
            </PortalModal>
        </div>
    );
}
