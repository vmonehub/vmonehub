'use client';
import { usePurchases } from '@/context/PurchaseContext';
import type { PurchaseInvoice } from '@/context/PurchaseContext';
import { Button } from '@/components/ui/Button';
import { PortalModal } from '@/components/ui/PortalModal';
import { EmptyState } from '@/components/system-states/EmptyState';
import { Plus, Search, Filter, Calendar, Upload, MoreVertical, Eye, FileText, Wallet, ChevronDown, ChevronLeft, ChevronRight, X, CheckCircle2, AlertCircle } from 'lucide-react';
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
    const [pageSize, setPageSize] = useState(25);
    const statusFilters: Array<'ALL' | 'DRAFT' | 'UNPAID' | 'PARTIAL' | 'PAID' | 'OVERDUE'> = ['ALL', 'DRAFT', 'UNPAID', 'PARTIAL', 'PAID', 'OVERDUE'];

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
        `₹${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    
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

        let matchesStatus = true;
        if (filter === 'OVERDUE') {
            matchesStatus = isOverdue(purchase);
        } else if (filter !== 'ALL') {
            matchesStatus = purchase.status === filter;
        }

        const billDate = new Date(purchase.date);
        const matchesStartDate = !startDate || billDate >= startDate;
        const matchesEndDate = !endDate || billDate <= endDate;

        const outstanding = Number(purchase.totalAmount || 0) - Number(purchase.paidAmount || 0);
        const matchesOverdue = !extraFilters.overdueOnly || isOverdue(purchase);
        const matchesBalanceOnly = !extraFilters.withBalanceOnly || outstanding > 0;
        const total = Number(purchase.totalAmount || 0);
        const matchesMinAmount = !hasMinAmount || total >= minAmount;
        const matchesMaxAmount = !hasMaxAmount || total <= maxAmount;

        return (
            matchesSearch &&
            matchesStatus &&
            matchesStartDate &&
            matchesEndDate &&
            matchesOverdue &&
            matchesBalanceOnly &&
            matchesMinAmount &&
            matchesMaxAmount
        );
    });

    const totalPages = Math.ceil(filtered.length / pageSize);
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const paginatedData = filtered.slice(startIndex, endIndex);

    useEffect(() => {
        setCurrentPage(1);
    }, [search, filter, dateRange, extraFilters]);

    const showFeedback = (message: string, type: FeedbackType = 'info') => {
        setActionFeedback({ message, type });
        setTimeout(() => setActionFeedback(null), 3000);
    };

    const handleDownloadPurchases = (dataset = filtered, fileName = 'purchases.csv') => {
        if (dataset.length === 0) {
            showFeedback('No purchase bills to download.', 'error');
            return false;
        }

        const headers = [
            'Invoice No',
            'Supplier Name',
            'Supplier GSTIN',
            'Bill Date',
            'Due Date',
            'Status',
            'Total Amount',
            'Paid Amount',
            'Balance Due',
            'Tax Amount',
        ];

        const escapeCsv = (str: string) => {
            if (!str) return '';
            const val = String(str);
            if (val.includes(',') || val.includes('"') || val.includes('\n')) {
                return `"${val.replace(/"/g, '""')}"`;
            }
            return val;
        };

        const rows = dataset.map((purchase) => {
            const totalAmount = Number(purchase.totalAmount || 0);
            const paidAmount = Number(purchase.paidAmount || 0);
            const balance = totalAmount - paidAmount;

            return [
                escapeCsv(purchase.invoiceNo),
                escapeCsv(purchase.supplierName),
                escapeCsv(purchase.supplierGstin || 'Unregistered'),
                new Date(purchase.date).toLocaleDateString(),
                new Date(purchase.dueDate).toLocaleDateString(),
                purchase.status,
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
    const selectedPurchases = purchases.filter((purchase) => selectedIds.includes(purchase.id));
    const selectedOutstandingPurchases = selectedPurchases.filter((purchase) => purchase.status !== 'PAID');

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
                showFeedback(`Marked ${successCount} bill(s) as paid.`, 'success');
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
            showFeedback(`Deleted ${successCount} bill(s).`, 'success');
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

    const totalItc = purchases.reduce((sum, p) => sum + (Number(p.taxAmount) || 0), 0);

    return (
        <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6 py-6 pb-16 space-y-6">
            {/* 1. Header */}
            <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                    <h1 className="text-[20px] font-semibold leading-6 text-gray-900">Purchase Bills &amp; Invoices</h1>
                    <p className="mt-1 text-[13px] text-gray-500">
                        Record vendor procurement bills, track accounts payable liabilities, and reconcile Input Tax Credit (ITC).
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => router.push('/portal/purchases/ledger')}
                        className="h-8 text-[12px] border-gray-200 bg-white text-gray-700 hover:bg-gray-50 shadow-sm"
                        leftIcon={<Wallet size={13} />}
                    >
                        Vendor Ledger
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDownloadPurchases(filtered)}
                        className="h-8 text-[12px] border-gray-200 bg-white text-gray-700 hover:bg-gray-50 shadow-sm"
                        leftIcon={<Upload size={13} />}
                    >
                        Export CSV
                    </Button>
                    {!isCAAccount && (
                        <Link href="/portal/purchases/new">
                            <Button 
                                variant="fresh"
                                size="sm"
                                className="h-8 text-[12px] !bg-blue-600 hover:!bg-blue-700 text-white shadow-sm"
                                leftIcon={<Plus size={13} />}
                            >
                                Record Purchase Bill
                            </Button>
                        </Link>
                    )}
                </div>
            </header>

            {/* 2. Status Segmented Pill Tabs */}
            <div className="flex items-center gap-1 overflow-x-auto rounded-lg border border-gray-200 bg-gray-100 p-1 shadow-sm w-fit">
                {statusFilters.map((f) => {
                    const isActive = filter === f;
                    const label = f === 'ALL' ? 'All Bills' : f.charAt(0) + f.slice(1).toLowerCase();
                    return (
                        <button
                            key={f}
                            onClick={() => setFilter(f)}
                            className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-[12px] font-medium transition-all ${
                                isActive
                                    ? 'bg-white text-blue-700 shadow-sm border border-gray-200/80 font-semibold'
                                    : 'text-gray-600 hover:text-gray-900 hover:bg-white/50'
                            }`}
                        >
                            {label}
                        </button>
                    );
                })}
            </div>

            {/* 3. KPI Cards */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Total Accounts Payable</span>
                    <span className="text-[20px] font-semibold text-gray-900 font-sans tabular-nums">
                        {formatCurrency(stats.totalPayable)}
                    </span>
                    <span className="text-[11px] text-gray-400">Total outstanding vendor liability</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Overdue Payables</span>
                    <span className={`text-[20px] font-semibold font-sans tabular-nums ${stats.overdueAmount > 0 ? 'text-rose-600' : 'text-gray-900'}`}>
                        {formatCurrency(stats.overdueAmount)}
                    </span>
                    <span className="text-[11px] text-rose-600/80 font-medium">Exceeded supplier credit terms</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Due in Next 7 Days</span>
                    <span className="text-[20px] font-semibold text-amber-600 font-sans tabular-nums">
                        {stats.billsDueThisWeek} Bills
                    </span>
                    <span className="text-[11px] text-gray-400">Upcoming maturity schedules</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Total ITC Claimable</span>
                    <span className="text-[20px] font-semibold text-emerald-600 font-sans tabular-nums">
                        {formatCurrency(totalItc)}
                    </span>
                    <span className="text-[11px] text-gray-400">Eligible GST Input Tax Credit</span>
                </div>
            </div>

            {/* 4. Action & Filter Toolbar */}
            <div className="rounded-lg border border-gray-200 bg-white p-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
                    <div className="relative flex-1 min-w-[220px] max-w-sm">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                        <input
                            type="text"
                            placeholder="Search supplier or invoice #..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full pl-9 pr-3 h-8 bg-gray-50/50 border border-gray-200 rounded-md text-[12px] text-gray-900 placeholder:text-gray-400 focus:bg-white focus:border-blue-500 outline-none transition-colors"
                        />
                    </div>

                    <div className="flex items-center gap-1">
                        <input
                            type="date"
                            value={dateRange.from}
                            onChange={(e) => setDateRange(prev => ({ ...prev, from: e.target.value }))}
                            className="w-[130px] h-8 px-2 text-[12px] bg-white border border-gray-200 rounded-md text-gray-900 outline-none focus:border-blue-500"
                        />
                        <span className="text-gray-400 text-xs">-</span>
                        <input
                            type="date"
                            value={dateRange.to}
                            onChange={(e) => setDateRange(prev => ({ ...prev, to: e.target.value }))}
                            className="w-[130px] h-8 px-2 text-[12px] bg-white border border-gray-200 rounded-md text-gray-900 outline-none focus:border-blue-500"
                        />
                    </div>

                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowFilterPanel(prev => !prev)}
                        className={`h-8 text-[12px] border-gray-200 ${showFilterPanel ? 'bg-blue-50 text-blue-700 border-blue-300' : 'bg-white'}`}
                        leftIcon={<Filter size={13} />}
                    >
                        More Filters
                    </Button>
                </div>

                <div className="flex items-center gap-2">
                    {selectedIds.length > 0 && !isCAAccount && (
                        <div className="relative">
                            <Button
                                variant="fresh"
                                size="sm"
                                className="h-8 text-[12px] !bg-blue-600 hover:!bg-blue-700 text-white shadow-sm"
                                onClick={() => setShowBulkActionsMenu((prev) => !prev)}
                                disabled={bulkActionLoading !== null || bulkConfirmAction !== null}
                                rightIcon={<ChevronDown size={14} />}
                                data-bulk-actions-trigger="true"
                            >
                                {bulkActionLoading ? 'Processing...' : `Bulk Actions (${selectedIds.length})`}
                            </Button>
                            {showBulkActionsMenu && (
                                <div
                                    data-bulk-actions-menu="true"
                                    className="absolute right-0 top-full mt-1.5 w-48 bg-white rounded-lg shadow-lg border border-gray-200 p-1 z-50 text-[12px]"
                                >
                                    <button
                                        type="button"
                                        className="w-full text-left px-3 py-2 text-gray-700 hover:bg-gray-50 rounded font-medium"
                                        onClick={() => {
                                            handleDownloadPurchases(selectedPurchases, 'selected_bills.csv');
                                            setShowBulkActionsMenu(false);
                                        }}
                                    >
                                        Export selected ({selectedIds.length})
                                    </button>
                                    <button
                                        type="button"
                                        className="w-full text-left px-3 py-2 text-emerald-700 hover:bg-emerald-50 rounded font-medium"
                                        onClick={() => {
                                            setShowBulkActionsMenu(false);
                                            setBulkConfirmAction('MARK_PAID');
                                        }}
                                    >
                                        Mark as paid ({selectedOutstandingPurchases.length})
                                    </button>
                                    <button
                                        type="button"
                                        className="w-full text-left px-3 py-2 text-rose-600 hover:bg-rose-50 rounded font-medium"
                                        onClick={() => {
                                            setShowBulkActionsMenu(false);
                                            setBulkConfirmAction('DELETE');
                                        }}
                                    >
                                        Delete selected ({selectedIds.length})
                                    </button>
                                    <button
                                        type="button"
                                        className="w-full text-left px-3 py-2 text-gray-500 hover:bg-gray-50 rounded"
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

            {/* Extra Filters Dropdown */}
            {showFilterPanel && (
                <div className="p-3.5 bg-gray-50/80 rounded-lg border border-gray-200 flex flex-wrap items-center gap-4 text-[12px]">
                    <label className="flex items-center gap-2 text-gray-700 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={extraFilters.overdueOnly}
                            onChange={(e) => setExtraFilters((prev) => ({ ...prev, overdueOnly: e.target.checked }))}
                            className="w-3.5 h-3.5 accent-blue-600 rounded"
                        />
                        Overdue bills only
                    </label>
                    <label className="flex items-center gap-2 text-gray-700 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={extraFilters.withBalanceOnly}
                            onChange={(e) => setExtraFilters((prev) => ({ ...prev, withBalanceOnly: e.target.checked }))}
                            className="w-3.5 h-3.5 accent-blue-600 rounded"
                        />
                        Pending balance only
                    </label>
                    <div className="flex items-center gap-1.5">
                        <span className="text-gray-500">Amount:</span>
                        <input
                            type="number"
                            min="0"
                            placeholder="Min ₹"
                            value={extraFilters.minAmount}
                            onChange={(e) => setExtraFilters((prev) => ({ ...prev, minAmount: e.target.value }))}
                            className="w-24 h-7 px-2 text-[11px] bg-white border border-gray-200 rounded outline-none"
                        />
                        <span>-</span>
                        <input
                            type="number"
                            min="0"
                            placeholder="Max ₹"
                            value={extraFilters.maxAmount}
                            onChange={(e) => setExtraFilters((prev) => ({ ...prev, maxAmount: e.target.value }))}
                            className="w-24 h-7 px-2 text-[11px] bg-white border border-gray-200 rounded outline-none"
                        />
                    </div>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setExtraFilters({ overdueOnly: false, withBalanceOnly: false, minAmount: '', maxAmount: '' })}
                        className="h-7 text-[11px] text-gray-500 hover:text-gray-900 ml-auto"
                    >
                        Reset Filters
                    </Button>
                </div>
            )}

            {actionFeedback && (
                <div className="fixed top-20 right-4 z-50">
                    <div className={`rounded-lg px-4 py-2.5 text-[12px] font-medium shadow-lg ${
                        actionFeedback.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'
                    }`}>
                        {actionFeedback.message}
                    </div>
                </div>
            )}

            {/* 5. High-Density ERP Table */}
            <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                {filtered.length === 0 ? (
                    <div className="p-12">
                        <EmptyState
                            title="No Purchase Invoices Found"
                            message="Record your incoming procurement bills from suppliers."
                            action={!isCAAccount ? <Link href="/portal/purchases/new"><Button variant="fresh" className="!bg-blue-600 hover:!bg-blue-700 text-white" leftIcon={<Plus size={14} />}>+ Record First Bill</Button></Link> : undefined}
                        />
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-gray-50/80 border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                                    <th className="px-3 py-2.5 w-8 text-center">
                                        <input
                                            type="checkbox"
                                            checked={allFilteredSelected}
                                            onChange={toggleSelectAll}
                                            className="w-3.5 h-3.5 accent-blue-600 rounded cursor-pointer"
                                        />
                                    </th>
                                    <th className="px-3 py-2.5">Supplier &amp; GSTIN</th>
                                    <th className="px-3 py-2.5">Invoice #</th>
                                    <th className="px-3 py-2.5">Bill Date / Due</th>
                                    <th className="px-3 py-2.5 text-right">Total (Incl. Tax)</th>
                                    <th className="px-3 py-2.5 text-right">ITC (GST)</th>
                                    <th className="px-3 py-2.5 text-center">Status</th>
                                    <th className="px-3 py-2.5 text-right">Paid</th>
                                    <th className="px-3 py-2.5 text-right">Balance Due</th>
                                    <th className="px-3 py-2.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 text-[12px] text-gray-700">
                                {paginatedData.map((row) => {
                                    const isSelected = selectedIds.includes(row.id);
                                    const balance = Number(row.totalAmount || 0) - Number(row.paidAmount || 0);
                                    const isBillOverdue = isOverdue(row);
                                    const statusBadgeClass =
                                        row.status === 'PAID'
                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                            : row.status === 'PARTIAL'
                                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                                : row.status === 'DRAFT'
                                                    ? 'bg-gray-100 text-gray-600'
                                                    : 'bg-rose-50 text-rose-700 border border-rose-200';

                                    return (
                                        <tr key={row.id} className={`h-10 hover:bg-gray-50/80 transition-colors ${isSelected ? 'bg-blue-50/40' : ''}`}>
                                            <td className="px-3 py-2 text-center">
                                                <input
                                                    type="checkbox"
                                                    checked={isSelected}
                                                    onChange={(e) => {
                                                        if (e.target.checked) setSelectedIds([...selectedIds, row.id]);
                                                        else setSelectedIds(selectedIds.filter(id => id !== row.id));
                                                    }}
                                                    className="w-3.5 h-3.5 accent-blue-600 rounded cursor-pointer"
                                                />
                                            </td>
                                            <td className="px-3 py-2 max-w-[200px]">
                                                <div className="font-medium text-gray-900 truncate">{row.supplierName}</div>
                                                <div className="text-[10px] font-mono text-gray-400 truncate mt-0.5">
                                                    {row.supplierGstin || 'Unregistered'}
                                                </div>
                                            </td>
                                            <td className="px-3 py-2 font-mono font-medium text-gray-900">
                                                {row.invoiceNo}
                                            </td>
                                            <td className="px-3 py-2 text-[11px]">
                                                <div className="text-gray-900">{new Date(row.date).toLocaleDateString()}</div>
                                                <div className={`text-[10px] ${isBillOverdue ? 'text-rose-600 font-semibold' : 'text-gray-400'}`}>
                                                    Due {new Date(row.dueDate).toLocaleDateString()}
                                                </div>
                                            </td>
                                            <td className="px-3 py-2 text-right font-medium text-gray-900 tabular-nums">
                                                {formatCurrency(row.totalAmount)}
                                            </td>
                                            <td className="px-3 py-2 text-right text-[11px] font-medium text-blue-700 tabular-nums">
                                                {formatCurrency(row.taxAmount)}
                                            </td>
                                            <td className="px-3 py-2 text-center">
                                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${statusBadgeClass}`}>
                                                    {row.status}
                                                </span>
                                            </td>
                                            <td className="px-3 py-2 text-right font-medium text-emerald-700 tabular-nums">
                                                {formatCurrency(row.paidAmount)}
                                            </td>
                                            <td className="px-3 py-2 text-right font-semibold tabular-nums">
                                                <span className={balance > 0 ? 'text-rose-600' : 'text-gray-600'}>
                                                    {formatCurrency(balance)}
                                                </span>
                                            </td>
                                            <td className="px-3 py-2 text-right">
                                                <div className="flex items-center justify-end gap-1 relative">
                                                    <button
                                                        type="button"
                                                        onClick={() => setSelectedPurchase(row)}
                                                        className="p-1 hover:bg-gray-100 rounded text-gray-500 hover:text-blue-600 transition-colors"
                                                        title="View Bill Details"
                                                    >
                                                        <Eye size={14} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => router.push(`/portal/purchases/ledger?supplierId=${encodeURIComponent(row.supplierId)}`)}
                                                        className="p-1 hover:bg-gray-100 rounded text-gray-500 hover:text-blue-600 transition-colors"
                                                        title="Vendor Ledger"
                                                    >
                                                        <Wallet size={14} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setOpenActionMenuId(prev => prev === row.id ? null : row.id)}
                                                        data-purchase-action-trigger="true"
                                                        className="p-1 hover:bg-gray-100 rounded text-gray-400 hover:text-gray-700 transition-colors"
                                                        title="More Actions"
                                                    >
                                                        <MoreVertical size={14} />
                                                    </button>
                                                    {openActionMenuId === row.id && (
                                                        <div
                                                            data-purchase-action-menu="true"
                                                            className="absolute top-full right-0 mt-1 min-w-[160px] bg-white rounded-lg shadow-lg border border-gray-200 p-1 z-50 text-[12px] text-left"
                                                        >
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setOpenActionMenuId(null);
                                                                    setSelectedPurchase(row);
                                                                }}
                                                                className="w-full text-left px-3 py-1.5 text-gray-700 hover:bg-gray-50 rounded"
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
                                                                        className="w-full text-left px-3 py-1.5 text-gray-700 hover:bg-gray-50 rounded"
                                                                    >
                                                                        Edit Bill
                                                                    </button>
                                                                    {row.status === 'DRAFT' ? (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setOpenActionMenuId(null);
                                                                                router.push(`/portal/purchases/edit/${row.id}?post=true`);
                                                                            }}
                                                                            className="w-full text-left px-3 py-1.5 text-blue-600 hover:bg-blue-50 rounded font-medium"
                                                                        >
                                                                            Post Bill
                                                                        </button>
                                                                    ) : (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setOpenActionMenuId(null);
                                                                                setPaymentModalData({ id: row.id, balance: row.totalAmount - row.paidAmount });
                                                                            }}
                                                                            className="w-full text-left px-3 py-1.5 text-emerald-700 hover:bg-emerald-50 rounded font-medium"
                                                                        >
                                                                            Record Payment
                                                                        </button>
                                                                    )}
                                                                    {row.status !== 'DRAFT' && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setOpenActionMenuId(null);
                                                                                setDebitNotePurchase(row);
                                                                                setShowDebitNoteModal(true);
                                                                            }}
                                                                            className="w-full text-left px-3 py-1.5 text-amber-700 hover:bg-amber-50 rounded"
                                                                        >
                                                                            Issue Debit Note
                                                                        </button>
                                                                    )}
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setOpenActionMenuId(null);
                                                                            setRowDeleteTarget({ id: row.id, invoiceNo: row.invoiceNo });
                                                                        }}
                                                                        className="w-full text-left px-3 py-1.5 text-rose-600 hover:bg-rose-50 rounded"
                                                                    >
                                                                        Delete Bill
                                                                    </button>
                                                                </>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* 6. Pagination */}
                {filtered.length > 0 && (
                    <div className="flex items-center justify-between px-4 py-3 bg-white border-t border-gray-200 text-[12px] text-gray-500">
                        <div className="flex items-center gap-3">
                            <span>
                                Showing {startIndex + 1}-{Math.min(endIndex, filtered.length)} of {filtered.length} bills
                            </span>
                            <select
                                value={pageSize}
                                onChange={(e) => {
                                    setPageSize(Number(e.target.value));
                                    setCurrentPage(1);
                                }}
                                className="h-7 px-2 text-[11px] rounded border border-gray-200 bg-white text-gray-700 focus:outline-none"
                            >
                                <option value={25}>25 per page</option>
                                <option value={50}>50 per page</option>
                                <option value={100}>100 per page</option>
                            </select>
                        </div>

                        <div className="flex items-center gap-1">
                            <button
                                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                disabled={currentPage === 1}
                                className="h-7 w-7 flex items-center justify-center rounded border border-gray-200 hover:bg-gray-50 disabled:opacity-40 text-gray-600"
                            >
                                <ChevronLeft size={14} />
                            </button>
                            <span className="px-2 font-medium text-gray-700">
                                Page {currentPage} of {Math.max(1, totalPages)}
                            </span>
                            <button
                                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                disabled={currentPage === totalPages || totalPages === 0}
                                className="h-7 w-7 flex items-center justify-center rounded border border-gray-200 hover:bg-gray-50 disabled:opacity-40 text-gray-600"
                            >
                                <ChevronRight size={14} />
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* 7. Confirm Modals */}
            <PortalModal isOpen={!!bulkConfirmAction} onClose={() => (bulkActionLoading ? null : setBulkConfirmAction(null))}>
                <div className="p-5 space-y-3 text-[12px]">
                    <h3 className="font-semibold text-[15px] text-gray-900">
                        {bulkConfirmAction === 'MARK_PAID' ? 'Mark Selected as Paid' : 'Delete Selected Bills'}
                    </h3>
                    <p className="text-gray-600">
                        {bulkConfirmAction === 'MARK_PAID'
                            ? `Mark ${selectedOutstandingPurchases.length} selected bill(s) as fully paid?`
                            : `Permanently delete ${selectedPurchases.length} selected bill(s)? This cannot be undone.`}
                    </p>
                    <div className="flex justify-end gap-2 pt-2">
                        <Button variant="outline" size="sm" onClick={() => setBulkConfirmAction(null)} disabled={bulkActionLoading !== null} className="h-8 text-[12px]">
                            Cancel
                        </Button>
                        <Button
                            variant="fresh"
                            size="sm"
                            className={`h-8 text-[12px] text-white ${bulkConfirmAction === 'DELETE' ? '!bg-rose-600 hover:!bg-rose-700' : '!bg-blue-600 hover:!bg-blue-700'}`}
                            onClick={executeBulkConfirmAction}
                            disabled={bulkActionLoading !== null}
                        >
                            {bulkConfirmAction === 'DELETE' ? 'Delete Bills' : 'Mark Paid'}
                        </Button>
                    </div>
                </div>
            </PortalModal>

            <PortalModal isOpen={!!rowDeleteTarget} onClose={() => (rowDeleteLoading ? null : setRowDeleteTarget(null))}>
                <div className="p-5 space-y-3 text-[12px]">
                    <h3 className="font-semibold text-[15px] text-gray-900">Delete Purchase Bill</h3>
                    <p className="text-gray-600">
                        Delete invoice <strong className="text-gray-900">{rowDeleteTarget?.invoiceNo}</strong>? This action cannot be reversed.
                    </p>
                    <div className="flex justify-end gap-2 pt-2">
                        <Button variant="outline" size="sm" onClick={() => setRowDeleteTarget(null)} disabled={rowDeleteLoading} className="h-8 text-[12px]">
                            Cancel
                        </Button>
                        <Button
                            variant="fresh"
                            size="sm"
                            className="h-8 text-[12px] text-white !bg-rose-600 hover:!bg-rose-700"
                            onClick={executeRowDelete}
                            disabled={rowDeleteLoading}
                        >
                            Delete Bill
                        </Button>
                    </div>
                </div>
            </PortalModal>

            {/* 8. Details Modal */}
            {selectedPurchase && (
                <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
                    <div className="w-full max-w-3xl bg-white border border-gray-200 rounded-xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
                        <div className="px-5 py-3.5 border-b border-gray-200 bg-gray-50/50 flex items-center justify-between">
                            <div>
                                <h3 className="font-semibold text-[14px] text-gray-900">Purchase Bill Details</h3>
                                <p className="text-[11px] text-gray-500 font-mono">{selectedPurchase.invoiceNo}</p>
                            </div>
                            <button onClick={() => setSelectedPurchase(null)} className="text-gray-400 hover:text-gray-600">
                                <X size={18} />
                            </button>
                        </div>
                        <div className="p-5 space-y-4 text-[12px] overflow-y-auto">
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-gray-50 p-3 rounded-lg border border-gray-200">
                                <div>
                                    <p className="text-[10px] uppercase font-semibold text-gray-400">Supplier</p>
                                    <p className="text-gray-900 font-medium">{selectedPurchase.supplierName}</p>
                                </div>
                                <div>
                                    <p className="text-[10px] uppercase font-semibold text-gray-400">Supplier GSTIN</p>
                                    <p className="text-gray-900 font-mono">{selectedPurchase.supplierGstin || 'Unregistered'}</p>
                                </div>
                                <div>
                                    <p className="text-[10px] uppercase font-semibold text-gray-400">Bill Date</p>
                                    <p className="text-gray-900">{new Date(selectedPurchase.date).toLocaleDateString()}</p>
                                </div>
                                <div>
                                    <p className="text-[10px] uppercase font-semibold text-gray-400">Due Date</p>
                                    <p className="text-gray-900">{new Date(selectedPurchase.dueDate).toLocaleDateString()}</p>
                                </div>
                            </div>

                            <div className="rounded-lg border border-gray-200 overflow-hidden">
                                <table className="w-full text-left">
                                    <thead className="bg-gray-50 text-[10px] font-semibold uppercase text-gray-500">
                                        <tr>
                                            <th className="px-3 py-2">Item</th>
                                            <th className="text-right px-3 py-2">Qty</th>
                                            <th className="text-right px-3 py-2">Rate</th>
                                            <th className="text-right px-3 py-2">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {selectedPurchase.items.map((item, idx) => (
                                            <tr key={`${item.itemId}-${idx}`} className="h-9">
                                                <td className="px-3 py-1.5 text-gray-900 font-medium">{item.name}</td>
                                                <td className="px-3 py-1.5 text-right text-gray-600">{item.qty}</td>
                                                <td className="px-3 py-1.5 text-right text-gray-600">{formatCurrency(item.unitPrice)}</td>
                                                <td className="px-3 py-1.5 text-right text-gray-900 font-semibold">{formatCurrency(item.total)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        <div className="px-5 py-3 border-t border-gray-200 bg-gray-50/50 flex justify-end gap-2">
                            <Button variant="outline" size="sm" onClick={() => setSelectedPurchase(null)} className="h-8 text-[12px]">
                                Close
                            </Button>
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
