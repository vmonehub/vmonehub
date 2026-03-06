'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowDownCircle, ArrowUpCircle, Filter, Search } from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import { GlassTable } from '@/components/ui/GlassTable';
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
    return date.toLocaleString('en-IN');
};

const formatQty = (value: unknown) =>
    Number(value || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

const formatMoney = (value: unknown) =>
    `₹ ${Number(value || 0).toLocaleString('en-IN', {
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
        return 'bg-emerald-100 text-emerald-700';
    }
    if (key === 'SALE' || key === 'PURCHASE_RETURN') {
        return 'bg-rose-100 text-rose-700';
    }
    if (key === 'ADJUSTMENT') {
        return 'bg-blue-100 text-blue-700';
    }
    return 'bg-slate-100 text-slate-700';
};

export default function InventoryFlowTab() {
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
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
        const token = localStorage.getItem('token');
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
            setItems(Array.isArray(payload) ? payload : []);
        } catch (error: any) {
            appNotify(String(error?.message || 'Failed to load items.'), 'error');
        } finally {
            setItemsLoading(false);
        }
    };

    const fetchHistory = async (filters: FlowFilters, nextPage: number) => {
        const token = localStorage.getItem('token');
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
        <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <GlassCard className="p-4">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Inward Qty</div>
                    <div className="mt-1 text-xl font-bold text-emerald-600">
                        {formatQty(summary?.totalIn || 0)}
                    </div>
                </GlassCard>
                <GlassCard className="p-4">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Outward Qty</div>
                    <div className="mt-1 text-xl font-bold text-rose-600">
                        {formatQty(summary?.totalOut || 0)}
                    </div>
                </GlassCard>
                <GlassCard className="p-4">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Net Movement</div>
                    <div className={`mt-1 text-xl font-bold ${netMovement >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {netMovement >= 0 ? '+' : ''}{formatQty(netMovement)}
                    </div>
                </GlassCard>
                <GlassCard className="p-4">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Records</div>
                    <div className="mt-1 text-xl font-bold text-[var(--text-primary)]">
                        {totalRecords}
                    </div>
                    {selectedItem && (
                        <div className="text-[10px] text-[var(--text-muted)] mt-1">
                            Current Stock: {formatQty(selectedItem.currentStock)} {selectedItem.unit || ''}
                        </div>
                    )}
                </GlassCard>
            </div>

            <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl p-3 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3">
                    <div className="relative md:col-span-2 xl:col-span-3">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={16} />
                        <input
                            value={draftFilters.search}
                            onChange={(e) => setDraftFilters((prev) => ({ ...prev, search: e.target.value }))}
                            placeholder="Search item, ref no, note..."
                            className="w-full pl-10 pr-3 py-2 rounded-lg bg-[var(--bg-secondary)] text-sm border border-[var(--card-border)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--primary)]"
                        />
                    </div>

                    <select
                        value={draftFilters.itemId}
                        onChange={(e) => setDraftFilters((prev) => ({ ...prev, itemId: e.target.value }))}
                        className="md:col-span-1 xl:col-span-3 px-3 py-2 rounded-lg bg-[var(--bg-secondary)] border border-[var(--card-border)] text-sm text-[var(--text-primary)]"
                        disabled={itemsLoading}
                    >
                        <option value="">All Materials</option>
                        {items.map((item) => (
                            <option key={item.id} value={item.id}>
                                {item.name}{item.sku ? ` (${item.sku})` : ''}
                            </option>
                        ))}
                    </select>

                    <select
                        value={draftFilters.source}
                        onChange={(e) => setDraftFilters((prev) => ({ ...prev, source: e.target.value }))}
                        className="md:col-span-1 xl:col-span-2 px-3 py-2 rounded-lg bg-[var(--bg-secondary)] border border-[var(--card-border)] text-sm text-[var(--text-primary)]"
                    >
                        <option value="ALL">All Sources</option>
                        <option value="PURCHASE">Purchase</option>
                        <option value="SALE">Sales</option>
                        <option value="SALES_RETURN">Sales Return</option>
                        <option value="PURCHASE_RETURN">Purchase Return</option>
                        <option value="INVOICE_CANCELLATION">Invoice Cancel</option>
                        <option value="ADJUSTMENT">Adjustment</option>
                    </select>

                    <input
                        type="date"
                        value={draftFilters.startDate}
                        onChange={(e) => setDraftFilters((prev) => ({ ...prev, startDate: e.target.value }))}
                        className="md:col-span-1 xl:col-span-2 px-3 py-2 rounded-lg bg-[var(--bg-secondary)] border border-[var(--card-border)] text-sm text-[var(--text-primary)]"
                    />
                    <input
                        type="date"
                        value={draftFilters.endDate}
                        onChange={(e) => setDraftFilters((prev) => ({ ...prev, endDate: e.target.value }))}
                        className="md:col-span-1 xl:col-span-2 px-3 py-2 rounded-lg bg-[var(--bg-secondary)] border border-[var(--card-border)] text-sm text-[var(--text-primary)]"
                    />
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2">
                    <Button variant="ghost" onClick={clearFilters}>Clear</Button>
                    <Button variant="fresh" leftIcon={<Filter size={15} />} onClick={applyFilters}>
                        Apply
                    </Button>
                </div>
            </div>

            {loading ? (
                <div className="flex items-center justify-center p-20">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[var(--primary)]" />
                </div>
            ) : rows.length === 0 ? (
                <EmptyState
                    title="No Stock Flow Records"
                    message="No purchase/sales/returns/adjustment movement found for the selected filters."
                />
            ) : (
                <GlassCard className="overflow-hidden border-none shadow-xl">
                    <GlassTable
                        variant="fresh"
                        data={rows}
                        columns={[
                            {
                                header: 'Date',
                                render: (row: any) => (
                                    <span className="text-xs text-[var(--text-secondary)]">{formatDate(row.date)}</span>
                                ),
                            },
                            {
                                header: 'Material',
                                render: (row: any) => (
                                    <div className="text-xs">
                                        <div className="font-bold text-[var(--text-primary)]">{row.itemName || '-'}</div>
                                        <div className="text-[var(--text-muted)] font-mono">{row.itemSku || '-'}</div>
                                    </div>
                                ),
                            },
                            {
                                header: 'Source',
                                render: (row: any) => (
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${sourceBadgeClass(row.source)}`}>
                                        {sourceLabel(row.source)}
                                    </span>
                                ),
                            },
                            {
                                header: 'Direction',
                                render: (row: any) => (
                                    <div className="flex items-center gap-1 text-xs font-bold">
                                        {row.direction === 'IN' ? (
                                            <>
                                                <ArrowDownCircle size={14} className="text-emerald-600" />
                                                <span className="text-emerald-600">In</span>
                                            </>
                                        ) : row.direction === 'OUT' ? (
                                            <>
                                                <ArrowUpCircle size={14} className="text-rose-600" />
                                                <span className="text-rose-600">Out</span>
                                            </>
                                        ) : (
                                            <span className="text-blue-600">Set</span>
                                        )}
                                    </div>
                                ),
                            },
                            {
                                header: 'Qty',
                                className: 'text-right',
                                render: (row: any) => (
                                    <div className="text-right text-xs font-semibold">
                                        {row.direction === 'SET' ? (
                                            <span className="text-blue-600">Set to {formatQty(row.setQuantity || 0)}</span>
                                        ) : (
                                            <span className={row.direction === 'IN' ? 'text-emerald-600' : 'text-rose-600'}>
                                                {row.direction === 'IN' ? '+' : '-'}{formatQty(row.quantity || 0)} {row.itemUnit || ''}
                                            </span>
                                        )}
                                    </div>
                                ),
                            },
                            {
                                header: 'Unit Price',
                                className: 'text-right',
                                render: (row: any) => (
                                    <span className="text-xs">{row.unitPrice ? formatMoney(row.unitPrice) : '-'}</span>
                                ),
                            },
                            {
                                header: 'Amount',
                                className: 'text-right',
                                render: (row: any) => (
                                    <span className="text-xs font-semibold text-[var(--text-primary)]">{row.amount ? formatMoney(row.amount) : '-'}</span>
                                ),
                            },
                            {
                                header: 'Reference',
                                render: (row: any) => (
                                    <div className="text-xs">
                                        <div className="font-mono font-bold text-[var(--text-primary)]">{row.referenceNo || '-'}</div>
                                        <div className="text-[var(--text-muted)]">{row.status || '-'}</div>
                                    </div>
                                ),
                            },
                            {
                                header: 'Party',
                                render: (row: any) => (
                                    <span className="text-xs text-[var(--text-secondary)]">{row.partyName || '-'}</span>
                                ),
                            },
                            {
                                header: 'Note',
                                render: (row: any) => (
                                    <span className="text-xs text-[var(--text-secondary)] max-w-[240px] inline-block truncate" title={row.note || '-'}>
                                        {row.note || '-'}
                                    </span>
                                ),
                            },
                        ]}
                    />
                </GlassCard>
            )}

            <div className="flex items-center justify-between">
                <div className="text-xs text-[var(--text-muted)]">
                    Page {page} of {totalPages}
                </div>
                <div className="flex items-center gap-2">
                    <Button
                        variant="ghost"
                        onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                        disabled={loading || page <= 1}
                    >
                        Previous
                    </Button>
                    <Button
                        variant="ghost"
                        onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                        disabled={loading || page >= totalPages}
                    >
                        Next
                    </Button>
                </div>
            </div>
        </div>
    );
}
