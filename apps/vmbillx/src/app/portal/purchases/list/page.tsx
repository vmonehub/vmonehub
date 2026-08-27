'use client';
import { usePurchases } from '@/context/PurchaseContext';
import type { PurchaseInvoice } from '@/context/PurchaseContext';
import { Button } from '@/components/ui/Button';
import { GlassTable } from '@/components/ui/GlassTable';
import { PortalModal } from '@/components/ui/PortalModal';
import { EmptyState } from '@/components/system-states/EmptyState';
import { Plus, Search, Filter, Calendar, Download, MoreVertical, Eye, FileText, Wallet, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTenantCapabilities } from '@/context/TenantCapabilitiesContext';
import { ModuleLockedState } from '@/components/system-states/ModuleLockedState';

import { RecordPaymentModal } from '@/components/purchases/RecordPaymentModal';
import { IssuePurchaseDebitNoteModal } from '@/components/purchases/modals/IssuePurchaseDebitNoteModal';
import { getAuthClaimsFromStorage } from '@/lib/auth/token';

type FeedbackType = 'success' | 'error' | 'info';
type BulkConfirmAction = 'MARK_PAID' | 'DELETE';

export default function PurchaseDashboard() {
    const { purchases, loading, stats, deletePurchase, advancedInsights, updatePurchase } = usePurchases();
    const { hasCapability, loadingCapabilities } = useTenantCapabilities();
    const router = useRouter();
    const canUsePurchases = hasCapability('purchases_basic');
    const canUsePurchasesAdvanced = hasCapability('purchases_advanced');
    const isCAAccount = getAuthClaimsFromStorage()?.role === 'TENANT_CA';
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState<'ALL' | 'DRAFT' | 'UNPAID' | 'PARTIAL' | 'PAID' | 'OVERDUE'>('ALL');
    const [dateRange, setDateRange] = useState({ from: '', to: '' });
    const [showFilterPanel, setShowFilterPanel] = useState(false);
    const [showDatePanel, setShowDatePanel] = useState(false);
    const [extraFilters, setExtraFilters] = useState({
        overdueOnly: false,
        withBalanceOnly: false,
        minAmount: '',
        maxAmount: '',
    });
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [selectedPurchase, setSelectedPurchase] = useState<PurchaseInvoice | null>(null);
    const [openActionMenuId, setOpenActionMenuId] = useState<string | null>(null);
    const [showBulkActionsMenu, setShowBulkActionsMenu] = useState(false);
    const [bulkActionLoading, setBulkActionLoading] = useState<'MARK_PAID' | 'DELETE' | null>(null);
    const [bulkConfirmAction, setBulkConfirmAction] = useState<BulkConfirmAction | null>(null);
    const [actionFeedback, setActionFeedback] = useState<{ type: FeedbackType; message: string } | null>(null);
    const [rowDeleteTarget, setRowDeleteTarget] = useState<{ id: string; invoiceNo: string } | null>(null);
    const [rowDeleteLoading, setRowDeleteLoading] = useState(false);
    const [paymentModalData, setPaymentModalData] = useState<{ id: string; balance: number } | null>(null);
    const [showDebitNoteModal, setShowDebitNoteModal] = useState(false);
    const [debitNotePurchase, setDebitNotePurchase] = useState<PurchaseInvoice | null>(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);
    const statusFilters: Array<'ALL' | 'DRAFT' | 'UNPAID' | 'PARTIAL' | 'PAID'> = ['ALL', 'DRAFT', 'UNPAID', 'PARTIAL', 'PAID'];

    useEffect(() => {
        if (!openActionMenuId && !showBulkActionsMenu) return;
        const handleOutsideClick = (event: MouseEvent) => {
            const target = event.target as HTMLElement | null;
            if (!target) return;
            const clickedInsideMenu = target.closest('[data-purchase-action-menu]');
            const clickedTrigger = target.closest('[data-purchase-action-trigger]');
            const clickedInsideBulkMenu = target.closest('[data-bulk-actions-menu]');
            const clickedBulkTrigger = target.closest('[data-bulk-actions-trigger]');
            if (!clickedInsideMenu && !clickedTrigger) {
                setOpenActionMenuId(null);
            }
            if (!clickedInsideBulkMenu && !clickedBulkTrigger) {
                setShowBulkActionsMenu(false);
            }
        };
        document.addEventListener('mousedown', handleOutsideClick);
        return () => document.removeEventListener('mousedown', handleOutsideClick);
    }, [openActionMenuId, showBulkActionsMenu]);

    const formatCurrency = (val: number) =>
        `₹ ${val.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const startDate = dateRange.from ? new Date(`${dateRange.from}T00:00:00`) : null;
    const endDate = dateRange.to ? new Date(`${dateRange.to}T23:59:59`) : null;
    const minAmount = Number(extraFilters.minAmount || 0);
    const maxAmount = Number(extraFilters.maxAmount || 0);
    const hasMinAmount = extraFilters.minAmount.trim() !== '' && Number.isFinite(minAmount);
    const hasMaxAmount = extraFilters.maxAmount.trim() !== '' && Number.isFinite(maxAmount);

    const isOverdue = (purchase: PurchaseInvoice) => {
        const outstanding = Number(purchase.totalAmount || 0) - Number(purchase.paidAmount || 0);
        const dueDate = new Date(purchase.dueDate);
        dueDate.setHours(0, 0, 0, 0);
        return outstanding > 0 && dueDate < today;
    };

    const filtered = purchases.filter((purchase) => {
        const supplierName = String(purchase.supplierName || '').toLowerCase();
        const invoiceNo = String(purchase.invoiceNo || '').toLowerCase();
        const searchTerm = search.trim().toLowerCase();
        const matchesSearch =
            searchTerm.length === 0 ||
            supplierName.includes(searchTerm) ||
            invoiceNo.includes(searchTerm);

        const matchesStatus =
            filter === 'ALL'
                ? true
                : filter === 'OVERDUE'
                    ? isOverdue(purchase)
                    : purchase.status === filter;

        const purchaseDate = new Date(purchase.date);
        const matchesDateRange =
            (!startDate || purchaseDate >= startDate) &&
            (!endDate || purchaseDate <= endDate);

        const outstanding = Number(purchase.totalAmount || 0) - Number(purchase.paidAmount || 0);
        const matchesOverdueOnly = !extraFilters.overdueOnly || isOverdue(purchase);
        const matchesWithBalanceOnly = !extraFilters.withBalanceOnly || outstanding > 0;
        const matchesMinAmount = !hasMinAmount || Number(purchase.totalAmount || 0) >= minAmount;
        const matchesMaxAmount = !hasMaxAmount || Number(purchase.totalAmount || 0) <= maxAmount;

        return (
            matchesSearch &&
            matchesStatus &&
            matchesDateRange &&
            matchesOverdueOnly &&
            matchesWithBalanceOnly &&
            matchesMinAmount &&
            matchesMaxAmount
        );
    }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const totalPages = Math.ceil(filtered.length / pageSize);
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const paginatedData = filtered.slice(startIndex, endIndex);

    useEffect(() => {
        setCurrentPage(1);
    }, [search, filter, dateRange, extraFilters]);

    useEffect(() => {
        setSelectedIds((prev) => {
            const next = prev.filter((id) => filtered.some((purchase) => purchase.id === id));
            if (next.length === prev.length && next.every((id, idx) => id === prev[idx])) {
                return prev;
            }
            return next;
        });
    }, [filtered]);

    useEffect(() => {
        if (selectedIds.length === 0 && showBulkActionsMenu) {
            setShowBulkActionsMenu(false);
        }
    }, [selectedIds, showBulkActionsMenu]);

    useEffect(() => {
        if (!actionFeedback) return;
        const timer = window.setTimeout(() => setActionFeedback(null), 2600);
        return () => window.clearTimeout(timer);
    }, [actionFeedback]);

    const escapeCsv = (value: unknown) => {
        const str = String(value ?? '');
        return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
    };

    const showFeedback = (message: string, type: FeedbackType = 'info') => {
        setActionFeedback({ message, type });
    };

    const handleDownloadPurchases = (dataset = filtered, fileName = 'purchase_ledger.csv') => {
        if (dataset.length === 0) {
            showFeedback('No rows available to download.', 'info');
            return false;
        }
        const headers = [
            'Invoice No',
            'Supplier',
            'Supplier GSTIN',
            'Date',
            'Due Date',
            'Status',
            'Total Amount',
            'Paid Amount',
            'Balance Due',
            'Tax Amount',
        ];
        const rows = dataset.map((purchase) => {
            const totalAmount = Number(purchase.totalAmount || 0);
            const paidAmount = Number(purchase.paidAmount || 0);
            const balance = totalAmount - paidAmount;
            return [
                escapeCsv(purchase.invoiceNo),
                escapeCsv(purchase.supplierName),
                escapeCsv(purchase.supplierGstin || ''),
                new Date(purchase.date).toLocaleDateString('en-IN'),
                new Date(purchase.dueDate).toLocaleDateString('en-IN'),
                escapeCsv(purchase.status),
                totalAmount.toFixed(2),
                paidAmount.toFixed(2),
                balance.toFixed(2),
                Number(purchase.taxAmount || 0).toFixed(2),
            ];
        });

        const csv = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', fileName);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        showFeedback(`Downloaded ${dataset.length} bill(s).`, 'success');
        return true;
    };

    const toggleSelectAll = () => {
        const filteredIds = filtered.map((purchase) => purchase.id);
        const allFilteredSelected = filteredIds.length > 0 && filteredIds.every((id) => selectedIds.includes(id));
        if (allFilteredSelected) {
            setSelectedIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
            return;
        }
        setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    };

    const allFilteredSelected =
        filtered.length > 0 && filtered.every((purchase) => selectedIds.includes(purchase.id));
    const hasActiveExtraFilters =
        extraFilters.overdueOnly ||
        extraFilters.withBalanceOnly ||
        extraFilters.minAmount.trim() !== '' ||
        extraFilters.maxAmount.trim() !== '';
    const hasActiveDateRange = dateRange.from !== '' || dateRange.to !== '';
    const selectedPurchases = purchases.filter((purchase) => selectedIds.includes(purchase.id));
    const selectedOutstandingPurchases = selectedPurchases.filter((purchase) => purchase.status !== 'PAID');
    const bulkConfirmConfig =
        bulkConfirmAction === 'MARK_PAID'
            ? {
                title: 'Confirm Mark as Paid',
                description: `Mark ${selectedOutstandingPurchases.length} selected bill(s) as paid?`,
                confirmLabel: 'Mark as Paid',
            }
            : bulkConfirmAction === 'DELETE'
                ? {
                    title: 'Confirm Delete',
                    description: `Delete ${selectedPurchases.length} selected bill(s)? This cannot be undone.`,
                    confirmLabel: 'Delete Bills',
                }
                : null;

    const handleBulkDownload = () => {
        if (selectedIds.length === 0) {
            showFeedback('Select at least one bill to use bulk actions.', 'error');
            return;
        }
        const didDownload = handleDownloadPurchases(selectedPurchases, 'selected_purchase_bills.csv');
        if (didDownload) {
            setShowBulkActionsMenu(false);
        }
    };

    const handleBulkMarkPaid = () => {
        if (selectedOutstandingPurchases.length === 0) {
            showFeedback('All selected bills are already paid.', 'info');
            return;
        }
        setShowBulkActionsMenu(false);
        setBulkConfirmAction('MARK_PAID');
    };

    const handleBulkDelete = () => {
        if (selectedPurchases.length === 0) {
            showFeedback('Select at least one bill to delete.', 'error');
            return;
        }
        setShowBulkActionsMenu(false);
        setBulkConfirmAction('DELETE');
    };

    const executeBulkConfirmAction = async () => {
        if (!bulkConfirmAction) return;
        if (bulkConfirmAction === 'MARK_PAID') {
            if (selectedOutstandingPurchases.length === 0) {
                showFeedback('No unpaid selected bills found.', 'info');
                setBulkConfirmAction(null);
                return;
            }

            setBulkActionLoading('MARK_PAID');
            try {
                const results = await Promise.all(
                    selectedOutstandingPurchases.map((purchase) =>
                        updatePurchase(purchase.id, {
                            paidAmount: Number(purchase.totalAmount || 0),
                            status: 'PAID',
                        }),
                    ),
                );
                const successfulIds = selectedOutstandingPurchases
                    .filter((_, idx) => results[idx])
                    .map((purchase) => purchase.id);
                const successCount = successfulIds.length;
                if (successCount > 0) {
                    setSelectedIds((prev) => prev.filter((id) => !successfulIds.includes(id)));
                }
                if (successCount === 0) {
                    showFeedback('Unable to update selected bills.', 'error');
                } else if (successCount < selectedOutstandingPurchases.length) {
                    showFeedback(`Marked ${successCount} of ${selectedOutstandingPurchases.length} bill(s) as paid.`, 'info');
                } else {
                    showFeedback(`Marked ${successCount} bill(s) as paid.`, 'success');
                }
                setShowBulkActionsMenu(false);
                setBulkConfirmAction(null);
            } finally {
                setBulkActionLoading(null);
            }
            return;
        }

        if (selectedPurchases.length === 0) {
            showFeedback('No selected bills available to delete.', 'info');
            setBulkConfirmAction(null);
            return;
        }

        setBulkActionLoading('DELETE');
        try {
            const results = await Promise.all(selectedPurchases.map((purchase) => deletePurchase(purchase.id)));
            const successfulIds = selectedPurchases
                .filter((_, idx) => results[idx])
                .map((purchase) => purchase.id);
            const successCount = successfulIds.length;
            if (successCount > 0) {
                setSelectedIds((prev) => prev.filter((id) => !successfulIds.includes(id)));
            }
            if (successCount === 0) {
                showFeedback('Unable to delete selected bills.', 'error');
            } else if (successCount < selectedPurchases.length) {
                showFeedback(`Deleted ${successCount} of ${selectedPurchases.length} bill(s).`, 'info');
            } else {
                showFeedback(`Deleted ${successCount} bill(s).`, 'success');
            }
            setShowBulkActionsMenu(false);
            setBulkConfirmAction(null);
        } finally {
            setBulkActionLoading(null);
        }
    };

    const executeRowDelete = async () => {
        if (!rowDeleteTarget) return;
        setRowDeleteLoading(true);
        try {
            const ok = await deletePurchase(rowDeleteTarget.id);
            if (ok) {
                setSelectedIds((prev) => prev.filter((id) => id !== rowDeleteTarget.id));
                showFeedback(`Deleted invoice ${rowDeleteTarget.invoiceNo}.`, 'success');
                setRowDeleteTarget(null);
                return;
            }
            showFeedback(`Unable to delete invoice ${rowDeleteTarget.invoiceNo}.`, 'error');
        } finally {
            setRowDeleteLoading(false);
        }
    };

    if (!loadingCapabilities && !canUsePurchases) {
        return (
            <ModuleLockedState
                moduleName="Purchases"
                reason="Your plan does not include purchases management. Upgrade to continue."
            />
        );
    }

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-base font-black text-foreground">Purchase Ledger</h1>
                    <p className="text-sm text-muted">Tracking all procurement & supplier liabilities</p>
                </div>
                {!isCAAccount && (
                    <Link href="/portal/purchases/new">
                        <Button variant="cosmos" leftIcon={<Plus size={18} />}>Add New Bill</Button>
                    </Link>
                )}
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="p-6 flex flex-col gap-2 relative overflow-auto bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl shadow-sm">
                    <div className="flex justify-between items-center">
                        <span className="text-xs font-bold text-muted uppercase tracking-wider">Total Accounts Payable</span>
                        <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center"
                            style={{ backgroundColor: 'var(--dashboard-accent-soft)', color: 'var(--primary)' }}
                        >
                            <Wallet size={20} />
                        </div>
                    </div>
                    <div className="text-2xl font-black text-foreground">
                        {formatCurrency(stats.totalPayable)}
                    </div>
                    <div className="text-[11px] font-bold text-[var(--primary)] flex items-center gap-1">
                        <span>↑ 12%</span>
                        <span className="text-muted font-normal">from last month</span>
                    </div>
                </div>

                <div className="p-6 flex flex-col gap-2 border-red-500/20 bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl shadow-sm">
                    <div className="flex justify-between items-center">
                        <span className="text-xs font-bold text-danger uppercase tracking-wider">Overdue Amount</span>
                        <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center text-danger">
                            <Calendar size={20} />
                        </div>
                    </div>
                    <div className="text-2xl font-black text-danger">
                        {formatCurrency(stats.overdueAmount)}
                    </div>
                    <div className="text-[11px] font-bold text-rose-500">
                        ⚠️ High Risk: requires immediate action
                    </div>
                </div>

                <div className="p-6 flex flex-col gap-2 bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl shadow-sm">
                    <div className="flex justify-between items-center">
                        <span className="text-xs font-bold text-amber-500 uppercase tracking-wider">Bills Due This Week</span>
                        <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500">
                            <FileText size={20} />
                        </div>
                    </div>
                    <div className="text-2xl font-black text-foreground">
                        {stats.billsDueThisWeek} Bills
                    </div>
                    <div className="text-[11px] font-bold text-amber-500">
                        Upcoming next 7 calendar days
                    </div>
                </div>
            </div>

            {canUsePurchasesAdvanced && (
                <div className="p-5 bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl shadow-sm">
                    <div className="flex items-center justify-between mb-3">
                        <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">Advanced Purchases Insights</h3>
                        <span className="text-xs font-semibold px-2 py-1 rounded bg-emerald-500/10 text-success">Enabled</span>
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                        <div className="rounded-lg border border-border p-4">
                            <p className="text-xs text-muted">Total Purchase Value</p>
                            <p className="text-2xl font-black text-foreground mt-1">
                                {formatCurrency(advancedInsights?.summary?.totalPurchaseValue || 0)}
                            </p>
                        </div>
                        <div className="rounded-lg border border-border p-4">
                            <p className="text-xs text-muted">Top Supplier (6 months)</p>
                            <p className="text-sm font-bold text-foreground mt-1">
                                {advancedInsights?.topSuppliers?.[0]?.supplierName || 'No data'}
                            </p>
                            <p className="text-xs text-muted mt-1">
                                {formatCurrency(advancedInsights?.topSuppliers?.[0]?.totalAmount || 0)}
                            </p>
                        </div>
                        <div className="rounded-lg border border-border p-4">
                            <p className="text-xs text-muted">Recent Trend (6 months)</p>
                            <p className="text-sm font-bold text-foreground mt-1">
                                {advancedInsights?.monthlyTrend?.length
                                    ? `${advancedInsights.monthlyTrend.length} month points`
                                    : 'No trend data'}
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {/* Filter Bar */}
            <div className="bg-[var(--card-bg)] p-3 rounded-xl border border-[var(--card-border)] flex flex-wrap items-center justify-between gap-4 shadow-sm w-full">
                <div className="flex flex-wrap p-1 bg-[var(--bg-secondary)] rounded-lg border border-[var(--card-border)] w-full sm:w-auto">
                    {statusFilters.map((f) => (
                        <button
                            key={f}
                            onClick={() => setFilter(f)}
                            className={`px-2.5 py-1.5 rounded-md text-[10px] font-black uppercase tracking-[0.12em] transition-all whitespace-nowrap ${filter === f ? 'bg-[var(--primary)] text-white shadow-sm' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]'}`}
                        >
                            {f === 'ALL' ? 'All Bills' : f.charAt(0) + f.slice(1).toLowerCase()}
                        </button>
                    ))}
                </div>

                <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
                    <div className="relative flex-1 sm:flex-none">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={16} />
                        <input
                            type="text"
                            placeholder="Search supplier or invoice #"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="pl-10 pr-3 h-[42px] bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl text-sm font-medium outline-none focus:ring-4 focus:ring-[var(--primary)]/10 focus:border-[var(--primary)] text-[var(--text-primary)] w-64 shadow-sm transition-all"
                        />
                    </div>
                    <Button
                        variant="ghost"
                        className={`border border-[var(--card-border)] text-[var(--text-primary)] h-[42px] px-4 rounded-xl text-xs font-bold shadow-sm ${hasActiveExtraFilters || showFilterPanel ? 'bg-[var(--primary)]/10' : 'bg-[var(--card-bg)] hover:bg-[var(--bg-secondary)]'}`}
                        leftIcon={<Filter size={16} />}
                        onClick={() => {
                            setShowFilterPanel((prev) => !prev);
                            setShowDatePanel(false);
                        }}
                    >
                        Filters
                    </Button>
                    <Button
                        variant="ghost"
                        className={`border border-[var(--card-border)] text-[var(--text-primary)] h-[42px] px-4 rounded-xl text-xs font-bold shadow-sm ${hasActiveDateRange || showDatePanel ? 'bg-[var(--primary)]/10' : 'bg-[var(--card-bg)] hover:bg-[var(--bg-secondary)]'}`}
                        leftIcon={<Calendar size={16} />}
                        onClick={() => {
                            setShowDatePanel((prev) => !prev);
                            setShowFilterPanel(false);
                        }}
                    >
                        Date Range
                    </Button>
                    <Button
                        variant="ghost"
                        className="p-2"
                        onClick={() => handleDownloadPurchases(filtered)}
                        title="Download CSV"
                    >
                        <Download size={18} />
                    </Button>
                    {!isCAAccount && (
                        <div className="relative">
                            <Button
                                variant="cosmos"
                                className="h-[42px] px-5 rounded-xl shadow-sm bg-[var(--primary)] text-white text-xs font-bold"
                                onClick={() => setShowBulkActionsMenu((prev) => !prev)}
                                disabled={selectedIds.length === 0 || bulkActionLoading !== null || bulkConfirmAction !== null}
                                rightIcon={<ChevronDown size={16} />}
                                data-bulk-actions-trigger="true"
                            >
                                {bulkActionLoading ? 'Processing...' : `Bulk Actions (${selectedIds.length})`}
                            </Button>
                            {showBulkActionsMenu && (
                                <div
                                    data-bulk-actions-menu="true"
                                    className="absolute right-0 top-full mt-2 min-w-[240px] rounded-lg border border-border bg-background shadow-xl z-30 p-1"
                                >
                                    <button
                                        type="button"
                                        className="w-full text-left px-3 py-2 text-sm text-foreground hover:bg-surface rounded"
                                        onClick={handleBulkDownload}
                                    >
                                        Download selected ({selectedIds.length})
                                    </button>
                                    <button
                                        type="button"
                                        className="w-full text-left px-3 py-2 text-sm text-success hover:bg-success/10 rounded disabled:opacity-50"
                                        onClick={handleBulkMarkPaid}
                                        disabled={bulkActionLoading !== null || selectedOutstandingPurchases.length === 0}
                                    >
                                        Mark as paid ({selectedOutstandingPurchases.length})
                                    </button>
                                    <button
                                        type="button"
                                        className="w-full text-left px-3 py-2 text-sm text-danger hover:bg-red-500/10 rounded disabled:opacity-50"
                                        onClick={handleBulkDelete}
                                        disabled={bulkActionLoading !== null}
                                    >
                                        Delete selected ({selectedIds.length})
                                    </button>
                                    <button
                                        type="button"
                                        className="w-full text-left px-3 py-2 text-sm text-muted hover:bg-surface rounded"
                                        onClick={() => {
                                            setSelectedIds([]);
                                            setShowBulkActionsMenu(false);
                                        }}
                                    >
                                        Clear selection
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {selectedIds.length > 0 && (
                <div className="text-xs text-muted flex items-center justify-between px-1">
                    <span>{selectedIds.length} bill(s) selected</span>
                    <button
                        type="button"
                        className="text-primary hover:underline"
                        onClick={() => setSelectedIds([])}
                    >
                        Clear selection
                    </button>
                </div>
            )}

            {actionFeedback && (
                <div className="fixed top-20 right-4 z-[60]">
                    <div className={`rounded-lg border px-4 py-3 text-sm shadow-xl ${actionFeedback.type === 'success'
                        ? 'bg-success/10 text-emerald-700 border-emerald-200'
                        : actionFeedback.type === 'error'
                            ? 'bg-danger/10 text-red-700 border-red-200'
                            : 'bg-[var(--dashboard-accent-soft)] text-foreground border-[var(--dashboard-accent-border)]'
                        }`}>
                        {actionFeedback.message}
                    </div>
                </div>
            )}

            {showFilterPanel && (
                <div className="p-4 border border-border bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl shadow-sm">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <label className="flex items-center gap-2 text-sm text-muted">
                            <input
                                type="checkbox"
                                checked={extraFilters.overdueOnly}
                                onChange={(e) => setExtraFilters((prev) => ({ ...prev, overdueOnly: e.target.checked }))}
                                className="rounded"
                            />
                            Overdue only
                        </label>
                        <label className="flex items-center gap-2 text-sm text-muted">
                            <input
                                type="checkbox"
                                checked={extraFilters.withBalanceOnly}
                                onChange={(e) => setExtraFilters((prev) => ({ ...prev, withBalanceOnly: e.target.checked }))}
                                className="rounded"
                            />
                            With balance only
                        </label>
                        <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={extraFilters.minAmount}
                            onChange={(e) => setExtraFilters((prev) => ({ ...prev, minAmount: e.target.value }))}
                            placeholder="Min amount"
                            className="px-3 py-2 bg-surface border border-border rounded-lg text-sm outline-none focus:ring-4 focus:ring-[var(--primary)]/10 focus:border-[var(--primary)]"
                        />
                        <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={extraFilters.maxAmount}
                            onChange={(e) => setExtraFilters((prev) => ({ ...prev, maxAmount: e.target.value }))}
                            placeholder="Max amount"
                            className="px-3 py-2 bg-surface border border-border rounded-lg text-sm outline-none focus:ring-4 focus:ring-[var(--primary)]/10 focus:border-[var(--primary)]"
                        />
                    </div>
                    <div className="mt-3 flex justify-end">
                        <Button
                            variant="ghost"
                            onClick={() =>
                                setExtraFilters({
                                    overdueOnly: false,
                                    withBalanceOnly: false,
                                    minAmount: '',
                                    maxAmount: '',
                                })
                            }
                        >
                            Clear Filters
                        </Button>
                    </div>
                </div>
            )}

            {showDatePanel && (
                <div className="p-4 border border-border bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl shadow-sm">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <select
                            defaultValue="CUSTOM"
                            className="px-3 py-2 bg-surface border border-border rounded-lg text-sm outline-none focus:ring-4 focus:ring-[var(--primary)]/10 focus:border-[var(--primary)] text-foreground"
                            onChange={(e) => {
                                const val = e.target.value;
                                let from = '';
                                let to = '';
                                const today = new Date();
                                const format = (d: Date) => {
                                    const offset = d.getTimezoneOffset() * 60000;
                                    return new Date(d.getTime() - offset).toISOString().split('T')[0];
                                };

                                if (val === 'TODAY') {
                                    from = format(today);
                                    to = format(today);
                                } else if (val === 'ONE_WEEK') {
                                    const last7 = new Date(today);
                                    last7.setDate(today.getDate() - 7);
                                    from = format(last7);
                                    to = format(today);
                                } else if (val === 'LAST_WEEK') {
                                    const lastWeekStart = new Date(today);
                                    lastWeekStart.setDate(today.getDate() - today.getDay() - 7);
                                    const lastWeekEnd = new Date(lastWeekStart);
                                    lastWeekEnd.setDate(lastWeekStart.getDate() + 6);
                                    from = format(lastWeekStart);
                                    to = format(lastWeekEnd);
                                }

                                setDateRange({ from, to });
                            }}
                        >
                            <option value="CUSTOM">Date Filter</option>
                            <option value="TODAY">Today</option>
                            <option value="ONE_WEEK">Last 7 Days</option>
                            <option value="LAST_WEEK">Last Week</option>
                            <option value="CUSTOM">Custom Dates</option>
                        </select>
                        <input
                            type="date"
                            value={dateRange.from || ''}
                            onChange={(e) => setDateRange((prev) => ({ ...prev, from: e.target.value }))}
                            className="px-3 py-2 bg-surface border border-border rounded-lg text-sm outline-none focus:ring-4 focus:ring-[var(--primary)]/10 focus:border-[var(--primary)] text-foreground"
                        />
                        <input
                            type="date"
                            value={dateRange.to || ''}
                            onChange={(e) => setDateRange((prev) => ({ ...prev, to: e.target.value }))}
                            className="px-3 py-2 bg-surface border border-border rounded-lg text-sm outline-none focus:ring-4 focus:ring-[var(--primary)]/10 focus:border-[var(--primary)] text-foreground"
                        />
                    </div>
                    <div className="mt-3 flex justify-end">
                        <Button variant="ghost" onClick={() => setDateRange({ from: '', to: '' })}>
                            Clear Date Range
                        </Button>
                    </div>
                </div>
            )}

            {/* Table */}
            <div className="border-border overflow-visible bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl shadow-sm">
                {loading ? (
                    <div className="h-64 flex items-center justify-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="p-20">
                        <EmptyState
                            title="No Purchase Invoices Found"
                            message="Record your incoming bills from suppliers."
                            action={<Link href="/portal/purchases/new"><Button variant="cosmos" leftIcon={<Plus size={18} />}>Record First Bill</Button></Link>}
                        />
                    </div>
                ) : (
                    <GlassTable
                        data={paginatedData}
                        columns={[
                            {
                                header: (
                                    <input
                                        type="checkbox"
                                        className="rounded"
                                        checked={allFilteredSelected}
                                        onChange={toggleSelectAll}
                                        aria-label="Select all visible purchase bills"
                                    />
                                ),
                                render: (row) => (
                                    <input
                                        type="checkbox"
                                        className="rounded"
                                        checked={selectedIds.includes(row.id)}
                                        onChange={(e) => {
                                            if (e.target.checked) {
                                                setSelectedIds((prev) => Array.from(new Set([...prev, row.id])));
                                                return;
                                            }
                                            setSelectedIds((prev) => prev.filter((id) => id !== row.id));
                                        }}
                                        aria-label={`Select purchase bill ${row.invoiceNo}`}
                                    />
                                ),
                                className: "w-10"
                            },
                            {
                                header: 'Supplier Name + GSTIN',
                                render: (row) => (
                                    <div className="flex flex-col">
                                        <div>
                                            <div className="font-bold text-sm text-foreground">{row.supplierName}</div>
                                            <div className="text-[11px] font-mono text-primary">{row.supplierGstin || 'Unregistered'}</div>
                                        </div>
                                    </div>
                                )
                            },
                            {
                                header: 'Invoice ID',
                                accessorKey: 'invoiceNo',
                                render: (row) => <span className="font-mono text-xs">{row.invoiceNo}</span>
                            },
                            {
                                header: 'Date',
                                render: (row) => (
                                    <div>
                                        <div className="text-sm">{new Date(row.date).toLocaleDateString()}</div>
                                        <div className={`text-[11px] ${new Date(row.dueDate) < new Date() ? 'text-danger' : 'text-amber-500'}`}>
                                            Due {new Date(row.dueDate).toLocaleDateString()}
                                        </div>
                                    </div>
                                )
                            },
                            {
                                header: 'Total (Incl. GST)',
                                render: (row) => (
                                    <div>
                                        <div className="font-black text-sm">{formatCurrency(row.totalAmount)}</div>
                                        <div className="text-[11px] font-bold text-[var(--primary)]">ITC: {formatCurrency(row.taxAmount)}</div>
                                    </div>
                                )
                            },
                            {
                                header: 'Status',
                                render: (row) => (
                                    <span className={`px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-[0.12em] ${row.status === 'PAID' ? 'bg-emerald-500/10 text-success' :
                                        row.status === 'PARTIAL' ? 'bg-amber-500/10 text-amber-600' :
                                        row.status === 'DRAFT' ? 'bg-slate-500/10 text-muted' :
                                            'bg-red-500/10 text-danger'
                                        }`}>
                                        {row.status}
                                    </span>
                                )
                            },
                            {
                                header: 'Paid',
                                render: (row) => (
                                    <div className="text-sm font-semibold text-success">
                                        {formatCurrency(row.paidAmount)}
                                    </div>
                                )
                            },
                            {
                                header: 'Balance',
                                render: (row) => (
                                    <div className="text-sm font-semibold text-danger">
                                        {formatCurrency(row.totalAmount - row.paidAmount)}
                                    </div>
                                )
                            },
                            {
                                header: 'Actions',
                                render: (row) => (
                                    <div className="flex items-center gap-2 relative">
                                        <button
                                            type="button"
                                            onClick={() => setSelectedPurchase(row)}
                                            className="p-1.5 rounded transition-colors hover:bg-[var(--dashboard-accent-soft)]"
                                            style={{ color: 'var(--primary)' }}
                                            title="View Bill Details"
                                        >
                                            <Eye size={16} />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => router.push(`/portal/purchases/ledger?supplierId=${encodeURIComponent(row.supplierId)}`)}
                                            className="p-1.5 rounded transition-colors hover:bg-[var(--dashboard-accent-soft)]"
                                            style={{ color: 'var(--primary)' }}
                                            title="Go to Supplier Ledger"
                                        >
                                            <Wallet size={16} />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setOpenActionMenuId(prev => prev === row.id ? null : row.id)}
                                            data-purchase-action-trigger="true"
                                            className="p-1.5 hover:bg-surface rounded text-muted"
                                            title="More Actions"
                                        >
                                            <MoreVertical size={16} />
                                        </button>
                                        {openActionMenuId === row.id && (
                                            <div
                                                data-purchase-action-menu="true"
                                                className="absolute top-full right-0 mt-1 min-w-[150px] rounded-lg border border-border bg-background shadow-xl z-20 p-1"
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setOpenActionMenuId(null);
                                                        setSelectedPurchase(row);
                                                    }}
                                                    className="w-full text-left px-3 py-2 text-xs text-muted hover:bg-surface rounded"
                                                >
                                                    View Details
                                                </button>
                                                {!isCAAccount && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setOpenActionMenuId(null);
                                                                router.push(`/portal/purchases/edit/${row.id}`);
                                                            }}
                                                            className="w-full text-left px-3 py-2 text-xs text-foreground hover:bg-surface rounded font-medium"
                                                        >
                                                            Edit Invoice
                                                        </button>
                                                        {row.status === 'DRAFT' ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setOpenActionMenuId(null);
                                                                    router.push(`/portal/purchases/edit/${row.id}?post=true`);
                                                                }}
                                                                className="w-full text-left px-3 py-2 text-xs text-primary hover:bg-primary/10 rounded font-bold"
                                                            >
                                                                Post Invoice
                                                            </button>
                                                        ) : (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setOpenActionMenuId(null);
                                                                    setPaymentModalData({ id: row.id, balance: row.totalAmount - row.paidAmount });
                                                                }}
                                                                className="w-full text-left px-3 py-2 text-xs text-success hover:bg-success/10 rounded font-medium"
                                                            >
                                                                Record Payment
                                                            </button>
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setOpenActionMenuId(null);
                                                                setRowDeleteTarget({ id: row.id, invoiceNo: row.invoiceNo });
                                                            }}
                                                            className="w-full text-left px-3 py-2 text-xs text-danger hover:bg-red-500/10 rounded"
                                                        >
                                                            Delete Invoice
                                                        </button>
                                                        {row.status !== 'DRAFT' && (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setOpenActionMenuId(null);
                                                                    setDebitNotePurchase(row);
                                                                    setShowDebitNoteModal(true);
                                                                }}
                                                                className="w-full text-left px-3 py-2 text-xs text-orange-600 hover:bg-orange-50 rounded"
                                                            >
                                                                Issue Debit Note (Return)
                                                            </button>
                                                        )}
                                                    </>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )
                            }
                        ]}
                    />
                )}
            </div>

            {filtered.length > 0 && (
                <div className="flex items-center justify-between px-4 py-3 bg-background border border-border rounded-xl">
                    <div className="flex items-center gap-4">
                        <span className="text-sm text-muted">
                            Showing {startIndex + 1}-{Math.min(endIndex, filtered.length)} of {filtered.length} invoices
                        </span>
                        <select
                            value={pageSize}
                            onChange={(e) => {
                                setPageSize(Number(e.target.value));
                                setCurrentPage(1);
                            }}
                            className="bg-surface border border-border text-sm px-3 py-1.5 rounded-lg outline-none focus:ring-4 focus:ring-[var(--primary)]/10 focus:border-[var(--primary)] text-foreground"
                        >
                            <option value={10}>10 per page</option>
                            <option value={20}>20 per page</option>
                            <option value={50}>50 per page</option>
                            <option value={100}>100 per page</option>
                        </select>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                            disabled={currentPage === 1}
                            className="p-2 rounded-lg border border-border hover:bg-surface disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        >
                            <ChevronLeft size={16} />
                        </button>
                        <div className="flex items-center gap-1">
                            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                                let pageNum;
                                if (totalPages <= 5) {
                                    pageNum = i + 1;
                                } else if (currentPage <= 3) {
                                    pageNum = i + 1;
                                } else if (currentPage >= totalPages - 2) {
                                    pageNum = totalPages - 4 + i;
                                } else {
                                    pageNum = currentPage - 2 + i;
                                }
                                return (
                                    <button
                                        key={pageNum}
                                        onClick={() => setCurrentPage(pageNum)}
                                        className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                                            currentPage === pageNum
                                                ? 'bg-primary text-white'
                                                : 'border border-border hover:bg-surface'
                                        }`}
                                    >
                                        {pageNum}
                                    </button>
                                );
                            })}
                        </div>
                        <button
                            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                            disabled={currentPage === totalPages}
                            className="p-2 rounded-lg border border-border hover:bg-surface disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        >
                            <ChevronRight size={16} />
                        </button>
                    </div>
                </div>
            )}

            <PortalModal isOpen={!!bulkConfirmAction} onClose={() => (bulkActionLoading ? null : setBulkConfirmAction(null))}>
                <div className="p-6 md:p-7">
                    <h3 className="text-lg font-bold text-foreground">
                        {bulkConfirmConfig?.title || 'Confirm Action'}
                    </h3>
                    <p className="text-sm text-muted mt-2">
                        {bulkConfirmConfig?.description || 'Please confirm to continue.'}
                    </p>
                    <div className="mt-6 flex justify-end gap-2">
                        <Button
                            variant="ghost"
                            onClick={() => setBulkConfirmAction(null)}
                            disabled={bulkActionLoading !== null}
                        >
                            Cancel
                        </Button>
                        <Button
                            variant={bulkConfirmAction === 'DELETE' ? 'danger' : 'cosmos'}
                            onClick={executeBulkConfirmAction}
                            disabled={bulkActionLoading !== null}
                            loading={bulkActionLoading !== null}
                        >
                            {bulkConfirmConfig?.confirmLabel || 'Confirm'}
                        </Button>
                    </div>
                </div>
            </PortalModal>

            <PortalModal isOpen={!!rowDeleteTarget} onClose={() => (rowDeleteLoading ? null : setRowDeleteTarget(null))}>
                <div className="p-6 md:p-7">
                    <h3 className="text-lg font-bold text-foreground">
                        Confirm Delete Invoice
                    </h3>
                    <p className="text-sm text-muted mt-2">
                        Delete invoice <span className="font-semibold text-foreground">{rowDeleteTarget?.invoiceNo}</span>? This cannot be undone.
                    </p>
                    <div className="mt-6 flex justify-end gap-2">
                        <Button
                            variant="ghost"
                            onClick={() => setRowDeleteTarget(null)}
                            disabled={rowDeleteLoading}
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="danger"
                            onClick={executeRowDelete}
                            disabled={rowDeleteLoading}
                            loading={rowDeleteLoading}
                        >
                            Delete Invoice
                        </Button>
                    </div>
                </div>
            </PortalModal>

            {selectedPurchase && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="w-full max-w-3xl bg-background border border-border rounded-xl shadow-2xl overflow-auto">
                        <div className="px-6 py-4 border-b border-border bg-surface flex items-center justify-between">
                            <div>
                                <h2 className="font-bold text-lg text-foreground">Purchase Invoice Details</h2>
                                <p className="text-xs text-muted font-mono">{selectedPurchase.invoiceNo}</p>
                            </div>
                            <button
                                onClick={() => setSelectedPurchase(null)}
                                className="text-muted hover:text-danger"
                            >
                                ✕
                            </button>
                        </div>
                        <div className="p-6 space-y-4 max-h-[70vh] overflow-auto">
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                                <div>
                                    <p className="text-[11px] uppercase font-bold text-muted">Supplier</p>
                                    <p className="text-foreground font-semibold">{selectedPurchase.supplierName}</p>
                                </div>
                                <div>
                                    <p className="text-[11px] uppercase font-bold text-muted">Supplier GSTIN</p>
                                    <p className="text-foreground font-mono text-xs">{selectedPurchase.supplierGstin || 'Unregistered'}</p>
                                </div>
                                <div>
                                    <p className="text-[11px] uppercase font-bold text-muted">Date</p>
                                    <p className="text-foreground">{new Date(selectedPurchase.date).toLocaleDateString()}</p>
                                </div>
                                <div>
                                    <p className="text-[11px] uppercase font-bold text-muted">Due Date</p>
                                    <p className="text-foreground">{new Date(selectedPurchase.dueDate).toLocaleDateString()}</p>
                                </div>
                                <div>
                                    <p className="text-[11px] uppercase font-bold text-muted">Status</p>
                                    <p className="text-foreground font-semibold">{selectedPurchase.status}</p>
                                </div>
                                <div>
                                    <p className="text-[11px] uppercase font-bold text-muted">Paid Amount</p>
                                    <p className="text-emerald-500 font-semibold">{formatCurrency(selectedPurchase.paidAmount)}</p>
                                </div>
                                <div>
                                    <p className="text-[11px] uppercase font-bold text-muted">Balance Due</p>
                                    <p className="text-danger font-semibold">{formatCurrency(selectedPurchase.totalAmount - selectedPurchase.paidAmount)}</p>
                                </div>
                            </div>

                            <div className="rounded-xl border border-border overflow-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-surface">
                                        <tr>
                                            <th className="text-left px-4 py-2 text-[11px] uppercase text-muted">Item</th>
                                            <th className="text-right px-4 py-2 text-[11px] uppercase text-muted">Qty</th>
                                            <th className="text-right px-4 py-2 text-[11px] uppercase text-muted">Rate</th>
                                            <th className="text-right px-4 py-2 text-[11px] uppercase text-muted">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {selectedPurchase.items.map((item, idx) => (
                                            <tr key={`${item.itemId}-${idx}`} className="border-t border-border">
                                                <td className="px-4 py-2 text-foreground">{item.name}</td>
                                                <td className="px-4 py-2 text-right text-muted">{item.qty}</td>
                                                <td className="px-4 py-2 text-right text-muted">{formatCurrency(item.unitPrice)}</td>
                                                <td className="px-4 py-2 text-right text-foreground font-semibold">{formatCurrency(item.total)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {selectedPurchase.payments && selectedPurchase.payments.length > 0 && (
                            <div className="mt-4">
                                <h4 className="text-xs font-bold text-muted uppercase mb-2">Payment History</h4>
                                <div className="rounded-xl border border-border overflow-auto">
                                    <table className="w-full text-sm">
                                        <thead className="bg-surface">
                                            <tr>
                                                <th className="text-left px-4 py-2 text-[11px] uppercase text-muted">Date</th>
                                                <th className="text-left px-4 py-2 text-[11px] uppercase text-muted">Mode</th>
                                                <th className="text-left px-4 py-2 text-[11px] uppercase text-muted">Ref</th>
                                                <th className="text-right px-4 py-2 text-[11px] uppercase text-muted">Amount</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {selectedPurchase.payments.map((pay) => (
                                                <tr key={pay.id} className="border-t border-border">
                                                    <td className="px-4 py-2 text-foreground">
                                                        {new Date(pay.date).toLocaleDateString()}
                                                    </td>
                                                    <td className="px-4 py-2 text-foreground">{pay.mode}</td>
                                                    <td className="px-4 py-2 text-muted font-mono text-xs">{pay.reference || '-'}</td>
                                                    <td className="px-4 py-2 text-right text-success font-semibold">{formatCurrency(pay.amount)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}

                        <div className="px-6 py-4 border-t border-border bg-surface flex justify-end gap-2">
                            <Button
                                variant="outline"
                                onClick={() => {
                                    router.push(`/portal/purchases/edit/${selectedPurchase.id}`);
                                    setSelectedPurchase(null);
                                }}
                            >
                                Edit Invoice
                            </Button>
                            {selectedPurchase.status === 'DRAFT' ? (
                                <Button
                                    variant="cosmos"
                                    onClick={() => {
                                        router.push(`/portal/purchases/edit/${selectedPurchase.id}?post=true`);
                                        setSelectedPurchase(null);
                                    }}
                                >
                                    Post Invoice
                                </Button>
                            ) : (
                                selectedPurchase.status !== "PAID" && (
                                    <Button
                                        variant="cosmos"
                                        onClick={() => {
                                            setPaymentModalData({
                                                id: selectedPurchase.id,
                                                balance: selectedPurchase.totalAmount - selectedPurchase.paidAmount,
                                            });
                                            setSelectedPurchase(null);
                                        }}
                                    >
                                        Record Payment
                                    </Button>
                                )
                            )}
                            <Button variant="ghost" onClick={() => setSelectedPurchase(null)}>Close</Button>
                        </div>
                    </div>
                </div>
            )}

            {paymentModalData && (
                <RecordPaymentModal
                    purchaseId={paymentModalData.id}
                    currentBalance={paymentModalData.balance}
                    onClose={() => setPaymentModalData(null)}
                />
            )}

            <IssuePurchaseDebitNoteModal
                isOpen={showDebitNoteModal}
                onClose={() => setShowDebitNoteModal(false)}
                purchase={debitNotePurchase}
                onSuccess={() => { }}
            />
        </div>
    );
}
