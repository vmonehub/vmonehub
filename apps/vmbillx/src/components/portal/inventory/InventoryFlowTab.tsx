'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowDownCircle, ArrowUpCircle, Filter, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/system-states/EmptyState';
import { appNotify } from '@/lib/appDialog';

type FlowFilters = {
    search: string;
    source: string;
    itemId: string;
    startDate: string;
    endDate: string;
};

const DEFAULT_FILTERS: FlowFilters = {
    search: '',
    source: 'ALL',
    itemId: '',
    startDate: '',
    endDate: '',
};

const formatDate = (value: unknown) => {
    const date = new Date(String(value || ''));
    if (Number.isNaN(date.getTime())) return '-';
    return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const formatQty = (value: unknown) =>
    Number(value || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

const formatMoney = (value: unknown) =>
    `₹${Number(value || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

const sourceLabel = (source: string) => {
    const key = String(source || '').toUpperCase();
    if (key === 'PURCHASE') return 'Purchase';
    if (key === 'SALE') return 'Sales';
    if (key === 'SALES_RETURN') return 'Sales Return';
    if (key === 'PURCHASE_RETURN') return 'Purchase Return';
    if (key === 'INVOICE_CANCELLATION') return 'Invoice Cancel';
    if (key === 'ADJUSTMENT') return 'Adjustment';
    return key || '-';
};

const sourceBadgeClass = (source: string) => {
    const key = String(source || '').toUpperCase();
    if (key === 'PURCHASE' || key === 'SALES_RETURN' || key === 'INVOICE_CANCELLATION') {
        return 'bg-teal-50 text-teal-700 border border-teal-200/60';
    }
    if (key === 'SALE' || key === 'PURCHASE_RETURN') {
        return 'bg-rose-50 text-rose-700 border border-rose-200/60';
    }
    if (key === 'ADJUSTMENT') {
        return 'bg-teal-50 text-teal-700 border border-teal-200/60';
    }
    return 'bg-gray-50 text-gray-700 border border-gray-200';
};

export default function InventoryFlowTab() {
    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
    const [loading, setLoading] = useState(true);
    const [itemsLoading, setItemsLoading] = useState(true);
    const [rows, setRows] = useState<any[]>([]);
    const [items, setItems] = useState<any[]>([]);
    const [summary, setSummary] = useState<any>(null);
    const [draftFilters, setDraftFilters] = useState<FlowFilters>(DEFAULT_FILTERS);
    const [appliedFilters, setAppliedFilters] = useState<FlowFilters>(DEFAULT_FILTERS);
    const [selectedItem, setSelectedItem] = useState<any>(null);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalRecords, setTotalRecords] = useState(0);
    const limit = 50;

    const fetchItems = async () => {
        const token = localStorage.getItem('token') || localStorage.getItem('vmbillx_token');
        if (!token) return;
        try {
            setItemsLoading(true);
            const res = await fetch(`${API_URL}/items`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) {
                throw new Error('Failed to load inventory items');
            }
            const payload = await res.json().catch(() => []);
            setItems(Array.isArray(payload) ? payload : (payload.items || []));
        } catch (error: any) {
            appNotify(String(error?.message || 'Failed to load items.'), 'error');
        } finally {
            setItemsLoading(false);
        }
    };

    const fetchHistory = async (filters: FlowFilters, nextPage: number) => {
        const token = localStorage.getItem('token') || localStorage.getItem('vmbillx_token');
        if (!token) return;

        const params = new URLSearchParams();
        params.set('page', String(nextPage));
        params.set('limit', String(limit));
        if (filters.search.trim()) params.set('search', filters.search.trim());
        if (filters.source !== 'ALL') params.set('source', filters.source);
        if (filters.itemId) params.set('itemId', filters.itemId);
        if (filters.startDate) params.set('startDate', filters.startDate);
        if (filters.endDate) params.set('endDate', filters.endDate);

        try {
            setLoading(true);
            const res = await fetch(`${API_URL}/items/stock-history?${params.toString()}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const payload = await res.json().catch(() => ({}));
            if (!res.ok) {
                const message = Array.isArray(payload?.message)
                    ? payload.message.join(', ')
                    : payload?.message || 'Failed to load inventory flow history.';
                throw new Error(message);
            }

            const list = Array.isArray(payload?.items) ? payload.items : [];
            setRows(list);
            setSummary(payload?.summary || null);
            setSelectedItem(payload?.selectedItem || null);
            setTotalPages(Number(payload?.pagination?.totalPages || 1));
            setTotalRecords(Number(payload?.pagination?.total || list.length));
        } catch (error: any) {
            appNotify(String(error?.message || 'Failed to load inventory flow history.'), 'error');
            setRows([]);
            setSummary(null);
            setSelectedItem(null);
            setTotalPages(1);
            setTotalRecords(0);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchItems();
    }, []);

    useEffect(() => {
        fetchHistory(appliedFilters, page);
    }, [appliedFilters, page]);

    const applyFilters = () => {
        setPage(1);
        setAppliedFilters({ ...draftFilters });
    };

    const clearFilters = () => {
        setPage(1);
        setDraftFilters(DEFAULT_FILTERS);
        setAppliedFilters(DEFAULT_FILTERS);
    };

    const netMovement = useMemo(
        () => Number(summary?.netMovement || 0),
        [summary],
    );

    return (
        <div className="space-y-4">
            {/* 1. KPI Cards */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Inward Stock Qty</span>
                    <span className="text-[20px] font-semibold text-teal-600 font-sans tabular-nums">
                        +{formatQty(summary?.totalIn || 0)}
                    </span>
                    <span className="text-[11px] text-gray-400">Purchases & Returns In</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Outward Stock Qty</span>
                    <span className="text-[20px] font-semibold text-rose-600 font-sans tabular-nums">
                        -{formatQty(summary?.totalOut || 0)}
                    </span>
                    <span className="text-[11px] text-gray-400">Sales & Dispatches</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Net Movement</span>
                    <span className={`text-[20px] font-semibold font-sans tabular-nums ${netMovement >= 0 ? 'text-teal-600' : 'text-rose-600'}`}>
                        {netMovement >= 0 ? '+' : ''}{formatQty(netMovement)}
                    </span>
                    <span className="text-[11px] text-gray-400">Period net change</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Total Movements</span>
                    <span className="text-[20px] font-semibold text-gray-900 font-sans tabular-nums">
                        {totalRecords}
                    </span>
                    <span className="text-[11px] text-gray-400">
                        {selectedItem ? `Item stock: ${formatQty(selectedItem.currentStock)}` : 'Recorded entries'}
                    </span>
                </div>
            </div>

            {/* 2. Filters Toolbar */}
            <div className="rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
                <div className="flex flex-col lg:flex-row lg:items-center gap-3 text-[12px]">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-1 gap-2">
                        <div className="relative sm:col-span-2 lg:w-64 lg:shrink-0">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                            <input
                                value={draftFilters.search}
                                onChange={(e) => setDraftFilters((prev) => ({ ...prev, search: e.target.value }))}
                                placeholder="Search item, ref no, note..."
                                className="w-full pl-9 pr-3 h-8 bg-gray-50/50 border border-gray-200 rounded-md text-[12px] text-gray-900 placeholder:text-gray-400 focus:bg-white focus:border-teal-500 outline-none transition-colors"
                            />
                        </div>

                        <select
                            value={draftFilters.itemId}
                            onChange={(e) => setDraftFilters((prev) => ({ ...prev, itemId: e.target.value }))}
                            className="sm:col-span-1 lg:flex-1 min-w-[120px] px-2.5 h-8 bg-white border border-gray-200 rounded-md text-[12px] text-gray-900 outline-none focus:border-teal-500"
                            disabled={itemsLoading}
                        >
                            <option value="">All Catalog Products</option>
                            {items.map((item) => (
                                <option key={item.id} value={item.id}>
                                    {item.name}{item.sku ? ` (${item.sku})` : ''}
                                </option>
                            ))}
                        </select>

                        <select
                            value={draftFilters.source}
                            onChange={(e) => setDraftFilters((prev) => ({ ...prev, source: e.target.value }))}
                            className="sm:col-span-1 lg:w-36 lg:shrink-0 px-2.5 h-8 bg-white border border-gray-200 rounded-md text-[12px] text-gray-900 outline-none focus:border-teal-500"
                        >
                            <option value="ALL">All Sources</option>
                            <option value="PURCHASE">Purchase In</option>
                            <option value="SALE">Sales Out</option>
                            <option value="SALES_RETURN">Sales Return</option>
                            <option value="PURCHASE_RETURN">Purchase Return</option>
                            <option value="INVOICE_CANCELLATION">Invoice Cancel</option>
                            <option value="ADJUSTMENT">Stock Adjustment</option>
                        </select>

                        <input
                            type="date"
                            value={draftFilters.startDate}
                            onChange={(e) => setDraftFilters((prev) => ({ ...prev, startDate: e.target.value }))}
                            className="sm:col-span-1 lg:w-32 lg:shrink-0 px-2.5 h-8 bg-white border border-gray-200 rounded-md text-[12px] text-gray-900 outline-none focus:border-teal-500 [color-scheme:light]"
                        />
                        <input
                            type="date"
                            value={draftFilters.endDate}
                            onChange={(e) => setDraftFilters((prev) => ({ ...prev, endDate: e.target.value }))}
                            className="sm:col-span-1 lg:w-32 lg:shrink-0 px-2.5 h-8 bg-white border border-gray-200 rounded-md text-[12px] text-gray-900 outline-none focus:border-teal-500 [color-scheme:light]"
                        />
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2 lg:pt-0 border-t lg:border-t-0 border-gray-100 lg:shrink-0">
                        <Button variant="outline" size="sm" className="h-7 text-[11px] px-3" onClick={clearFilters}>
                            Reset
                        </Button>
                        <Button variant="fresh" size="sm" className="h-7 !bg-teal-600 text-white hover:!bg-teal-700 text-[11px] px-3.5" leftIcon={<Filter size={12} />} onClick={applyFilters}>
                            Apply Filters
                        </Button>
                    </div>
                </div>
            </div>

            {/* 3. Table */}
            {loading ? (
                <div className="flex items-center justify-center p-16 rounded-lg border border-gray-200 bg-white">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600" />
                </div>
            ) : rows.length === 0 ? (
                <div className="p-8 rounded-lg border border-gray-200 bg-white">
                    <EmptyState
                        title="No stock movements found"
                        message="No purchases, sales, or adjustments matched your current filter criteria."
                    />
                </div>
            ) : (
                <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-gray-50/80 border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                                    <th className="px-3 py-2.5">Date</th>
                                    <th className="px-3 py-2.5">Product & SKU</th>
                                    <th className="px-3 py-2.5">Voucher Type</th>
                                    <th className="px-3 py-2.5">Flow</th>
                                    <th className="px-3 py-2.5 text-right">Movement Qty</th>
                                    <th className="px-3 py-2.5 text-right">Unit Rate</th>
                                    <th className="px-3 py-2.5 text-right">Total Amount</th>
                                    <th className="px-3 py-2.5">Reference #</th>
                                    <th className="px-3 py-2.5">Party / Customer</th>
                                    <th className="px-3 py-2.5">Notes</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 text-[12px] text-gray-700">
                                {rows.map((row) => (
                                    <tr key={row.id || Math.random()} className="h-10 hover:bg-gray-50/80 transition-colors">
                                        <td className="px-3 py-2 text-gray-500 tabular-nums">
                                            {formatDate(row.date)}
                                        </td>
                                        <td className="px-3 py-2 font-medium text-gray-900 max-w-[200px] truncate">
                                            <div>{row.itemName || '-'}</div>
                                            {row.itemSku && <div className="text-[10px] text-gray-400 font-mono">{row.itemSku}</div>}
                                        </td>
                                        <td className="px-3 py-2">
                                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${sourceBadgeClass(row.source)}`}>
                                                {sourceLabel(row.source)}
                                            </span>
                                        </td>
                                        <td className="px-3 py-2">
                                            {row.direction === 'IN' ? (
                                                <span className="inline-flex items-center gap-1 font-semibold text-teal-600 text-[11px]">
                                                    <ArrowDownCircle size={13} /> In
                                                </span>
                                            ) : row.direction === 'OUT' ? (
                                                <span className="inline-flex items-center gap-1 font-semibold text-rose-600 text-[11px]">
                                                    <ArrowUpCircle size={13} /> Out
                                                </span>
                                            ) : (
                                                <span className="font-semibold text-teal-600 text-[11px]">Set</span>
                                            )}
                                        </td>
                                        <td className="px-3 py-2 text-right font-semibold tabular-nums">
                                            {row.direction === 'SET' ? (
                                                <span className="text-teal-600">{formatQty(row.setQuantity || 0)}</span>
                                            ) : (
                                                <span className={row.direction === 'IN' ? 'text-teal-600' : 'text-rose-600'}>
                                                    {row.direction === 'IN' ? '+' : '-'}{formatQty(row.quantity || 0)} <span className="text-[10px] text-gray-400 uppercase font-normal">{row.itemUnit || ''}</span>
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-3 py-2 text-right text-gray-600 tabular-nums">
                                            {row.unitPrice ? formatMoney(row.unitPrice) : '-'}
                                        </td>
                                        <td className="px-3 py-2 text-right font-medium text-gray-900 tabular-nums">
                                            {row.amount ? formatMoney(row.amount) : '-'}
                                        </td>
                                        <td className="px-3 py-2 font-mono text-[11px] text-gray-600">
                                            {row.referenceNo || '-'}
                                        </td>
                                        <td className="px-3 py-2 text-gray-700 max-w-[160px] truncate">
                                            {row.partyName || '-'}
                                        </td>
                                        <td className="px-3 py-2 text-gray-500 text-[11px] max-w-[180px] truncate" title={row.note || ''}>
                                            {row.note || '-'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    <div className="flex items-center justify-between px-4 py-3 bg-white border-t border-gray-200 text-[12px] text-gray-500">
                        <span>
                            Page {page} of {Math.max(1, totalPages)} ({totalRecords} records)
                        </span>
                        <div className="flex items-center gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                className="h-7 text-[11px] px-2.5"
                                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                                disabled={loading || page <= 1}
                                leftIcon={<ChevronLeft size={13} />}
                            >
                                Previous
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                className="h-7 text-[11px] px-2.5"
                                onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                                disabled={loading || page >= totalPages}
                                rightIcon={<ChevronRight size={13} />}
                            >
                                Next
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
