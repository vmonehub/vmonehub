'use client';

import { Button } from '@/components/ui/Button';
import { ExpenseForm } from '@/components/expenses/ExpenseForm';
import { EmptyState } from '@/components/system-states/EmptyState';
import { ErrorState } from '@/components/system-states/ErrorState';
import { ModuleLockedState } from '@/components/system-states/ModuleLockedState';
import { useExpenses, type Expense, type ExpenseListFilters } from '@/context/ExpenseContext';
import { useSystemState } from '@/context/SystemStateContext';
import { useTenantCapabilities } from '@/context/TenantCapabilitiesContext';
import { getAuthClaimsFromStorage } from '@/lib/auth/token';
import { appConfirm, appNotify } from '@/lib/appDialog';
import {
    Calendar,
    ChevronLeft,
    ChevronRight,
    Edit,
    FileText,
    Plus,
    PlusCircle,
    Search,
    Settings2,
    Trash2,
    Wallet,
    Download,
    BarChart3,
    ShieldCheck,
    PieChart,
    Upload,
    TrendingDown,
} from 'lucide-react';
import { PortalModal } from '@/components/ui/PortalModal';
import { useMemo, useState } from 'react';

type RangeKey = 'all' | 'today' | 'week' | 'month';

const RANGE_OPTIONS: Array<{ key: RangeKey; label: string }> = [
    { key: 'all', label: 'All Time' },
    { key: 'today', label: 'Today' },
    { key: 'week', label: 'Last 7 Days' },
    { key: 'month', label: 'Last 30 Days' },
];

const PAYMENT_FILTERS = ['ALL', 'Cash', 'UPI', 'Bank', 'Due'];
const PAGE_SIZE_OPTIONS = [10, 15, 25, 50];

