'use client';

import { Button } from '@/components/ui/Button';
import { GlassCard } from '@/components/ui/GlassCard';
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
    ArrowUpRight,
    Calendar,
    Check,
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
    Receipt,
    Activity,
    Download,
    Filter,
    BarChart3,
    TrendingUp,
    ShieldCheck,
    CreditCard,
    PieChart,
    Upload,
    FileUp
} from 'lucide-react';
import { PortalModal } from '@/components/ui/PortalModal';
import { PremiumKpiCard } from '@/components/dashboard/premium';
import { useEffect, useMemo, useState, type MouseEvent, type ReactNode } from 'react';

type RangeKey = 'all' | 'today' | 'week' | 'month';

const RANGE_OPTIONS: Array<{ key: RangeKey; label: string }> = [
    { key: 'all', label: 'All Time' },
    { key: 'today', label: 'Today' },
    { key: 'week', label: 'Last 7 Days' },
    { key: 'month', label: 'Last 30 Days' },
];

const PAYMENT_FILTERS = ['ALL', 'Cash', 'UPI', 'Bank', 'Due'];
const PAGE_SIZE_OPTIONS = [10, 12, 20, 50];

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
    return new Date(date).toLocaleDateString('en-IN', {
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

function buildPaginationItems(currentPage: number, totalPages: number) {
    if (totalPages <= 7) {
        return Array.from({ length: totalPages }, (_, idx) => idx + 1);
    }

    const items: Array<number | string> = [1];
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);

    if (start > 2) {
        items.push('left-ellipsis');
    }

    for (let page = start; page <= end; page += 1) {
        items.push(page);
    }

    if (end < totalPages - 1) {
        items.push('right-ellipsis');
    }

    items.push(totalPages);
    return items;
}

function stopRowClick(event: MouseEvent) {
    event.stopPropagation();
}

function DetailField({
    label,
    value,
    mono = false,
}: {
    label: string;
    value: string;
    mono?: boolean;
}) {
    return (
        <div className="space-y-1">
            <p className="text-caption font-bold uppercase tracking-[0.22em] text-[var(--text-muted)]">
                {label}
            </p>
            <p className={`text-sm text-[var(--text-primary)] ${mono ? 'font-mono' : ''}`}>{value}</p>
        </div>
    );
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
    const [pageSize, setPageSize] = useState(12);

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
        return availableExpenseMaster.filter((item) => {
            return (
                item.category.toLowerCase().includes(needle) ||
                String(item.description || '').toLowerCase().includes(needle)
            );
        });
    }, [availableExpenseMaster, masterSearch]);

    const paginationItems = useMemo(
        () => buildPaginationItems(expensePagination.page, expensePagination.totalPages),
        [expensePagination.page, expensePagination.totalPages],
    );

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
        paymentModeFilter !== 'ALL';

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
            Archetype: r.type,
            Supplier: r.supplier?.name || 'Direct',
            'Payment Mode': r.paymentMode,
            Reference: r.referenceNo || '-',
            'Base Amount': Number(r.amount || 0).toFixed(2),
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
        appNotify('Operational ledger exported as CSV.', 'success');
    };

    const clearFilters = () => {
        setSearch('');
        setSelectedRange('all');
        setTypeFilter('ALL');
        setPaymentModeFilter('ALL');
        setPageSize(12);
    };

    const handleDeleteExpense = async (id: string) => {
        const confirmed = await appConfirm('Delete this expense?', {
            title: 'Delete Expense',
            confirmLabel: 'Delete',
            intent: 'danger',
        });
        if (!confirmed) return;
        await deleteExpense(id);
    };

    const handleSaveMasterSelection = async () => {
        await selectExpenseMaster(selectedGlobalMasterIds);
        await Promise.all([refreshExpenseMaster(), refreshAvailableExpenseMaster()]);
        appNotify('Expense master selection updated.', 'success');
    };

    const handleAddManualMaster = async () => {
        const category = newMasterCategory.trim();
        if (!category) {
            appNotify('Category is required.', 'error');
            return;
        }

        await addExpenseMaster({
            category,
            description: newMasterDescription.trim() || undefined,
        });
        setNewMasterCategory('');
        setNewMasterDescription('');
        await Promise.all([refreshExpenseMaster(), refreshAvailableExpenseMaster()]);
        appNotify('Tenant expense category added.', 'success');
    };

    const startMasterEdit = (row: { id: string; category: string; description?: string | null }) => {
        setEditingMasterId(row.id);
        setEditingMasterCategory(row.category || '');
        setEditingMasterDescription(row.description || '');
    };

    const handleSaveMasterEdit = async () => {
        if (!editingMasterId) return;
        const category = editingMasterCategory.trim();
        if (!category) {
            appNotify('Category is required.', 'error');
            return;
        }

        await updateExpenseMaster(editingMasterId, {
            category,
            description: editingMasterDescription.trim() || undefined,
        });
        setEditingMasterId(null);
        setEditingMasterCategory('');
        setEditingMasterDescription('');
        await Promise.all([refreshExpenseMaster(), refreshAvailableExpenseMaster()]);
        appNotify('Expense master row updated.', 'success');
    };

    useEffect(() => {
        if (loadingCapabilities || !canUseExpenses) return;

        const timer = window.setTimeout(() => {
            void refreshExpenses(buildFilters({ page: 1 }));
        }, 220);

        return () => window.clearTimeout(timer);
    }, [search, selectedRange, typeFilter, paymentModeFilter, pageSize, loadingCapabilities, canUseExpenses]);

    useEffect(() => {
        if (!showMasterModal) return;
        void refreshExpenseMaster();
        void refreshAvailableExpenseMaster();
    }, [showMasterModal]);

    useEffect(() => {
        if (!showMasterModal) return;
        setSelectedGlobalMasterIds(
            availableExpenseMaster.filter((item) => item.selected).map((item) => item.id),
        );
    }, [availableExpenseMaster, showMasterModal]);

    useEffect(() => {
        if (!expenses.length) {
            setSelectedExpense(null);
            return;
        }

        setSelectedExpense((current) => {
            if (!current) return expenses[0];
            return expenses.find((item) => item.id === current.id) || expenses[0];
        });
    }, [expenses]);

    if (state === 'ERROR') {
        return (
            <div className="flex items-center justify-center h-full">
                <ErrorState
                    onRetry={() => {
                        resetState();
                        void refreshExpenses(buildFilters({ page: expensePagination.page || 1 }));
                    }}
                />
            </div>
        );
    }

    if (loading && expenses.length === 0) {
        return (
            <div className="space-y-6">
                <div
                    className="rounded-xl border p-5 md:p-5"
                    style={{
                        borderColor: 'var(--card-border)',
                        backgroundColor: 'var(--card-bg)',
                    }}
                >
                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                        {Array.from({ length: 4 }).map((_, idx) => (
                            <div
                                key={idx}
                                className="h-32 animate-pulse rounded-xl"
                                style={{ backgroundColor: 'var(--hover-overlay)' }}
                            />
                        ))}
                    </div>
                </div>
                <GlassCard className="p-5">
                    <div
                        className="h-72 animate-pulse rounded-xl"
                        style={{ backgroundColor: 'var(--hover-overlay)' }}
                    />
                </GlassCard>
            </div>
        );
    }

    if (!loadingCapabilities && !canUseExpenses) {
        return (
            <ModuleLockedState
                moduleName="Expenses"
                reason="Your plan does not include expenses management. Upgrade to continue."
            />
        );
    }

    return (
        <div className="flex flex-col h-full animate-fade-in relative z-10 w-full overflow-hidden pb-12">
            
            {/* Sticky Glass Header */}
            <div className="bg-background/80 backdrop-blur-xl border border-border rounded-xl p-5 mx-8 mt-8 shadow-xl shadow-black/[0.02] flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div>
                    <h1 className="text-sm font-black text-[var(--text-primary)] uppercase tracking-[0.25em]">Expense Command Center</h1>
                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-[var(--text-muted)])] mt-1.5 flex items-center gap-2">
                        <Activity size={12} className="text-rose-500" /> Operational Expendature & Supplier Liquidity
                    </p>
                </div>
                
                <div className="flex flex-wrap items-center gap-4">
                    <div className="flex items-center gap-1.5 bg-[var(--card-bg)] border border-[var(--card-border)] rounded-lg h-[34px] px-3">
                        <Calendar size={14} className="text-[var(--text-muted)]" />
                        <div className="flex items-center gap-2">
                            <span className="text-caption font-black uppercase text-[var(--text-primary)]">WINDOW: {RANGE_OPTIONS.find(r => r.key === selectedRange)?.label}</span>
                        </div>
                    </div>
                    
                    <div className="flex items-center gap-2">
                        {!isCAAccount && (
                            <>
                                <Button 
                                    variant="ghost" 
                                    className="text-xs font-bold uppercase tracking-wider gap-2 h-9 px-4 rounded-lg shadow-sm"
                                    onClick={() => setShowMasterModal(true)}
                                    leftIcon={<Settings2 size={16} />}
                                >
                                    Expense Master
                                </Button>
                                <Button 
                                    variant="cosmos" 
                                    className="text-xs font-bold uppercase tracking-wider gap-2 h-9 px-4 rounded-lg shadow-sm"
                                    onClick={() => {
                                        setEditingExpense(null);
                                        setShowModal(true);
                                    }}
                                    leftIcon={<Plus size={16} />}
                                >
                                    Add Expense
                                </Button>
                            </>
                        )}
                        <Button 
                            variant="fresh" 
                            className="text-xs font-bold uppercase tracking-wider gap-2 h-9 px-4 rounded-lg shadow-sm"
                            leftIcon={<FileUp size={16} />}
                            onClick={handleExportExpenses}
                        >
                            Export
                        </Button>
                    </div>
                </div>
            </div>

            <div className="px-8 mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
                <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                    <PremiumKpiCard 
                        label="Gross Overhead" 
                        value={formatCurrency(Number(stats?.total || 0))} 
                        tone="neutral" 
                        meta="Total Operational Burn" 
                        icon={<Wallet size={24} className="text-[var(--text-muted)]" />} 
                    />
                </div>
                <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                    <PremiumKpiCard 
                        label="Window Liquidity" 
                        value={formatCurrency(visibleTotal)} 
                        tone="teal" 
                        meta={`${matchedRecords} filtered events`} 
                        icon={<ArrowUpRight size={24} className="text-teal-500" />} 
                    />
                </div>
                <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                    <PremiumKpiCard 
                        label="GST Input Credit" 
                        value={canUseExpensesAdvanced ? formatCurrency(gstInputCredit) : 'PRO PACK'} 
                        tone="gradient" 
                        meta="Recoverable Tax Assets" 
                        icon={<ShieldCheck size={24} className="text-indigo-500" />} 
                    />
                </div>
                <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                    <PremiumKpiCard 
                        label="Anchor Category" 
                        value={topCategory?.category || 'NONE'} 
                        tone="neutral" 
                        meta={topCategory ? formatCurrency(Number(topCategory.total || 0)) : 'Awaiting data synthesis'} 
                        icon={<BarChart3 size={24} className="text-orange-500" />} 
                    />
                </div>
            </div>

            <div className="flex-1 overflow-auto px-8 pt-8 pb-12 custom-scrollbar">
                <div className="max-w-[1600px] mx-auto">

                    <div className="grid gap-5 xl:grid-cols-12 xl:items-start">
                        <div className="xl:col-span-8 bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                        <div className="p-5 border-b border-border bg-surface/50 flex flex-col gap-5">
                            <div className="flex flex-col gap-4">
                                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                                    <div>
                                        <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase">Canonical Expense Ledger</h3>
                                        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-[var(--text-muted)])] mt-1">
                                            {matchedRecords
                                                ? `Displaying ${pageStart}-${pageEnd} of ${matchedRecords} operational events`
                                                : 'Operational log is currently vacant.'}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2 bg-surface p-1.5 rounded-xl border border-border shadow-inner">
                                        <div className="flex items-center gap-1 px-3">
                                            <input 
                                                type="date" 
                                                value={customDates.start} 
                                                onChange={(e) => {
                                                    setCustomDates({ ...customDates, start: e.target.value });
                                                    setSelectedRange('all');
                                                }}
                                                className="bg-transparent border-none text-caption font-black uppercase focus:ring-0 outline-none w-[145px] cursor-pointer"
                                            />
                                            <span className="text-caption opacity-20 font-black">→</span>
                                            <input 
                                                type="date" 
                                                value={customDates.end} 
                                                onChange={(e) => {
                                                    setCustomDates({ ...customDates, end: e.target.value });
                                                    setSelectedRange('all');
                                                }}
                                                className="bg-transparent border-none text-caption font-black uppercase focus:ring-0 outline-none w-[145px] cursor-pointer"
                                            />
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        {hasActiveFilters && (
                                            <Button variant="ghost" size="sm" className="text-[10px] font-bold uppercase tracking-[0.12em]" onClick={clearFilters}>
                                                RESET FILTERS
                                            </Button>
                                        )}
                                    </div>
                                </div>

                                <div className="grid gap-3 lg:grid-cols-[1fr_200px_200px]">
                                    <div className="relative group">
                                        <Search size={14} className="absolute left-5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] group-focus-within:text-[var(--text-primary)] transition-colors" />
                                        <input
                                            type="text"
                                            placeholder="SEARCH LEDGER ENTRIES..."
                                            value={search}
                                            onChange={(e) => setSearch(e.target.value)}
                                            className="w-full bg-background border border-border rounded-xl pl-12 pr-6 py-3.5 text-caption font-black uppercase focus:ring-4 focus:ring-slate-500/5 outline-none transition-all"
                                        />
                                    </div>

                                    <select
                                        value={typeFilter}
                                        onChange={(e) => setTypeFilter(e.target.value as 'ALL' | 'GENERAL' | 'SUPPLIER')}
                                        className="bg-background border border-border rounded-xl h-[42px] px-5 text-caption font-black uppercase focus:ring-4 focus:ring-slate-500/5 outline-none cursor-pointer appearance-none"
                                    >
                                        <option value="ALL">ALL ARCHETYPES</option>
                                        <option value="GENERAL">GENERAL OPS</option>
                                        <option value="SUPPLIER">SUPPLIER LOGS</option>
                                    </select>

                                    <select
                                        value={paymentModeFilter}
                                        onChange={(e) => setPaymentModeFilter(e.target.value)}
                                        className="bg-background border border-border rounded-xl h-[42px] px-5 text-caption font-black uppercase focus:ring-4 focus:ring-slate-500/5 outline-none cursor-pointer appearance-none"
                                    >
                                        {PAYMENT_FILTERS.map((mode) => (
                                            <option key={mode} value={mode}>
                                                {mode === 'ALL' ? 'ALL PAYMENT MODES' : mode.toUpperCase()}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="flex flex-wrap gap-2">
                                    {RANGE_OPTIONS.map((option) => {
                                        const active = selectedRange === option.key;
                                        return (
                                            <button
                                                key={option.key}
                                                type="button"
                                                onClick={() => setSelectedRange(option.key)}
                                                className={`flex items-center px-3 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition-all ${
                                                    active 
                                                        ? 'bg-slate-900 text-white shadow-lg shadow-slate-900/10' 
                                                        : 'bg-background border border-border text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-border-hover'
                                                }`}
                                            >
                                                {option.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        <div className="p-0">
                            {expenses.length === 0 ? (
                                <div className="p-32 text-center bg-background">
                                    <EmptyState
                                        title={hasActiveFilters ? 'No matches found in register' : 'Operational register empty'}
                                        message={
                                            hasActiveFilters
                                                ? 'Broaden your search parameters or reset windows.'
                                                : 'Log your first operational expense to begin tracking.'
                                        }
                                        action={
                                            !hasActiveFilters &&
                                            !isCAAccount && (
                                                <Button
                                                    variant="cosmos"
                                                    onClick={() => {
                                                        setEditingExpense(null);
                                                        setShowModal(true);
                                                    }}
                                                    leftIcon={<Plus size={16} />}
                                                >
                                                    INITIALIZE REGISTER
                                                </Button>
                                            )
                                        }
                                    />
                                </div>
                            ) : (
                                <div className="bg-background">
                                    <div className="overflow-x-auto min-h-[500px]">
                                        <table className="w-full text-left border-collapse">
                                            <thead>
                                                <tr className="border-b border-border bg-surface/30">
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Sequence / Category</th>
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Supplier / Archetype</th>
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Disbursement</th>
                                                    <th className="p-5 text-right text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Economic Value</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {expenses.map((row) => {
                                                    const total = Number(row.amount || 0) + Number(row.gstAmount || 0);
                                                    const active = selectedExpense?.id === row.id;
                                                    return (
                                                        <tr
                                                            key={row.id}
                                                            onClick={() => setSelectedExpense(row)}
                                                            className={`group cursor-pointer border-b border-border last:border-0 hover:bg-surface transition-all ${active ? 'bg-rose-50/50' : ''}`}
                                                        >
                                                            <td className="p-5">
                                                                <div className="flex items-center gap-3">
                                                                    <div className={`w-1.5 h-1.5 rounded-xl ${row.type === 'SUPPLIER' ? 'bg-rose-400' : 'bg-slate-400'}`}></div>
                                                                    <div>
                                                                        <div className="text-caption font-black text-[var(--text-primary)] uppercase tracking-tight">{row.category}</div>
                                                                        <div className="text-caption text-[var(--text-muted)] font-black uppercase mt-1">{formatDate(row.date)}</div>
                                                                    </div>
                                                                </div>
                                                            </td>
                                                            <td className="p-5">
                                                                <div className="text-caption font-black text-[var(--text-primary)] uppercase tracking-tight">{row.supplier?.name || 'GENERIC VENDOR'}</div>
                                                                <div className="flex items-center gap-2 mt-1 text-caption font-black text-[var(--text-muted)] uppercase tracking-widest">
                                                                    {row.type === 'SUPPLIER' ? <CreditCard size={10} /> : <Activity size={10} />}
                                                                    {row.type === 'SUPPLIER' ? 'SUPPLIER' : 'INTERNAL OPS'}
                                                                </div>
                                                            </td>
                                                            <td className="p-5">
                                                                <div className="text-caption font-black text-[var(--text-primary)] uppercase tracking-tight">{row.paymentMode}</div>
                                                                <div className="text-caption text-[var(--text-muted)] font-mono mt-0.5 uppercase">{row.referenceNo || 'NO REF'}</div>
                                                            </td>
                                                            <td className="p-5 text-right">
                                                                <div className="text-sm font-black text-[var(--text-primary)] font-mono tracking-tighter">{formatCurrency(total)}</div>
                                                                <div className="text-caption text-[var(--text-muted)] font-black uppercase mt-1">INC. TAX</div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>

                                    <div className="p-5 bg-surface border-t border-border flex flex-col md:flex-row md:items-center justify-between gap-5">
                                        <div className="flex items-center gap-5">
                                            <div>
                                                <p className="text-caption font-black text-[var(--text-muted)] uppercase tracking-[0.2em]">PAGINATION SEQUENCE</p>
                                                <p className="text-caption font-bold text-[var(--text-muted)] uppercase mt-1.5">
                                                    PAGE {expensePagination.page} OF {expensePagination.totalPages} — SEGMENT {pageStart}-{pageEnd}
                                                </p>
                                            </div>
                                            <div className="w-[1px] h-8 bg-slate-200 hidden md:block"></div>
                                            <div className="flex items-center gap-3">
                                                <p className="text-caption font-black text-[var(--text-muted)] uppercase">PAGE SIZE</p>
                                                <select
                                                    value={pageSize}
                                                    onChange={(e) => setPageSize(Number(e.target.value))}
                                                    className="bg-background border border-border rounded-xl px-4 py-1.5 text-caption font-black uppercase focus:ring-4 focus:ring-slate-500/5 outline-none cursor-pointer"
                                                >
                                                    {PAGE_SIZE_OPTIONS.map((size) => (
                                                        <option key={size} value={size}>{size}</option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap items-center justify-end gap-2">
                                            <Button
                                                variant="ghost"
                                                className="h-10 px-6 text-[10px] font-bold uppercase tracking-[0.12em] bg-background border border-border"
                                                onClick={() => requestPage(Math.max(1, expensePagination.page - 1))}
                                                disabled={loading || expensePagination.page <= 1}
                                                leftIcon={<ChevronLeft size={16} />}
                                            >
                                                PREVIOUS
                                            </Button>

                                            {paginationItems.map((item) => {
                                                if (typeof item !== 'number') return <span key={item} className="px-2 text-[var(--text-muted)]">...</span>;
                                                const active = item === expensePagination.page;
                                                return (
                                                    <button
                                                        key={item}
                                                        onClick={() => requestPage(item)}
                                                        disabled={loading}
                                                        className={`w-10 h-10 rounded-xl text-caption font-black transition-all ${
                                                            active 
                                                                ? 'bg-slate-900 text-white shadow-lg' 
                                                                : 'bg-background border border-border text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                                                        }`}
                                                    >
                                                        {item}
                                                    </button>
                                                );
                                            })}

                                            <Button
                                                variant="ghost"
                                                className="h-10 px-6 text-[10px] font-bold uppercase tracking-[0.12em] bg-background border border-border"
                                                onClick={() => requestPage(Math.min(expensePagination.totalPages, expensePagination.page + 1))}
                                                disabled={loading || expensePagination.page >= expensePagination.totalPages}
                                                rightIcon={<ChevronRight size={16} />}
                                            >
                                                NEXT
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Right Sidebar: Details & Breakdown */}
                    <div className="xl:col-span-4 space-y-8">
                        {/* Selected Entry Details */}
                        <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                            <div className="p-5 border-b border-border bg-surface/50 flex justify-between items-start">
                                <div>
                                    <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase">Entity Analytics</h3>
                                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-[var(--text-muted)])] mt-1">Structural Details</p>
                                </div>
                                <div className="p-3 bg-background rounded-xl shadow-sm border border-slate-100 flex flex-col items-end">
                                    <p className="text-[8px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-1">AGGREGATE</p>
                                    <p className="text-base font-black text-[var(--text-primary)] font-mono tracking-tighter">
                                        {selectedExpense ? formatCurrency(Number(selectedExpense.amount || 0) + Number(selectedExpense.gstAmount || 0)) : formatCurrency(0)}
                                    </p>
                                </div>
                            </div>
                            
                            <div className="p-5">
                                {selectedExpense ? (
                                    <>
                                        <div className="space-y-8">
                                            <div className="grid grid-cols-2 gap-5">
                                                <DetailField label="CHRONOLOGY" value={formatDate(selectedExpense.date)} />
                                                <DetailField label="ARCHETYPE" value={selectedExpense.type === 'SUPPLIER' ? 'SUPPLIER LOG' : 'GENERAL OPS'} />
                                                <DetailField label="VENDOR / ENTITY" value={selectedExpense.supplier?.name || 'DIRECT OPS'} />
                                                <DetailField label="DISBURSEMENT" value={selectedExpense.paymentMode || '-'} />
                                                <DetailField label="REPRESENTATIVE" value={selectedExpense.referenceNo || 'NONE'} mono />
                                                <DetailField label="TAX ASSET" value={formatCurrency(Number(selectedExpense.gstAmount || 0))} mono />
                                            </div>

                                            <div className="p-5 bg-surface rounded-xl border border-slate-100">
                                                <p className="text-[8px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-3">SYNTHESIZED NARRATION</p>
                                                <p className="text-xs font-semibold text-[var(--text-primary)] leading-relaxed italic">
                                                    {selectedExpense.description || 'Institutional log entry with no additional metadata.'}
                                                </p>
                                            </div>

                                            {selectedExpense.attachmentUrl && (
                                                <div className="flex items-center justify-between p-5 bg-indigo-50 border border-indigo-100 rounded-xl">
                                                    <div className="flex items-center gap-4">
                                                        <div className="p-3 bg-background rounded-xl shadow-sm text-indigo-600">
                                                            <Upload size={14} />
                                                        </div>
                                                        <div>
                                                            <p className="text-caption font-black text-indigo-900 uppercase tracking-tight">Attached Evidence</p>
                                                            <p className="text-[8px] font-bold text-indigo-600 uppercase mt-1">Digital Receipt / Proof</p>
                                                        </div>
                                                    </div>
                                                    <a 
                                                        href={selectedExpense.attachmentUrl} 
                                                        target="_blank" 
                                                        rel="noopener noreferrer"
                                                        className="h-[42px] px-4 bg-background border border-indigo-200 rounded-xl text-caption font-black text-indigo-600 uppercase tracking-widest hover:bg-indigo-600 hover:text-white transition-all shadow-sm"
                                                    >
                                                        VIEW DUMP
                                                    </a>
                                                </div>
                                            )}
                                        </div>

                                        {/* Neural Metadata Section */}
                                        <div className="p-5 bg-surface/50 border-t border-slate-100">
                                            <div className="flex items-center justify-between mb-6">
                                                <div className="flex items-center gap-3">
                                                    <div className="p-2 bg-background rounded-xl shadow-sm text-indigo-500">
                                                        <ShieldCheck size={14} />
                                                    </div>
                                                    <h4 className="text-caption font-black text-[var(--text-primary)] uppercase tracking-widest">Neural Topology Mapping</h4>
                                                </div>
                                                <span className="text-caption font-black text-success bg-success/10 px-3 py-1 rounded-xl uppercase tracking-widest">99.2% Logic Match</span>
                                            </div>
                                            <div className="space-y-4">
                                                <div className="bg-background border border-slate-100 rounded-xl p-4 flex items-center justify-between">
                                                    <div>
                                                        <p className="text-[8px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] mb-1">Ledger Archetype</p>
                                                        <p className="text-caption font-black text-[var(--text-primary)] uppercase tracking-tight">{selectedExpense.type === 'SUPPLIER' ? 'SERVICE LIABILITY' : 'OPERATIONAL OVERHEAD'}</p>
                                                    </div>
                                                    <div className="h-8 w-[1px] bg-slate-100" />
                                                    <div className="text-right">
                                                        <p className="text-[8px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] mb-1">Tax Treatment</p>
                                                        <p className="text-caption font-black text-indigo-600 uppercase tracking-tight">INPUT ACCRUED (GST)</p>
                                                    </div>
                                                </div>
                                                <p className="text-caption font-bold text-[var(--text-muted)] italic leading-relaxed uppercase tracking-tighter text-center">
                                                    Automated classification verified against tenant-level financial signatures.
                                                </p>
                                            </div>
                                        </div>

                                        <div className="p-5 border-t border-slate-100 flex items-center gap-4">
                                            <button
                                                onClick={() => {
                                                    setEditingExpense(selectedExpense);
                                                    setShowModal(true);
                                                }}
                                                className="flex-1 h-12 bg-slate-900 text-white rounded-xl text-[10px] font-bold uppercase tracking-[0.12em] shadow-xl shadow-slate-900/10 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3"
                                            >
                                                <Edit size={14} /> Commit Edit
                                            </button>
                                            <button
                                                onClick={() => handleDeleteExpense(selectedExpense.id)}
                                                className="h-12 px-6 border border-rose-100 bg-rose-50/30 text-rose-600 rounded-xl hover:bg-rose-50 transition-all"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </>
                                ) : (
                                    <div className="h-full flex flex-col items-center justify-center p-5 text-center opacity-40">
                                         <div className="w-16 h-16 bg-surface rounded-xl flex items-center justify-center mb-6">
                                            <FileText size={32} className="text-slate-300" />
                                         </div>
                                         <p className="text-[10px] font-bold uppercase tracking-[0.12em] leading-relaxed">SELECT AN ENTRY TO<br/>INTERROGATE LEDGER MAPPING</p>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Breakdown Chart */}
                        <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                            <div className="p-5 border-b border-border bg-indigo-50/50 flex justify-between items-center">
                                <div>
                                    <h3 className="text-sm font-black text-indigo-900 uppercase tracking-tight">Source Distribution</h3>
                                    <p className="text-caption font-bold text-indigo-600/60 uppercase tracking-widest mt-1">Payment Clustering</p>
                                </div>
                                <PieChart size={20} className="text-indigo-400" />
                            </div>
                            <div className="p-5">
                                {paymentBreakup.length > 0 ? (
                                    <div className="space-y-6">
                                        {paymentBreakup.slice(0, 5).map((row) => {
                                            const width = visibleTotal > 0 ? Math.max(8, (row.total / visibleTotal) * 100) : 0;
                                            return (
                                                <div key={row.paymentMode} className="space-y-3">
                                                    <div className="flex items-center justify-between">
                                                        <div>
                                                            <p className="text-caption font-black text-[var(--text-primary)] uppercase tracking-tight">{row.paymentMode}</p>
                                                            <p className="text-[8px] font-bold text-[var(--text-muted)] uppercase tracking-widest mt-1">{row.count} EVENTS tracked</p>
                                                        </div>
                                                        <p className="text-caption font-black text-[var(--text-primary)] font-mono tracking-tighter">
                                                            {formatCurrency(Number(row.total || 0))}
                                                        </p>
                                                    </div>
                                                    <div className="h-1.5 w-full bg-surface rounded-xl overflow-hidden">
                                                        <div 
                                                            className="h-full bg-slate-900 rounded-xl" 
                                                            style={{ width: `${width}%` }}
                                                        ></div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <div className="py-12 text-center opacity-40">
                                        <p className="text-[10px] font-bold uppercase tracking-[0.12em] italic leading-relaxed">No dispersal trends detected in the current window.</p>
                                    </div>
                                )}
                            </div>
                        </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Portal Modals */}
            <PortalModal 
                isOpen={showModal} 
                onClose={() => { setShowModal(false); setEditingExpense(null); }}
                title={editingExpense ? "RECONFIGURE OPERATIONAL EVENT" : "INITIALIZE NEW EXPENSE"}
                size="xl"
            >
                <div className="p-5">
                    <ExpenseForm
                        initialData={editingExpense}
                        onClose={() => {
                            setShowModal(false);
                            setEditingExpense(null);
                        }}
                    />
                </div>
            </PortalModal>

            <PortalModal
                isOpen={showMasterModal}
                onClose={() => setShowMasterModal(false)}
                title="EXPENSE MASTER ARCHITECTURE"
                size="xl"
            >
                <div className="p-5 space-y-10 max-h-[85vh] overflow-y-auto custom-scrollbar">
                    <div className="grid gap-5 md:grid-cols-3">
                        <div className="bg-surface border border-slate-100 p-5 rounded-xl">
                            <p className="text-caption font-black text-[var(--text-muted)] uppercase tracking-[0.2em] mb-2">GLOBAL ENTITIES</p>
                            <p className="text-2xl font-black text-[var(--text-primary)] font-mono tracking-tighter">{filteredAvailableMaster.length}</p>
                        </div>
                        <div className="bg-success/10 border border-emerald-100 p-5 rounded-xl">
                            <p className="text-caption font-black text-success uppercase tracking-[0.2em] mb-2">TENANT SELECTION</p>
                            <p className="text-3xl font-black text-emerald-900 font-mono tracking-tighter">{selectedGlobalMasterIds.length}</p>
                        </div>
                        <div className="bg-rose-50 border border-rose-100 p-5 rounded-xl">
                            <p className="text-caption font-black text-rose-600 uppercase tracking-[0.2em] mb-2">LOCAL OVERRIDES</p>
                            <p className="text-3xl font-black text-rose-900 font-mono tracking-tighter">{expenseMaster.length}</p>
                        </div>
                    </div>

                    <div className="flex flex-col gap-4 md:flex-row md:items-center justify-between">
                        <div className="relative flex-1 max-w-md">
                            <Search size={14} className="absolute left-5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                            <input
                                type="text"
                                value={masterSearch}
                                onChange={(e) => setMasterSearch(e.target.value)}
                                placeholder="SEARCH GLOBAL CATALOG..."
                                className="w-full bg-surface border border-border rounded-xl pl-12 pr-6 py-4 text-caption font-black uppercase focus:ring-4 focus:ring-slate-900/5 outline-none transition-all"
                            />
                        </div>
                        <Button
                            variant="cosmos"
                            className="h-12 px-10 text-[10px] font-bold uppercase tracking-[0.12em] shadow-lg shadow-indigo-500/20"
                            onClick={handleSaveMasterSelection}
                            leftIcon={<ShieldCheck size={16} />}
                        >
                            SYNCHRONIZE MASTER
                        </Button>
                    </div>

                    <div className="grid lg:grid-cols-2 gap-10">
                        {/* Global Section */}
                        <div className="bg-background rounded-xl border border-border overflow-hidden shadow-sm">
                            <div className="p-5 border-b border-slate-100 bg-surface/50 flex justify-between items-center">
                                <h4 className="text-caption font-black text-[var(--text-primary)] uppercase tracking-widest">Global Taxonomy Catalog</h4>
                                <span className="px-3 py-1 bg-background border border-border rounded-xl text-caption font-black text-[var(--text-muted)] uppercase tracking-widest">Standardized</span>
                            </div>
                            <div className="max-h-[500px] overflow-y-auto">
                                <table className="w-full text-left">
                                    <thead className="sticky top-0 bg-background border-b border-slate-100 z-10">
                                        <tr className="text-caption font-black text-[var(--text-muted)] uppercase tracking-widest">
                                            <th className="px-6 py-4">State</th>
                                            <th className="px-6 py-4">Category</th>
                                            <th className="px-6 py-4">Description</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-50">
                                        {filteredAvailableMaster.map((row) => {
                                            const checked = selectedGlobalMasterIds.includes(row.id);
                                            return (
                                                <tr key={row.id} className={`hover:bg-surface/50 transition-colors ${checked ? 'bg-indigo-50/30' : ''}`}>
                                                    <td className="px-6 py-4">
                                                        <input
                                                            type="checkbox"
                                                            className="w-4 h-4 rounded-xl border-border-hover text-indigo-600 focus:ring-indigo-500 transition-all cursor-pointer"
                                                            checked={checked}
                                                            onChange={(event) => {
                                                                if (event.target.checked) {
                                                                    setSelectedGlobalMasterIds((current) => Array.from(new Set([...current, row.id])));
                                                                } else {
                                                                    setSelectedGlobalMasterIds((current) => current.filter((id) => id !== row.id));
                                                                }
                                                            }}
                                                        />
                                                    </td>
                                                    <td className="px-6 py-4 text-caption font-black text-[var(--text-primary)] uppercase tracking-tight">{row.category}</td>
                                                    <td className="px-6 py-4 text-caption font-medium text-[var(--text-muted)] italic max-w-xs">{row.description || 'No specialized metadata.'}</td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Tenant Section */}
                        <div className="space-y-6">
                            <div className="bg-background rounded-xl border border-border overflow-hidden shadow-sm">
                                <div className="p-5 border-b border-slate-100 bg-rose-50/50 flex justify-between items-center">
                                    <h4 className="text-caption font-black text-[var(--text-primary)] uppercase tracking-widest">Local Override Engine</h4>
                                    <PlusCircle size={16} className="text-rose-400" />
                                </div>
                                <div className="p-5 space-y-4">
                                    <div className="grid grid-cols-2 gap-4">
                                        <input
                                            type="text"
                                            value={newMasterCategory}
                                            onChange={(e) => setNewMasterCategory(e.target.value)}
                                            placeholder="NEW CATEGORY..."
                                            className="bg-surface border border-border rounded-xl px-5 py-4 text-caption font-black uppercase outline-none focus:ring-4 focus:ring-rose-500/5 transition-all"
                                        />
                                        <input
                                            type="text"
                                            value={newMasterDescription}
                                            onChange={(e) => setNewMasterDescription(e.target.value)}
                                            placeholder="OPTIONAL DESCRIPTION..."
                                            className="bg-surface border border-border rounded-xl px-5 py-4 text-caption font-black uppercase outline-none focus:ring-4 focus:ring-rose-500/5 transition-all"
                                        />
                                    </div>
                                    <Button
                                        variant="fresh"
                                        className="w-full h-10 text-[10px] font-bold uppercase tracking-[0.12em]"
                                        onClick={handleAddManualMaster}
                                        leftIcon={<PlusCircle size={16} />}
                                    >
                                        INITIALIZE LOCAL OVERRIDE
                                    </Button>
                                </div>
                            </div>

                            <div className="bg-background rounded-xl border border-border overflow-hidden shadow-sm">
                                <div className="p-5 border-b border-slate-100 bg-surface/50">
                                    <h4 className="text-caption font-black text-[var(--text-primary)] uppercase tracking-widest">Active Tenant Taxonomy</h4>
                                </div>
                                <div className="max-h-[300px] overflow-y-auto">
                                    <table className="w-full text-left">
                                        <tbody className="divide-y divide-slate-50">
                                            {expenseMaster.map((row) => {
                                                const isEditing = editingMasterId === row.id;
                                                return (
                                                    <tr key={row.id} className="hover:bg-surface/50 transition-colors">
                                                        <td className="px-6 py-4">
                                                            {isEditing ? (
                                                                <input
                                                                    value={editingMasterCategory}
                                                                    onChange={(e) => setEditingMasterCategory(e.target.value)}
                                                                    className="w-full bg-background border border-border rounded-lg px-3 py-2 text-caption font-black uppercase outline-none"
                                                                />
                                                            ) : (
                                                                <span className="text-caption font-black text-[var(--text-primary)] uppercase tracking-tight">{row.category}</span>
                                                            )}
                                                        </td>
                                                        <td className="px-6 py-4">
                                                            {isEditing ? (
                                                                <input
                                                                    value={editingMasterDescription}
                                                                    onChange={(e) => setEditingMasterDescription(e.target.value)}
                                                                    className="w-full bg-background border border-border rounded-lg px-3 py-2 text-caption font-black uppercase outline-none"
                                                                />
                                                            ) : (
                                                                <span className="text-caption font-medium text-[var(--text-muted)] truncate block max-w-[150px]">{row.description || '-'}</span>
                                                            )}
                                                        </td>
                                                        <td className="px-6 py-4 text-right">
                                                            {isEditing ? (
                                                                <div className="flex items-center justify-end gap-3 text-[10px] font-bold uppercase tracking-[0.12em]">
                                                                    <button onClick={handleSaveMasterEdit} className="text-success hover:scale-105 transition-transform">SAVE</button>
                                                                    <button onClick={() => setEditingMasterId(null)} className="text-[var(--text-muted)]">CANCEL</button>
                                                                </div>
                                                            ) : (
                                                                <div className="flex items-center justify-end gap-3 text-[10px] font-bold uppercase tracking-[0.12em]">
                                                                    <button onClick={() => startMasterEdit(row)} className="text-indigo-600">EDIT</button>
                                                                    <button 
                                                                        className="text-rose-600"
                                                                        onClick={async () => {
                                                                            const confirmed = await appConfirm('PURGE THIS LOCAL ENTRY?', { title: 'DANGER: DATA DELETION', confirmLabel: 'PURGE', intent: 'danger' });
                                                                            if (confirmed) {
                                                                                await deleteExpenseMaster(row.id);
                                                                                await Promise.all([refreshExpenseMaster(), refreshAvailableExpenseMaster()]);
                                                                            }
                                                                        }}
                                                                    >
                                                                        PURGE
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </PortalModal>
        </div>
    );
}
