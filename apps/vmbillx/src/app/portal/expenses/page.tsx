'use client';

import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { useEffect, useMemo, useState } from 'react';
import { useExpenses } from '@/context/ExpenseContext';
import { useSystemState } from '@/context/SystemStateContext';
import { useTenantCapabilities } from '@/context/TenantCapabilitiesContext';
import { GlassTable } from '@/components/ui/GlassTable';
import { ExpenseForm } from '@/components/expenses/ExpenseForm';
import { EmptyState } from '@/components/system-states/EmptyState';
import { ErrorState } from '@/components/system-states/ErrorState';
import { ModuleLockedState } from '@/components/system-states/ModuleLockedState';
import {
    Plus,
    Trash2,
    Search,
    Wallet,
    Calendar,
    CreditCard,
    ArrowUpRight,
    FileText,
    Edit,
    Settings2,
    PlusCircle,
    Check
} from 'lucide-react';
import { appConfirm } from '@/lib/appDialog';
import { getAuthClaimsFromStorage } from '@/lib/auth/token';

export default function ExpensesPage() {
    const {
        expenses,
        expenseMaster,
        availableExpenseMaster,
        stats,
        advancedInsights,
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
    const [showModal, setShowModal] = useState(false);
    const [editingExpense, setEditingExpense] = useState<any>(null);
    const [selectedExpense, setSelectedExpense] = useState<any>(null);
    const [dateFilter, setDateFilter] = useState('month');
    const [showMasterModal, setShowMasterModal] = useState(false);
    const [masterSearch, setMasterSearch] = useState('');
    const [selectedGlobalMasterIds, setSelectedGlobalMasterIds] = useState<string[]>([]);
    const [newMasterCategory, setNewMasterCategory] = useState('');
    const [newMasterDescription, setNewMasterDescription] = useState('');
    const [editingMasterId, setEditingMasterId] = useState<string | null>(null);
    const [editingMasterCategory, setEditingMasterCategory] = useState('');
    const [editingMasterDescription, setEditingMasterDescription] = useState('');

    const handleFilterChange = (val: string) => {
        setDateFilter(val);
        const today = new Date();
        let start = new Date();

        if (val === 'today') {
            // Start is today
        } else if (val === 'week') {
            start.setDate(today.getDate() - 7);
        } else if (val === 'month') {
            start.setMonth(today.getMonth() - 1);
        } else if (val === 'all') {
            refreshExpenses({});
            return;
        }

        refreshExpenses({
            startDate: start.toISOString().split('T')[0],
            endDate: today.toISOString().split('T')[0]
        });
    };

    useEffect(() => {
        if (!showMasterModal) return;
        void refreshExpenseMaster();
        void refreshAvailableExpenseMaster();
    }, [showMasterModal]);

    useEffect(() => {
        if (!showMasterModal) return;
        setSelectedGlobalMasterIds(
            availableExpenseMaster
                .filter((item) => item.selected)
                .map((item) => item.id)
        );
    }, [availableExpenseMaster, showMasterModal]);

    const filteredAvailableMaster = useMemo(() => {
        const needle = masterSearch.trim().toLowerCase();
        if (!needle) return availableExpenseMaster;
        return availableExpenseMaster.filter((item) =>
            item.category.toLowerCase().includes(needle) ||
            String(item.description || '').toLowerCase().includes(needle)
        );
    }, [availableExpenseMaster, masterSearch]);

    const handleSaveMasterSelection = async () => {
        await selectExpenseMaster(selectedGlobalMasterIds);
        await Promise.all([refreshExpenseMaster(), refreshAvailableExpenseMaster()]);
    };

    const handleAddManualMaster = async () => {
        const category = newMasterCategory.trim();
        if (!category) {
            alert('Category is required');
            return;
        }
        await addExpenseMaster({
            category,
            description: newMasterDescription.trim() || undefined,
        });
        setNewMasterCategory('');
        setNewMasterDescription('');
        await Promise.all([refreshExpenseMaster(), refreshAvailableExpenseMaster()]);
    };

    const startMasterEdit = (row: any) => {
        setEditingMasterId(row.id);
        setEditingMasterCategory(row.category || '');
        setEditingMasterDescription(row.description || '');
    };

    const handleSaveMasterEdit = async () => {
        if (!editingMasterId) return;
        const category = editingMasterCategory.trim();
        if (!category) {
            alert('Category is required');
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
    };

    const filtered = expenses.filter(e =>
        e.category.toLowerCase().includes(search.toLowerCase()) ||
        (e.description && e.description.toLowerCase().includes(search.toLowerCase())) ||
        (e.supplier?.name?.toLowerCase().includes(search.toLowerCase()))
    );

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2,
        }).format(amount);
    };

    if (state === 'ERROR') {
        return (
            <div className="flex items-center justify-center h-full">
                <ErrorState onRetry={() => { resetState(); refreshExpenses(); }} />
            </div>
        );
    }

    if (loading && expenses.length === 0) {
        return (
            <div className="flex items-center justify-center h-full p-20">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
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
        <div className="flex flex-col h-[calc(100vh-100px)] space-y-4">
            <div className="rounded-2xl border p-5 md:p-6 admin-card-hover pt-10 md:pt-6" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--card-bg)' }}>
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                        <h1 className="text-2xl font-bold admin-section-title" style={{ color: 'var(--primary)' }}>Expenses</h1>
                        <p className="text-sm admin-section-subtitle">Track your general and supplier-based service costs.</p>
                    </div>
                    {!isCAAccount && (
                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                variant="ghost"
                                onClick={() => setShowMasterModal(true)}
                                leftIcon={<Settings2 size={16} />}
                            >
                                Expense Master
                            </Button>
                            <Button
                                variant="cosmos"
                                onClick={() => {
                                    setEditingExpense(null);
                                    setShowModal(true);
                                }}
                                leftIcon={<Plus size={16} />}
                            >
                                Add Expense
                            </Button>
                        </div>
                    )}
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <GlassCard className="p-5 flex items-center gap-4 bg-gradient-to-br from-indigo-500/10 to-[var(--card-bg)]">
                    <div className="w-12 h-12 rounded-xl bg-indigo-500/20 flex items-center justify-center text-indigo-400">
                        <Wallet size={24} />
                    </div>
                    <div>
                        <p className="text-xs font-medium text-[var(--text-secondary)] uppercase tracking-wider">Total Expenses</p>
                        <h3 className="text-xl font-bold text-[var(--text-primary)]">{formatCurrency(stats?.total || 0)}</h3>
                    </div>
                </GlassCard>

                <GlassCard className="p-5 flex items-center gap-4 bg-gradient-to-br from-emerald-500/10 to-[var(--card-bg)]">
                    <div className="w-12 h-12 rounded-xl bg-emerald-500/20 flex items-center justify-center text-emerald-400">
                        <Calendar size={24} />
                    </div>
                    <div>
                        <p className="text-xs font-medium text-[var(--text-secondary)] uppercase tracking-wider">Filtered Total</p>
                        <h3 className="text-xl font-bold text-[var(--text-primary)]">{formatCurrency(stats?.thisMonth || 0)}</h3>
                    </div>
                </GlassCard>

                <GlassCard className="p-5 flex items-center gap-4 bg-gradient-to-br from-blue-500/10 to-[var(--card-bg)]">
                    <div className="w-12 h-12 rounded-xl bg-blue-500/20 flex items-center justify-center text-blue-400">
                        <ArrowUpRight size={24} />
                    </div>
                    <div>
                        <p className="text-xs font-medium text-[var(--text-secondary)] uppercase tracking-wider">Avg Category Cost</p>
                        <h3 className="text-xl font-bold text-[var(--text-primary)]">
                            {formatCurrency(stats?.byCategory?.length ? (stats.total / stats.byCategory.length) : 0)}
                        </h3>
                    </div>
                </GlassCard>
            </div>

            {canUseExpensesAdvanced && (
                <GlassCard className="p-5 mb-6">
                    <div className="flex items-center justify-between mb-3">
                        <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">Advanced Expense Insights</h3>
                        <span className="text-xs font-semibold px-2 py-1 rounded bg-emerald-500/10 text-emerald-600">Enabled</span>
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                        <div className="rounded-lg border border-[var(--card-border)] p-4">
                            <p className="text-xs text-[var(--text-secondary)]">GST Input Credit</p>
                            <p className="text-xl font-black text-[var(--text-primary)] mt-1">
                                {formatCurrency(advancedInsights?.gstInputCredit || 0)}
                            </p>
                        </div>
                        <div className="rounded-lg border border-[var(--card-border)] p-4">
                            <p className="text-xs text-[var(--text-secondary)]">Top Category</p>
                            <p className="text-sm font-bold text-[var(--text-primary)] mt-1">
                                {advancedInsights?.topCategories?.[0]?.category || 'No data'}
                            </p>
                            <p className="text-xs text-[var(--text-secondary)] mt-1">
                                {formatCurrency(advancedInsights?.topCategories?.[0]?.total || 0)}
                            </p>
                        </div>
                        <div className="rounded-lg border border-[var(--card-border)] p-4">
                            <p className="text-xs text-[var(--text-secondary)]">Payment Mode Visibility</p>
                            <p className="text-sm font-bold text-[var(--text-primary)] mt-1">
                                {advancedInsights?.paymentModeBreakup?.length
                                    ? `${advancedInsights.paymentModeBreakup.length} modes tracked`
                                    : 'No split data'}
                            </p>
                        </div>
                    </div>
                </GlassCard>
            )}

            {/* Actions Bar */}
            <div className="flex items-center justify-between mb-6 bg-[var(--card-bg)] p-3 rounded-xl border border-[var(--card-border)]">
                <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={18} />
                    <input
                        type="text"
                        placeholder="Search categories, descriptions, or suppliers..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full pl-12 pr-4 py-2 bg-[var(--bg-secondary)] border-none rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                </div>
                <div className="flex items-center gap-2">
                    <select
                        value={dateFilter}
                        onChange={(e) => handleFilterChange(e.target.value)}
                        className="bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--text-secondary)] text-sm rounded-lg p-2 outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                        <option value="today">Today</option>
                        <option value="week">This Week</option>
                        <option value="month">This Month</option>
                        <option value="all">All Time</option>
                    </select>
                </div>
            </div>

            {/* Content & Table */}
            <div className="flex-1 overflow-auto flex flex-col">
                <GlassCard className="flex-1 overflow-auto flex flex-col border-[var(--card-border)] shadow-sm">
                    <div className="flex-1 overflow-auto flex flex-col">
                        {filtered.length === 0 ? (
                            <div className="flex-1 flex items-center justify-center p-10">
                                <EmptyState
                                    title={search ? "No Matches Found" : "No Records Found"}
                                    message={search
                                        ? `We couldn't find any results for "${search}".`
                                        : "There are no entries to display."
                                    }
                                    action={!search && !isCAAccount && (
                                        <Button
                                            variant="cosmos"
                                            onClick={() => {
                                                setEditingExpense(null);
                                                setShowModal(true);
                                            }}
                                            leftIcon={<Plus size={16} />}
                                        >
                                            Add First Expense
                                        </Button>
                                    )}
                                />
                            </div>
                        ) : (
                            <GlassTable
                                data={filtered}
                                columns={[
                                    {
                                        header: 'Date',
                                        accessorKey: 'date',
                                        render: (row) => (
                                            <div className="text-xs text-[var(--text-secondary)] font-medium">
                                                {new Date(row.date).toLocaleDateString('en-IN', {
                                                    day: '2-digit',
                                                    month: 'short',
                                                    year: 'numeric'
                                                })}
                                            </div>
                                        )
                                    },
                                    {
                                        header: 'Category',
                                        render: (row) => (
                                            <div className="flex flex-col">
                                                <span className={`text-xs font-bold px-2 py-1 rounded-full w-fit ${row.type === 'SUPPLIER'
                                                    ? 'bg-indigo-50 text-indigo-700'
                                                    : 'bg-emerald-50 text-emerald-700'
                                                    }`}>
                                                    {row.category}
                                                </span>
                                                {row.supplier && (
                                                    <span className="text-[10px] text-[var(--text-secondary)] mt-1 flex items-center gap-1">
                                                        Vendor: {row.supplier.name}
                                                    </span>
                                                )}
                                            </div>
                                        )
                                    },
                                    {
                                        header: 'Payment',
                                        render: (row) => (
                                            <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                                                <CreditCard size={14} className="text-[var(--text-muted)]" />
                                                {row.paymentMode}
                                                {row.referenceNo && <span className="text-[var(--text-muted)] font-mono">({row.referenceNo})</span>}
                                            </div>
                                        )
                                    },
                                    {
                                        header: 'Amount',
                                        render: (row) => (
                                            <div className="text-sm font-bold text-[var(--text-primary)]">
                                                {formatCurrency(Number(row.amount) + Number(row.gstAmount || 0))}
                                                {row.gstAmount !== null && Number(row.gstAmount) > 0 && (
                                                    <div className="text-[10px] text-[var(--text-muted)] font-normal">Incl. {formatCurrency(Number(row.gstAmount))} GST</div>
                                                )}
                                            </div>
                                        )
                                    },
                                    {
                                        header: 'Actions',
                                        render: (row) => (
                                            <div className="flex items-center gap-2">
                                                <button
                                                    onClick={() => setSelectedExpense(row)}
                                                    className="p-1.5 hover:bg-[var(--bg-secondary)] rounded text-[var(--text-secondary)]"
                                                    title="View Details"
                                                >
                                                    <FileText size={16} />
                                                </button>
                                                {!isCAAccount && (
                                                    <>
                                                        <button
                                                            onClick={() => {
                                                                setEditingExpense(row);
                                                                setShowModal(true);
                                                            }}
                                                            className="p-1.5 hover:bg-blue-50 rounded text-blue-500"
                                                            title="Edit Expense"
                                                        >
                                                            <Edit size={16} />
                                                        </button>
                                                        <button
                                                            onClick={async () => {
                                                                const confirmed = await appConfirm('Delete this expense?', {
                                                                    title: 'Delete Expense',
                                                                    confirmLabel: 'Delete',
                                                                    intent: 'danger',
                                                                });
                                                                if (confirmed) {
                                                                    await deleteExpense(row.id);
                                                                }
                                                            }}
                                                            className="p-1.5 hover:bg-red-50 rounded text-red-500"
                                                        >
                                                            <Trash2 size={16} />
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        )
                                    }
                                ]}
                            />
                        )}
                    </div>
                </GlassCard>
            </div >

            {/* Entry Modal */}
            {
                showModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-fade-in">
                        <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl shadow-2xl w-full max-w-xl overflow-auto">
                            <div className="px-6 py-4 border-b border-[var(--card-border)] flex justify-between items-center bg-[var(--bg-secondary)]">
                                <h2 className="font-bold text-lg text-[var(--text-primary)]">
                                    {editingExpense ? 'Edit Expense' : 'Record New Expense'}
                                </h2>
                                <button
                                    onClick={() => {
                                        setShowModal(false);
                                        setEditingExpense(null);
                                    }}
                                    className="text-[var(--text-muted)] hover:text-red-500"
                                >
                                    ✕
                                </button>
                            </div>
                            <div className="p-6">
                                <ExpenseForm
                                    initialData={editingExpense}
                                    onClose={() => {
                                        setShowModal(false);
                                        setEditingExpense(null);
                                    }}
                                />
                            </div>
                        </div>
                    </div>
                )
            }

            {showMasterModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-fade-in">
                    <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl shadow-2xl w-full max-w-5xl overflow-auto">
                        <div className="px-6 py-4 border-b border-[var(--card-border)] flex justify-between items-center bg-[var(--bg-secondary)]">
                            <h2 className="font-bold text-lg text-[var(--text-primary)]">Expense Master</h2>
                            <button
                                onClick={() => setShowMasterModal(false)}
                                className="text-[var(--text-muted)] hover:text-red-500"
                            >
                                ✕
                            </button>
                        </div>
                        <div className="p-6 space-y-5 max-h-[78vh] overflow-y-auto">
                            <div className="flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
                                <input
                                    type="text"
                                    value={masterSearch}
                                    onChange={(e) => setMasterSearch(e.target.value)}
                                    placeholder="Search global expense master..."
                                    className="w-full md:max-w-md px-3 py-2 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                                <Button variant="cosmos" onClick={handleSaveMasterSelection} leftIcon={<Check size={16} />}>
                                    Save Selection
                                </Button>
                            </div>

                            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                                <div className="rounded-xl border border-[var(--card-border)]">
                                    <div className="px-4 py-3 border-b border-[var(--card-border)] bg-[var(--bg-secondary)]">
                                        <h3 className="font-semibold text-[var(--text-primary)]">Global Expense Master (Select for Tenant)</h3>
                                    </div>
                                    <div className="max-h-[360px] overflow-auto">
                                        <table className="w-full text-sm">
                                            <thead className="sticky top-0 bg-[var(--bg-secondary)] text-[var(--text-secondary)] uppercase text-xs">
                                                <tr>
                                                    <th className="px-3 py-2 text-left">Select</th>
                                                    <th className="px-3 py-2 text-left">Category</th>
                                                    <th className="px-3 py-2 text-left">Description</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {filteredAvailableMaster.length === 0 ? (
                                                    <tr>
                                                        <td className="px-3 py-4 text-[var(--text-secondary)]" colSpan={3}>
                                                            No expense master rows found.
                                                        </td>
                                                    </tr>
                                                ) : (
                                                    filteredAvailableMaster.map((row) => {
                                                        const checked = selectedGlobalMasterIds.includes(row.id);
                                                        return (
                                                            <tr key={row.id} className="border-t border-[var(--card-border)]">
                                                                <td className="px-3 py-2">
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={checked}
                                                                        onChange={(e) => {
                                                                            if (e.target.checked) {
                                                                                setSelectedGlobalMasterIds((prev) => Array.from(new Set([...prev, row.id])));
                                                                            } else {
                                                                                setSelectedGlobalMasterIds((prev) => prev.filter((id) => id !== row.id));
                                                                            }
                                                                        }}
                                                                    />
                                                                </td>
                                                                <td className="px-3 py-2 font-semibold text-[var(--text-primary)]">{row.category}</td>
                                                                <td className="px-3 py-2 text-[var(--text-secondary)]">{row.description || '-'}</td>
                                                            </tr>
                                                        );
                                                    })
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                <div className="rounded-xl border border-[var(--card-border)]">
                                    <div className="px-4 py-3 border-b border-[var(--card-border)] bg-[var(--bg-secondary)]">
                                        <h3 className="font-semibold text-[var(--text-primary)]">Tenant Expense Master</h3>
                                    </div>
                                    <div className="p-4 border-b border-[var(--card-border)] space-y-2">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                            <input
                                                type="text"
                                                value={newMasterCategory}
                                                onChange={(e) => setNewMasterCategory(e.target.value)}
                                                placeholder="Category"
                                                className="px-3 py-2 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-indigo-500"
                                            />
                                            <input
                                                type="text"
                                                value={newMasterDescription}
                                                onChange={(e) => setNewMasterDescription(e.target.value)}
                                                placeholder="Description (optional)"
                                                className="px-3 py-2 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-indigo-500"
                                            />
                                        </div>
                                        <Button variant="fresh" onClick={handleAddManualMaster} leftIcon={<PlusCircle size={16} />}>
                                            Add To Tenant List
                                        </Button>
                                    </div>
                                    <div className="max-h-[280px] overflow-auto">
                                        <table className="w-full text-sm">
                                            <thead className="sticky top-0 bg-[var(--bg-secondary)] text-[var(--text-secondary)] uppercase text-xs">
                                                <tr>
                                                    <th className="px-3 py-2 text-left">Category</th>
                                                    <th className="px-3 py-2 text-left">Description</th>
                                                    <th className="px-3 py-2 text-left">Action</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {expenseMaster.length === 0 ? (
                                                    <tr>
                                                        <td className="px-3 py-4 text-[var(--text-secondary)]" colSpan={3}>
                                                            No tenant expense master rows.
                                                        </td>
                                                    </tr>
                                                ) : (
                                                    expenseMaster.map((row) => {
                                                        const isEditing = editingMasterId === row.id;
                                                        return (
                                                            <tr key={row.id} className="border-t border-[var(--card-border)]">
                                                                <td className="px-3 py-2">
                                                                    {isEditing ? (
                                                                        <input
                                                                            value={editingMasterCategory}
                                                                            onChange={(e) => setEditingMasterCategory(e.target.value)}
                                                                            className="w-full px-2 py-1 rounded border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--text-primary)]"
                                                                        />
                                                                    ) : (
                                                                        <span className="font-semibold text-[var(--text-primary)]">{row.category}</span>
                                                                    )}
                                                                </td>
                                                                <td className="px-3 py-2">
                                                                    {isEditing ? (
                                                                        <input
                                                                            value={editingMasterDescription}
                                                                            onChange={(e) => setEditingMasterDescription(e.target.value)}
                                                                            className="w-full px-2 py-1 rounded border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--text-primary)]"
                                                                        />
                                                                    ) : (
                                                                        <span className="text-[var(--text-secondary)]">{row.description || '-'}</span>
                                                                    )}
                                                                </td>
                                                                <td className="px-3 py-2">
                                                                    {isEditing ? (
                                                                        <div className="flex items-center gap-2">
                                                                            <button className="text-emerald-600 font-semibold hover:underline" onClick={() => { void handleSaveMasterEdit(); }}>
                                                                                Save
                                                                            </button>
                                                                            <button
                                                                                className="text-[var(--text-secondary)] hover:underline"
                                                                                onClick={() => {
                                                                                    setEditingMasterId(null);
                                                                                    setEditingMasterCategory('');
                                                                                    setEditingMasterDescription('');
                                                                                }}
                                                                            >
                                                                                Cancel
                                                                            </button>
                                                                        </div>
                                                                    ) : (
                                                                        <div className="flex items-center gap-2">
                                                                            <button className="text-blue-600 hover:underline" onClick={() => startMasterEdit(row)}>
                                                                                Edit
                                                                            </button>
                                                                            <button
                                                                                className="text-red-600 hover:underline"
                                                                                onClick={async () => {
                                                                                    const confirmed = await appConfirm(
                                                                                        'Delete this tenant expense master row?',
                                                                                        {
                                                                                            title: 'Delete Expense Master Row',
                                                                                            confirmLabel: 'Delete',
                                                                                            intent: 'danger',
                                                                                        },
                                                                                    );
                                                                                    if (!confirmed) return;
                                                                                    await deleteExpenseMaster(row.id);
                                                                                    await Promise.all([refreshExpenseMaster(), refreshAvailableExpenseMaster()]);
                                                                                }}
                                                                            >
                                                                                Delete
                                                                            </button>
                                                                        </div>
                                                                    )}
                                                                </td>
                                                            </tr>
                                                        );
                                                    })
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {selectedExpense && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-fade-in">
                    <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl shadow-2xl w-full max-w-xl overflow-auto">
                        <div className="px-6 py-4 border-b border-[var(--card-border)] flex justify-between items-center bg-[var(--bg-secondary)]">
                            <h2 className="font-bold text-lg text-[var(--text-primary)]">Expense Details</h2>
                            <button onClick={() => setSelectedExpense(null)} className="text-[var(--text-muted)] hover:text-red-500">✕</button>
                        </div>
                        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                            <div>
                                <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Date</p>
                                <p className="text-[var(--text-primary)]">{new Date(selectedExpense.date).toLocaleDateString('en-IN')}</p>
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Category</p>
                                <p className="text-[var(--text-primary)]">{selectedExpense.category || '-'}</p>
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Type</p>
                                <p className="text-[var(--text-primary)]">{selectedExpense.type || '-'}</p>
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Supplier</p>
                                <p className="text-[var(--text-primary)]">{selectedExpense.supplier?.name || '-'}</p>
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Payment Mode</p>
                                <p className="text-[var(--text-primary)]">{selectedExpense.paymentMode || '-'}</p>
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Reference No</p>
                                <p className="text-[var(--text-primary)]">{selectedExpense.referenceNo || '-'}</p>
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Amount</p>
                                <p className="text-[var(--text-primary)]">{formatCurrency(Number(selectedExpense.amount || 0))}</p>
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">GST Amount</p>
                                <p className="text-[var(--text-primary)]">{formatCurrency(Number(selectedExpense.gstAmount || 0))}</p>
                            </div>
                            <div className="sm:col-span-2">
                                <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Description</p>
                                <p className="text-[var(--text-primary)] whitespace-pre-wrap">{selectedExpense.description || '-'}</p>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div >
    );
}