function toDateInputValue(date: Date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function formatCurrency(amount: number) {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(amount);
}

function formatDate(date: string) {
    if (!date) return '—';
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
}

function resolveRange(range: RangeKey) {
    if (range === 'all') {
        return {};
    }

    const today = new Date();
    const start = new Date(today);

    if (range === 'week') {
        start.setDate(today.getDate() - 6);
    } else if (range === 'month') {
        start.setDate(today.getDate() - 29);
    }

    return {
        startDate: toDateInputValue(range === 'today' ? today : start),
        endDate: toDateInputValue(today),
    };
}

export default function ExpensesPage() {
    const {
        expenses,
        expenseMaster,
        availableExpenseMaster,
        stats,
        advancedInsights,
        expensePagination,
        expenseSummary,
        loading,
        deleteExpense,
        refreshExpenses,
        refreshExpenseMaster,
        refreshAvailableExpenseMaster,
        selectExpenseMaster,
        addExpenseMaster,
        updateExpenseMaster,
        deleteExpenseMaster,
    } = useExpenses();
    const { hasCapability, loadingCapabilities } = useTenantCapabilities();
    const canUseExpenses = hasCapability('expenses_basic');
    const canUseExpensesAdvanced = hasCapability('expenses_advanced');
    const isCAAccount = getAuthClaimsFromStorage()?.role === 'TENANT_CA';
    const { state, resetState } = useSystemState();

    const [search, setSearch] = useState('');
    const [selectedRange, setSelectedRange] = useState<RangeKey>('all');
    const [typeFilter, setTypeFilter] = useState<'ALL' | 'GENERAL' | 'SUPPLIER'>('ALL');
    const [paymentModeFilter, setPaymentModeFilter] = useState('ALL');
    const [pageSize, setPageSize] = useState(15);

    const [showModal, setShowModal] = useState(false);
    const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
    const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);
    const [customDates, setCustomDates] = useState({ start: '', end: '' });

    const [showMasterModal, setShowMasterModal] = useState(false);
    const [masterSearch, setMasterSearch] = useState('');
    const [selectedGlobalMasterIds, setSelectedGlobalMasterIds] = useState<string[]>([]);
    const [newMasterCategory, setNewMasterCategory] = useState('');
    const [newMasterDescription, setNewMasterDescription] = useState('');
    const [editingMasterId, setEditingMasterId] = useState<string | null>(null);
    const [editingMasterCategory, setEditingMasterCategory] = useState('');
    const [editingMasterDescription, setEditingMasterDescription] = useState('');

    const filteredAvailableMaster = useMemo(() => {
        const needle = masterSearch.trim().toLowerCase();
        if (!needle) return availableExpenseMaster;
        return availableAvailableFilter(availableExpenseMaster, needle);
    }, [availableExpenseMaster, masterSearch]);

    function availableAvailableFilter(list: typeof availableExpenseMaster, needle: string) {
        return list.filter((item) => {
            return (
                item.category.toLowerCase().includes(needle) ||
                String(item.description || '').toLowerCase().includes(needle)
            );
        });
    }

    const visibleTotal = Number(expenseSummary?.grossAmount || 0);
    const matchedRecords = Number(expensePagination.total || expenses.length);
    const topCategory = expenseSummary?.topCategory;
    const paymentBreakup = expenseSummary?.paymentModeBreakup || [];
    const gstInputCredit = Number(advancedInsights?.gstInputCredit || 0);
    const pageStart = matchedRecords === 0 ? 0 : (expensePagination.page - 1) * expensePagination.limit + 1;
    const pageEnd = Math.min(expensePagination.page * expensePagination.limit, matchedRecords);
    const hasActiveFilters =
        Boolean(search.trim()) ||
        selectedRange !== 'all' ||
        typeFilter !== 'ALL' ||
        paymentModeFilter !== 'ALL' ||
        Boolean(customDates.start) ||
        Boolean(customDates.end);

    const buildFilters = (overrides: Partial<ExpenseListFilters> = {}) => {
        return {
            paginated: true,
            page: 1,
            limit: pageSize,
            search: search.trim() || undefined,
            type: typeFilter !== 'ALL' ? typeFilter : undefined,
            paymentMode: paymentModeFilter !== 'ALL' ? paymentModeFilter : undefined,
            startDate: selectedRange === 'all' ? customDates.start || undefined : resolveRange(selectedRange).startDate,
            endDate: selectedRange === 'all' ? customDates.end || undefined : resolveRange(selectedRange).endDate,
            ...overrides,
        };
    };

    const requestPage = (page: number) => {
        void refreshExpenses(buildFilters({ page }));
    };

    const handleExportExpenses = () => {
        if (expenses.length === 0) {
            appNotify('No data to export for the current filters.', 'info');
            return;
        }

        const rows = expenses.map(r => ({
            Date: formatDate(r.date),
            Category: r.category,
            Type: r.type === 'SUPPLIER' ? 'Supplier' : 'General',
            Supplier: r.supplier?.name || 'Direct',
            'Payment Mode': r.paymentMode,
            Reference: r.referenceNo || '-',
            'Taxable Amount': Number(r.amount || 0).toFixed(2),
            'GST Amount': Number(r.gstAmount || 0).toFixed(2),
            'Total Amount': (Number(r.amount || 0) + Number(r.gstAmount || 0)).toFixed(2),
            Description: r.description || '',
            Attachment: r.attachmentUrl || ''
        }));

        const headers = Object.keys(rows[0]);
        const csvContent = [
            headers.join(','),
            ...rows.map(row => headers.map(h => `"${String(row[h as keyof typeof row]).replace(/"/g, '""')}"`).join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', `Expenses_Export_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        appNotify('Expenses exported as CSV.', 'success');
    };

    const clearFilters = () => {
        setSearch('');
        setSelectedRange('all');
        setTypeFilter('ALL');
        setPaymentModeFilter('ALL');
        setCustomDates({ start: '', end: '' });
        setPageSize(15);
    };

    const handleDeleteExpense = async (id: string) => {
        const confirmed = await appConfirm('Are you sure you want to delete this expense record?', {
            title: 'Delete Expense',
            confirmLabel: 'Delete',
            intent: 'danger',
        });
        if (!confirmed) return;
        await deleteExpense(id);
        if (selectedExpense?.id === id) setSelectedExpense(null);
    };

    const handleSaveMasterSelection = async () => {
        await selectExpenseMaster(selectedGlobalMasterIds);
        await Promise.all([refreshExpenseMaster(), refreshAvailableExpenseMaster()]);
        appNotify('Expense categories updated successfully.', 'success');
    };

    const handleAddManualMaster = async () => {
        if (!newMasterCategory.trim()) {
            appNotify('Category name is required.', 'error');
            return;
        }
        await addExpenseMaster({
            category: newMasterCategory.trim(),
            description: newMasterDescription.trim() || undefined,
        });
        setNewMasterCategory('');
        setNewMasterDescription('');
        await Promise.all([refreshExpenseMaster(), refreshAvailableExpenseMaster()]);
        appNotify('New custom category added.', 'success');
    };

    const handleSaveMasterEdit = async () => {
        if (!editingMasterId || !editingMasterCategory.trim()) return;
        await updateExpenseMaster(editingMasterId, {
            category: editingMasterCategory.trim(),
            description: editingMasterDescription.trim() || undefined,
        });
        setEditingMasterId(null);
        await Promise.all([refreshExpenseMaster(), refreshAvailableExpenseMaster()]);
        appNotify('Category updated.', 'success');
    };

    const startMasterEdit = (row: { id: string; category: string; description?: string | null }) => {
        setEditingMasterId(row.id);
        setEditingMasterCategory(row.category);
        setEditingMasterDescription(row.description || '');
    };

    if (state === 'ERROR') {
        return (
            <div className="flex min-h-[400px] items-center justify-center">
                <ErrorState onRetry={() => { resetState(); void refreshExpenses(buildFilters()); }} />
            </div>
        );
    }

    if (!loadingCapabilities && !canUseExpenses) {
        return (
            <ModuleLockedState
                moduleName="Expenses"
                reason="Your plan does not include expenses access. Upgrade to unlock expense management."
            />
        );
    }

    return (
        <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6 py-6 pb-12">
            {/* 1. Header */}
            <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                    <h1 className="text-[20px] font-semibold leading-6 text-gray-900">Expenses</h1>
                    <p className="mt-1 text-[13px] text-gray-500">
                        Track operational disbursements, vendor payments, and GST input tax credits.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {/* Preset Buttons */}
                    <div className="flex h-9 items-center rounded-md border border-gray-200 bg-white p-0.5 shadow-sm text-[12px]" aria-label="Date range">
                        {RANGE_OPTIONS.map((option) => (
                            <button
                                key={option.key}
                                type="button"
                                onClick={() => {
                                    setSelectedRange(option.key);
                                    if (option.key !== 'all') setCustomDates({ start: '', end: '' });
                                }}
                                className={`h-7 whitespace-nowrap rounded px-2.5 text-[11px] font-medium transition-colors ${
                                    selectedRange === option.key
                                        ? 'bg-blue-50 text-blue-700 font-semibold'
                                        : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                                }`}
                            >
                                {option.label}
                            </button>
                        ))}
                    </div>

                    {!isCAAccount && (
                        <>
                            <Button
                                variant="outline"
                                size="sm"
                                className="h-9 rounded-md px-3 text-[12px] border-gray-200 bg-white text-gray-700 hover:bg-gray-50 shadow-sm"
                                leftIcon={<Settings2 size={14} />}
                                onClick={() => setShowMasterModal(true)}
                            >
                                Categories
                            </Button>
                            <Button
                                variant="fresh"
                                size="sm"
                                className="h-9 rounded-md !bg-blue-600 px-3.5 text-[12px] font-medium text-white hover:!bg-blue-700 shadow-sm"
                                leftIcon={<Plus size={14} />}
                                onClick={() => {
                                    setEditingExpense(null);
                                    setShowModal(true);
                                }}
                            >
                                Add Expense
                            </Button>
                        </>
                    )}
                    <Button
                        variant="outline"
                        size="sm"
                        className="h-9 rounded-md px-3 text-[12px] border-gray-200 bg-white text-gray-700 hover:bg-gray-50 shadow-sm"
                        leftIcon={<Upload size={14} />}
                        onClick={handleExportExpenses}
                    >
                        Export CSV
                    </Button>
                </div>
            </header>

            {/* 2. Key Metrics Row */}
            <section aria-label="Key Expense Metrics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 mb-6">
                <div className="flex min-h-[96px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm">
                    <div className="flex items-center justify-between gap-3">
                        <span className="text-[12px] font-medium text-gray-500">Total Expenses</span>
                        <Wallet size={15} className="text-gray-500" />
                    </div>
                    <p className="text-[20px] font-semibold leading-tight tabular-nums text-gray-900 font-sans">
                        {formatCurrency(Number(stats?.total || 0))}
                    </p>
                    <p className="text-[11px] text-gray-400">All-time recorded burn</p>
                </div>

                <div className="flex min-h-[96px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm">
                    <div className="flex items-center justify-between gap-3">
                        <span className="text-[12px] font-medium text-gray-500">Period Outflow</span>
                        <TrendingDown size={15} className="text-rose-600" />
                    </div>
                    <p className="text-[20px] font-semibold leading-tight tabular-nums text-gray-900 font-sans">
                        {formatCurrency(visibleTotal)}
                    </p>
                    <p className="text-[11px] text-gray-400">{matchedRecords} filtered transactions</p>
                </div>

                <div className="flex min-h-[96px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm">
                    <div className="flex items-center justify-between gap-3">
                        <span className="text-[12px] font-medium text-gray-500">GST Input Tax Credit</span>
                        <ShieldCheck size={15} className="text-blue-600" />
                    </div>
                    <p className="text-[20px] font-semibold leading-tight tabular-nums text-gray-900 font-sans">
                        {canUseExpensesAdvanced ? formatCurrency(gstInputCredit) : 'PRO PACK'}
                    </p>
                    <p className="text-[11px] text-gray-400">Claimable ITC on purchases</p>
                </div>

                <div className="flex min-h-[96px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm">
                    <div className="flex items-center justify-between gap-3">
                        <span className="text-[12px] font-medium text-gray-500">Top Expense Category</span>
                        <BarChart3 size={15} className="text-amber-600" />
                    </div>
                    <p className="text-[20px] font-semibold leading-tight text-gray-900 truncate font-sans">
                        {topCategory?.category || 'None'}
                    </p>
                    <p className="text-[11px] text-gray-400">
                        {topCategory ? formatCurrency(Number(topCategory.total || 0)) : 'No recorded data'}
                    </p>
                </div>
            </section>

            {/* 3. Main Grid: Table (Left) + Details/Breakdown (Right) */}
            <div className="grid gap-6 lg:grid-cols-[1fr_360px] items-start">
                {/* Left Card: Transaction Table & Filter Bar */}
                <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                    {/* Filter Bar */}
                    <div className="p-4 border-b border-gray-100 bg-gray-50/50 flex flex-col gap-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                                <h2 className="text-sm font-semibold text-gray-900">Expense Transactions</h2>
                                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-600">
                                    {matchedRecords}
                                </span>
                            </div>

                            <div className="flex items-center gap-2">
                                {hasActiveFilters && (
                                    <button
                                        type="button"
                                        onClick={clearFilters}
                                        className="text-[12px] font-medium text-blue-600 hover:text-blue-700"
                                    >
                                        Reset filters
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Search & Selectors */}
                        <div className="grid gap-2 sm:grid-cols-[1fr_160px_160px]">
                            <div className="relative">
                                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="text"
                                    placeholder="Search description, vendor, ref..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="h-9 w-full rounded-md border border-gray-200 bg-white pl-9 pr-3 text-[13px] text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 outline-none transition-all"
                                />
                            </div>

                            <select
                                value={typeFilter}
                                onChange={(e) => setTypeFilter(e.target.value as any)}
                                className="h-9 rounded-md border border-gray-200 bg-white px-2.5 text-[12px] font-medium text-gray-700 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 outline-none cursor-pointer"
                            >
                                <option value="ALL">All Categories</option>
                                <option value="GENERAL">General Operational</option>
                                <option value="SUPPLIER">Supplier Expense</option>
                            </select>

                            <select
                                value={paymentModeFilter}
                                onChange={(e) => setPaymentModeFilter(e.target.value)}
                                className="h-9 rounded-md border border-gray-200 bg-white px-2.5 text-[12px] font-medium text-gray-700 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 outline-none cursor-pointer"
                            >
                                {PAYMENT_FILTERS.map((mode) => (
                                    <option key={mode} value={mode}>
                                        {mode === 'ALL' ? 'All Payment Modes' : mode}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Table View */}
                    {loading ? (
                        <div className="flex min-h-[360px] items-center justify-center">
                            <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-blue-600" />
                        </div>
                    ) : expenses.length === 0 ? (
                        <div className="p-12 text-center">
                            <EmptyState
                                title={hasActiveFilters ? 'No matching expenses' : 'No expenses recorded yet'}
                                message={
                                    hasActiveFilters
                                        ? 'Try broadening your search query or choosing another date range.'
                                        : 'Record your first operational disbursement to start tracking.'
                                }
                                action={
                                    !hasActiveFilters && !isCAAccount ? (
                                        <Button
                                            variant="fresh"
                                            size="sm"
                                            className="mt-3 h-9 rounded-md !bg-blue-600 px-3.5 text-[13px] text-white hover:!bg-blue-700 shadow-sm"
                                            onClick={() => {
                                                setEditingExpense(null);
                                                setShowModal(true);
                                            }}
                                            leftIcon={<Plus size={15} />}
                                        >
                                            Add Expense
                                        </Button>
                                    ) : undefined
                                }
                            />
                        </div>
                    ) : (
                        <div>
                            <div className="overflow-x-auto">
                                <table className="min-w-[700px] w-full text-left text-[12px]">
                                    <thead className="bg-gray-50 text-[11px] font-medium text-gray-500 uppercase tracking-wider">
                                        <tr>
                                            <th className="px-4 py-2.5">Date</th>
                                            <th className="px-4 py-2.5">Category</th>
                                            <th className="px-4 py-2.5">Vendor / Payee</th>
                                            <th className="px-4 py-2.5">Payment Mode</th>
                                            <th className="px-4 py-2.5 text-right">Taxable</th>
                                            <th className="px-4 py-2.5 text-right">GST</th>
                                            <th className="px-4 py-2.5 text-right">Total Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 text-gray-700">
                                        {expenses.map((row) => {
                                            const total = Number(row.amount || 0) + Number(row.gstAmount || 0);
                                            const isSelected = selectedExpense?.id === row.id;
                                            return (
                                                <tr
                                                    key={row.id}
                                                    onClick={() => setSelectedExpense(row)}
                                                    className={`h-11 cursor-pointer transition-colors ${
                                                        isSelected ? 'bg-blue-50/70 hover:bg-blue-50' : 'hover:bg-gray-50'
                                                    }`}
                                                >
                                                    <td className="px-4 text-gray-500 whitespace-nowrap">{formatDate(row.date)}</td>
                                                    <td className="px-4 font-medium text-gray-900">
                                                        <div className="flex items-center gap-1.5">
                                                            <span className={`h-1.5 w-1.5 rounded-full ${row.type === 'SUPPLIER' ? 'bg-rose-500' : 'bg-blue-500'}`} />
                                                            <span className="truncate max-w-[140px]">{row.category}</span>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 text-gray-700">
                                                        <div className="truncate max-w-[160px] font-medium" title={row.supplier?.name || 'Direct Expense'}>
                                                            {row.supplier?.name || 'Direct'}
                                                        </div>
                                                    </td>
                                                    <td className="px-4">
                                                        <span className="inline-flex rounded-full border border-gray-200 bg-gray-50 px-2 py-0.5 text-[11px] font-medium text-gray-600">
                                                            {row.paymentMode}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 text-right font-medium tabular-nums text-gray-600">
                                                        {formatCurrency(Number(row.amount || 0))}
                                                    </td>
                                                    <td className="px-4 text-right tabular-nums text-gray-500">
                                                        {Number(row.gstAmount || 0) > 0 ? formatCurrency(Number(row.gstAmount || 0)) : '—'}
                                                    </td>
                                                    <td className="px-4 text-right font-semibold tabular-nums text-gray-900">
                                                        {formatCurrency(total)}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {/* Pagination footer */}
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-gray-100 bg-gray-50/50 px-4 py-3 text-[12px] text-gray-500">
                                <div className="flex items-center gap-2">
                                    <span>Showing {pageStart} to {pageEnd} of {matchedRecords} entries</span>
                                    <span className="text-gray-300">|</span>
                                    <div className="flex items-center gap-1.5">
                                        <span>Rows:</span>
                                        <select
                                            value={pageSize}
                                            onChange={(e) => setPageSize(Number(e.target.value))}
                                            className="h-7 rounded border border-gray-200 bg-white px-2 text-[12px] text-gray-700 outline-none"
                                        >
                                            {PAGE_SIZE_OPTIONS.map((size) => (
                                                <option key={size} value={size}>{size}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        onClick={() => requestPage(Math.max(1, expensePagination.page - 1))}
                                        disabled={loading || expensePagination.page <= 1}
                                        className="inline-flex h-8 items-center justify-center rounded border border-gray-200 bg-white px-2.5 text-[12px] font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                                    >
                                        <ChevronLeft size={14} className="mr-1" /> Previous
                                    </button>
                                    <span className="px-2 text-[12px] text-gray-600 font-medium">
                                        Page {expensePagination.page} of {expensePagination.totalPages || 1}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => requestPage(Math.min(expensePagination.totalPages, expensePagination.page + 1))}
                                        disabled={loading || expensePagination.page >= expensePagination.totalPages}
                                        className="inline-flex h-8 items-center justify-center rounded border border-gray-200 bg-white px-2.5 text-[12px] font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                                    >
                                        Next <ChevronRight size={14} className="ml-1" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Right Column: Contextual Detail Card + Payment Breakdown */}
                <div className="space-y-5">
                    {/* Selected Expense Detail Card */}
                    <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                        <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3 bg-gray-50/50">
                            <h3 className="text-sm font-semibold text-gray-900">Expense Details</h3>
                            {selectedExpense && (
                                <span className="text-[14px] font-semibold tabular-nums text-gray-900 font-sans">
                                    {formatCurrency(Number(selectedExpense.amount || 0) + Number(selectedExpense.gstAmount || 0))}
                                </span>
                            )}
                        </div>

                        {selectedExpense ? (
                            <div className="p-4 space-y-4 text-[13px]">
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <p className="text-[11px] font-medium text-gray-500">Date</p>
                                        <p className="font-medium text-gray-900">{formatDate(selectedExpense.date)}</p>
                                    </div>
                                    <div>
                                        <p className="text-[11px] font-medium text-gray-500">Type</p>
                                        <p className="font-medium text-gray-900">
                                            {selectedExpense.type === 'SUPPLIER' ? 'Supplier Expense' : 'General Operational'}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-[11px] font-medium text-gray-500">Category</p>
                                        <p className="font-medium text-gray-900">{selectedExpense.category}</p>
                                    </div>
                                    <div>
                                        <p className="text-[11px] font-medium text-gray-500">Vendor</p>
                                        <p className="font-medium text-gray-900">{selectedExpense.supplier?.name || 'Direct'}</p>
                                    </div>
                                    <div>
                                        <p className="text-[11px] font-medium text-gray-500">Payment Mode</p>
                                        <p className="font-medium text-gray-900">{selectedExpense.paymentMode || '—'}</p>
                                    </div>
                                    <div>
                                        <p className="text-[11px] font-medium text-gray-500">Reference No</p>
                                        <p className="font-mono text-gray-900">{selectedExpense.referenceNo || '—'}</p>
                                    </div>
                                    <div>
                                        <p className="text-[11px] font-medium text-gray-500">Taxable Base</p>
                                        <p className="font-medium text-gray-900 tabular-nums">{formatCurrency(Number(selectedExpense.amount || 0))}</p>
                                    </div>
                                    <div>
                                        <p className="text-[11px] font-medium text-gray-500">GST Input (ITC)</p>
                                        <p className="font-medium text-indigo-600 tabular-nums">{formatCurrency(Number(selectedExpense.gstAmount || 0))}</p>
                                    </div>
                                </div>

                                {selectedExpense.description && (
                                    <div className="rounded-md bg-gray-50 p-3 border border-gray-100">
                                        <p className="text-[11px] font-medium text-gray-500 mb-1">Notes / Narration</p>
                                        <p className="text-[12px] text-gray-700 leading-relaxed">{selectedExpense.description}</p>
                                    </div>
                                )}

                                {selectedExpense.attachmentUrl && (
                                    <div className="flex items-center justify-between rounded-md bg-blue-50/60 p-3 border border-blue-100">
                                        <div className="flex items-center gap-2">
                                            <FileText size={15} className="text-blue-600" />
                                            <span className="text-[12px] font-medium text-blue-900">Receipt Evidence</span>
                                        </div>
                                        <a
                                            href={selectedExpense.attachmentUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-[12px] font-semibold text-blue-600 hover:text-blue-700"
                                        >
                                            View File
                                        </a>
                                    </div>
                                )}

                                {!isCAAccount && (
                                    <div className="flex items-center gap-2 pt-2 border-t border-gray-100">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setEditingExpense(selectedExpense);
                                                setShowModal(true);
                                            }}
                                            className="flex-1 h-8 rounded-md border border-gray-200 bg-white text-[12px] font-medium text-gray-700 hover:bg-gray-50 flex items-center justify-center gap-1.5 transition-colors"
                                        >
                                            <Edit size={13} /> Edit
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDeleteExpense(selectedExpense.id)}
                                            className="h-8 px-3 rounded-md border border-red-200 bg-red-50 text-[12px] font-medium text-red-600 hover:bg-red-100 flex items-center justify-center gap-1.5 transition-colors"
                                        >
                                            <Trash2 size={13} /> Delete
                                        </button>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="p-8 text-center text-gray-400 text-[12px]">
                                <FileText size={24} className="mx-auto mb-2 opacity-50" />
                                Select an expense entry to review line items and tax treatment.
                            </div>
                        )}
                    </div>

                    {/* Payment Mode Dispersal */}
                    <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                        <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3 bg-gray-50/50">
                            <h3 className="text-sm font-semibold text-gray-900">Payment Breakdown</h3>
                            <PieChart size={15} className="text-gray-400" />
                        </div>
                        <div className="p-4">
                            {paymentBreakup.length > 0 ? (
                                <div className="space-y-3">
                                    {paymentBreakup.slice(0, 5).map((row) => {
                                        const pct = visibleTotal > 0 ? Math.round((row.total / visibleTotal) * 100) : 0;
                                        return (
                                            <div key={row.paymentMode} className="space-y-1">
                                                <div className="flex items-center justify-between text-[12px]">
                                                    <span className="font-medium text-gray-800">{row.paymentMode}</span>
                                                    <span className="tabular-nums font-semibold text-gray-900">
                                                        {formatCurrency(Number(row.total || 0))}{' '}
                                                        <span className="font-normal text-gray-400">({pct}%)</span>
                                                    </span>
                                                </div>
                                                <div className="h-1.5 w-full rounded-full bg-gray-100 overflow-hidden">
                                                    <div
                                                        className="h-full bg-blue-600 rounded-full transition-all"
                                                        style={{ width: `${pct}%` }}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <p className="text-center text-[12px] text-gray-400 py-4">No payment distribution in period.</p>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Modal: Add/Edit Expense */}
            <PortalModal
                isOpen={showModal}
                onClose={() => {
                    setShowModal(false);
                    setEditingExpense(null);
                }}
                title={editingExpense ? 'Edit Expense Record' : 'Record New Expense'}
                size="xl"
            >
                <div className="p-6">
                    <ExpenseForm
                        initialData={editingExpense}
                        onClose={() => {
                            setShowModal(false);
                            setEditingExpense(null);
                        }}
                    />
                </div>
            </PortalModal>

            {/* Modal: Expense Categories / Master */}
            <PortalModal
                isOpen={showMasterModal}
                onClose={() => setShowMasterModal(false)}
                title="Expense Categories & Master Taxonomy"
                size="xl"
            >
                <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
                    <div className="grid gap-3 sm:grid-cols-3">
                        <div className="rounded-lg border border-gray-200 bg-gray-50/50 p-4">
                            <p className="text-[11px] font-medium text-gray-500">Standard Catalog</p>
                            <p className="text-[20px] font-semibold text-gray-900 mt-1">{filteredAvailableMaster.length}</p>
                        </div>
                        <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4">
                            <p className="text-[11px] font-medium text-blue-700">Selected Categories</p>
                            <p className="text-[20px] font-semibold text-blue-900 mt-1">{selectedGlobalMasterIds.length}</p>
                        </div>
                        <div className="rounded-lg border border-gray-200 bg-gray-50/50 p-4">
                            <p className="text-[11px] font-medium text-gray-500">Custom Business Categories</p>
                            <p className="text-[20px] font-semibold text-gray-900 mt-1">{expenseMaster.length}</p>
                        </div>
                    </div>

                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center justify-between">
                        <div className="relative flex-1 max-w-sm">
                            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input
                                type="text"
                                value={masterSearch}
                                onChange={(e) => setMasterSearch(e.target.value)}
                                placeholder="Search standard categories..."
                                className="h-9 w-full rounded-md border border-gray-200 bg-white pl-9 pr-3 text-[13px] outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10"
                            />
                        </div>
                        <Button
                            variant="fresh"
                            size="sm"
                            className="h-9 rounded-md !bg-blue-600 px-3.5 text-[13px] text-white hover:!bg-blue-700 shadow-sm"
                            onClick={handleSaveMasterSelection}
                            leftIcon={<ShieldCheck size={15} />}
                        >
                            Save Selection
                        </Button>
                    </div>

                    <div className="grid lg:grid-cols-2 gap-6">
                        {/* Standard Catalog */}
                        <div className="rounded-lg border border-gray-200 bg-white overflow-hidden shadow-sm">
                            <div className="border-b border-gray-100 bg-gray-50 px-4 py-2.5">
                                <h4 className="text-[12px] font-semibold text-gray-700">Standard Catalog</h4>
                            </div>
                            <div className="max-h-[300px] overflow-y-auto divide-y divide-gray-100 text-[12px]">
                                {filteredAvailableMaster.map((row) => {
                                    const checked = selectedGlobalMasterIds.includes(row.id);
                                    return (
                                        <label
                                            key={row.id}
                                            className={`flex items-start gap-3 p-3 cursor-pointer hover:bg-gray-50 transition-colors ${
                                                checked ? 'bg-blue-50/40' : ''
                                            }`}
                                        >
                                            <input
                                                type="checkbox"
                                                className="mt-0.5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                                checked={checked}
                                                onChange={(e) => {
                                                    if (e.target.checked) {
                                                        setSelectedGlobalMasterIds((curr) => Array.from(new Set([...curr, row.id])));
                                                    } else {
                                                        setSelectedGlobalMasterIds((curr) => curr.filter((id) => id !== row.id));
                                                    }
                                                }}
                                            />
                                            <div className="min-w-0 flex-1">
                                                <p className="font-medium text-gray-900">{row.category}</p>
                                                {row.description && (
                                                    <p className="text-[11px] text-gray-500 truncate mt-0.5">{row.description}</p>
                                                )}
                                            </div>
                                        </label>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Custom Categories */}
                        <div className="space-y-4">
                            <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm space-y-3">
                                <h4 className="text-[12px] font-semibold text-gray-700">Add Custom Category</h4>
                                <div className="grid grid-cols-2 gap-2">
                                    <input
                                        type="text"
                                        value={newMasterCategory}
                                        onChange={(e) => setNewMasterCategory(e.target.value)}
                                        placeholder="Category name"
                                        className="h-9 rounded-md border border-gray-200 px-3 text-[13px] outline-none focus:border-blue-500"
                                    />
                                    <input
                                        type="text"
                                        value={newMasterDescription}
                                        onChange={(e) => setNewMasterDescription(e.target.value)}
                                        placeholder="Description (optional)"
                                        className="h-9 rounded-md border border-gray-200 px-3 text-[13px] outline-none focus:border-blue-500"
                                    />
                                </div>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="w-full h-8 text-[12px] border-gray-200"
                                    onClick={handleAddManualMaster}
                                    leftIcon={<PlusCircle size={14} />}
                                >
                                    Add Category
                                </Button>
                            </div>

                            {/* Active Custom List */}
                            <div className="rounded-lg border border-gray-200 bg-white overflow-hidden shadow-sm">
                                <div className="border-b border-gray-100 bg-gray-50 px-4 py-2.5">
                                    <h4 className="text-[12px] font-semibold text-gray-700">Active Custom Categories</h4>
                                </div>
                                <div className="max-h-[180px] overflow-y-auto divide-y divide-gray-100 text-[12px]">
                                    {expenseMaster.length === 0 ? (
                                        <p className="p-4 text-center text-[12px] text-gray-400">No custom categories added.</p>
                                    ) : (
                                        expenseMaster.map((row) => {
                                            const isEditing = editingMasterId === row.id;
                                            return (
                                                <div key={row.id} className="flex items-center justify-between p-3">
                                                    {isEditing ? (
                                                        <div className="flex items-center gap-2 flex-1 mr-2">
                                                            <input
                                                                value={editingMasterCategory}
                                                                onChange={(e) => setEditingMasterCategory(e.target.value)}
                                                                className="h-7 rounded border border-gray-200 px-2 text-[12px] flex-1"
                                                            />
                                                            <button
                                                                type="button"
                                                                onClick={handleSaveMasterEdit}
                                                                className="text-xs font-semibold text-green-600 hover:text-green-700"
                                                            >
                                                                Save
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => setEditingMasterId(null)}
                                                                className="text-xs text-gray-400 hover:text-gray-600"
                                                            >
                                                                Cancel
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <>
                                                            <div>
                                                                <p className="font-medium text-gray-900">{row.category}</p>
                                                                {row.description && <p className="text-[11px] text-gray-500">{row.description}</p>}
                                                            </div>
                                                            <div className="flex items-center gap-2 text-xs">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => startMasterEdit(row)}
                                                                    className="text-blue-600 hover:text-blue-700 font-medium"
                                                                >
                                                                    Edit
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={async () => {
                                                                        const confirmed = await appConfirm('Delete this custom category?', {
                                                                            title: 'Delete Category',
                                                                            confirmLabel: 'Delete',
                                                                            intent: 'danger',
                                                                        });
                                                                        if (confirmed) {
                                                                            await deleteExpenseMaster(row.id);
                                                                            await Promise.all([refreshExpenseMaster(), refreshAvailableExpenseMaster()]);
                                                                        }
                                                                    }}
                                                                    className="text-red-600 hover:text-red-700 font-medium"
                                                                >
                                                                    Delete
                                                                </button>
                                                            </div>
                                                        </>
                                                    )}
                                                </div>
                                            );
                                        })
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </PortalModal>
        </div>
    );
}
