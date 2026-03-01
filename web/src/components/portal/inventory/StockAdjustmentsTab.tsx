'use client';
import { useState, useEffect } from 'react';
import { GlassTable } from '@/components/ui/GlassTable';
import { Button } from '@/components/ui/Button';
import { Search, RotateCcw, CheckCircle, X, Upload } from 'lucide-react';
import { PortalModal } from '@/components/ui/PortalModal';
import { GlassCard } from '@/components/ui/GlassCard';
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
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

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
        const token = localStorage.getItem('token');
        if (!token) return;
        try {
            setLoading(true);
            const res = await fetch(`${API_URL}/stock-adjustment`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setAdjustments(data);
            }
        } catch (e) {
            console.error(e);
            showServerError();
        } finally {
            setLoading(false);
        }
    };

    const fetchProducts = async () => {
        const token = localStorage.getItem('token');
        if (!token) return;
        try {
            const res = await fetch(`${API_URL}/items`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setProducts(data);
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

        const token = localStorage.getItem('token');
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
        adj.item.name.toLowerCase().includes(search.toLowerCase()) ||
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
            escapeCsv(adj.item.name),
            adj.type,
            adj.quantity,
            adj.item.unit,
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

    const handleExportSelected = () => {
        if (selectedIds.length === 0) return;
        const selected = filteredAdjustments.filter(adj => selectedIds.includes(adj.id));
        handleExportAdjustments(selected);
    };

    const toggleSelectAll = () => {
        const filteredIds = filteredAdjustments.map(adj => adj.id);
        const allFilteredSelected = filteredIds.length > 0 && filteredIds.every(id => selectedIds.includes(id));
        if (allFilteredSelected) {
            setSelectedIds(prev => prev.filter(id => !filteredIds.includes(id)));
        } else {
            setSelectedIds(prev => Array.from(new Set([...prev, ...filteredIds])));
        }
    };

    const columns = [
        {
            header: "",
            accessorKey: "id" as const,
            className: "w-10",
            render: (row: StockAdjustment) => (
                <input
                    type="checkbox"
                    checked={selectedIds.includes(row.id)}
                    onChange={(e) => {
                        if (e.target.checked) {
                            setSelectedIds(prev => [...prev, row.id]);
                        } else {
                            setSelectedIds(prev => prev.filter(id => id !== row.id));
                        }
                    }}
                    className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                />
            )
        },
        {
            header: "Date",
            render: (row: StockAdjustment) => new Date(row.adjustedAt).toLocaleDateString()
        },
        {
            header: "Product",
            render: (row: StockAdjustment) => (
                <div className="font-bold text-[var(--text-primary)]">{row.item.name}</div>
            )
        },
        {
            header: "Type",
            render: (row: StockAdjustment) => {
                const colors: Record<string, string> = {
                    ADDITION: 'bg-emerald-50 text-emerald-600',
                    SUBTRACTION: 'bg-red-50 text-red-600',
                    SET_ABSOLUTE: 'bg-blue-50 text-blue-600',
                    DAMAGE: 'bg-amber-50 text-amber-600',
                    RETURN: 'bg-purple-50 text-purple-600'
                };
                return (
                    <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase ${colors[row.type]}`}>
                        {row.type.replace('_', ' ')}
                    </span>
                );
            }
        },
        {
            header: "Quantity",
            render: (row: StockAdjustment) => (
                <span className="font-bold">
                    {row.type === 'ADDITION' ? '+' : row.type === 'SUBTRACTION' || row.type === 'DAMAGE' ? '-' : ''}
                    {row.quantity} {row.item.unit}
                </span>
            )
        },
        {
            header: "Reason",
            accessorKey: "reason" as const,
            render: (row: StockAdjustment) => <span className="text-sm text-[var(--text-secondary)]">{row.reason || '-'}</span>
        },
        {
            header: "Ref #",
            accessorKey: "referenceNo" as const,
            render: (row: StockAdjustment) => <span className="text-xs font-mono text-[var(--text-secondary)]">{row.referenceNo || '-'}</span>
        }
    ];

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between gap-4 items-start md:items-center">
                <div className="flex items-center gap-3 w-full">
                    <div className="relative flex-1 max-w-md w-full">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                        <input
                            type="text"
                            placeholder="Search adjustment history..."
                            className="w-full pl-12 pr-4 py-2 bg-[var(--bg-secondary)] border border-[var(--border-primary)] rounded-xl focus:ring-2 focus:ring-emerald-500/20 outline-none transition-all"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                    {filteredAdjustments.length > 0 && (
                        <button
                            onClick={toggleSelectAll}
                            className="text-xs font-bold text-emerald-600 hover:text-emerald-700 transition-colors whitespace-nowrap"
                        >
                            {filteredAdjustments.length > 0 && filteredAdjustments.every(adj => selectedIds.includes(adj.id)) ? 'DESELECT ALL' : 'SELECT ALL'}
                        </button>
                    )}
                </div>
                <div className="flex items-center gap-2">
                    {selectedIds.length > 0 && (
                        <Button
                            variant="outline"
                            onClick={handleExportSelected}
                            className="h-11 min-w-[170px] whitespace-nowrap border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                            leftIcon={<Upload size={16} />}
                        >
                            Export Selected
                        </Button>
                    )}
                    <Button
                        variant="fresh"
                        onClick={() => setShowAdd(true)}
                        className="h-11 min-w-[170px] whitespace-nowrap bg-emerald-600 hover:bg-emerald-700 text-white shadow-md"
                        leftIcon={<RotateCcw size={18} />}
                    >
                        New Adjustment
                    </Button>
                </div>
            </div>

            {loading ? (
                <div className="flex items-center justify-center p-20">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
                </div>
            ) : filteredAdjustments.length === 0 ? (
                <EmptyState
                    title={search ? "No matching history" : "No adjustments recorded"}
                    message={search ? "Try a different search term." : "Track manual stock updates, damages, or returns here."}
                />
            ) : (
                <GlassCard className="overflow-hidden border-none shadow-xl">
                    <GlassTable
                        variant="fresh"
                        data={filteredAdjustments}
                        columns={columns}
                    />
                </GlassCard>
            )}

            <PortalModal isOpen={showAdd} onClose={() => setShowAdd(false)}>
                <div className="w-full max-w-lg mx-auto">
                    <GlassCard variant="fresh" className="shadow-2xl border-none">
                        <div className="px-6 py-4 border-b border-[var(--border-primary)] flex justify-between items-center">
                            <h2 className="font-bold text-lg">Stock Adjustment</h2>
                            <button onClick={() => setShowAdd(false)} className="text-[var(--text-muted)] hover:text-red-500">
                                <X size={20} />
                            </button>
                        </div>

                        <div className="p-6 space-y-4">
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">Product</label>
                                <select
                                    className="w-full p-3 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-emerald-500/20"
                                    value={formData.itemId}
                                    onChange={e => setFormData({ ...formData, itemId: e.target.value })}
                                >
                                    <option value="">Select Product...</option>
                                    {products.map(p => (
                                        <option key={p.id} value={p.id}>{p.name} (Stock: {p.stock} {p.unit})</option>
                                    ))}
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">Adjustment Type</label>
                                    <select
                                        className="w-full p-3 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-emerald-500/20"
                                        value={formData.type}
                                        onChange={e => setFormData({ ...formData, type: e.target.value as any })}
                                    >
                                        <option value="ADDITION">Addition (+)</option>
                                        <option value="SUBTRACTION">Subtraction (-)</option>
                                        <option value="SET_ABSOLUTE">Set Absolute (=)</option>
                                        <option value="DAMAGE">Damage (-)</option>
                                        <option value="RETURN">Customer Return (+)</option>
                                    </select>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">Quantity</label>
                                    <input
                                        type="number"
                                        className="w-full p-3 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-emerald-500/20"
                                        placeholder="0.00"
                                        value={formData.quantity}
                                        onChange={e => setFormData({ ...formData, quantity: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">Reference #</label>
                                    <input
                                        type="text"
                                        className="w-full p-3 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-emerald-500/20"
                                        placeholder="Ref No."
                                        value={formData.referenceNo}
                                        onChange={e => setFormData({ ...formData, referenceNo: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">Date</label>
                                    <input
                                        type="date"
                                        className="w-full p-3 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-emerald-500/20"
                                        value={formData.adjustedAt}
                                        onChange={e => setFormData({ ...formData, adjustedAt: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">Reason / Remarks</label>
                                <textarea
                                    className="w-full p-3 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-emerald-500/20 h-24 resize-none"
                                    placeholder="Brief explanation for adjustment..."
                                    value={formData.reason}
                                    onChange={e => setFormData({ ...formData, reason: e.target.value })}
                                />
                            </div>
                        </div>

                        <div className="px-6 py-4 bg-[var(--bg-secondary)] border-t border-[var(--card-border)] flex justify-end gap-3">
                            <button
                                onClick={() => setShowAdd(false)}
                                className="px-4 py-2 text-sm font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                            >
                                Cancel
                            </button>
                            <Button
                                variant="primary"
                                onClick={handleSaveAdjustment}
                                leftIcon={isSubmitting ? undefined : <CheckCircle size={18} />}
                                disabled={isSubmitting}
                                loading={isSubmitting}
                            >
                                {isSubmitting ? 'Submitting...' : 'Submit Adjustment'}
                            </Button>
                        </div>
                    </GlassCard>
                </div>
            </PortalModal>
        </div>
    );
}
