'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useSuppliers } from '@/context/SupplierContext';
import { useExpenses } from '@/context/ExpenseContext';
import { CheckCircle, CreditCard, Info, Wallet } from 'lucide-react';
import { appNotify } from '@/lib/appDialog';

interface ExpenseFormProps {
    onClose: () => void;
    initialData?: any;
}

const PAYMENT_MODES = ['Cash', 'UPI', 'Bank', 'Due'];
const CUSTOM_CATEGORY_VALUE = '__custom__';

function toDateInputValue(date: Date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function toNumber(value: string) {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
}

export function ExpenseForm({ onClose, initialData }: ExpenseFormProps) {
    const { suppliers } = useSuppliers();
    const { addExpense, updateExpense, expenseMaster } = useExpenses();
    const [loading, setLoading] = useState(false);

    const categoryOptions = useMemo(() => {
        const fromMaster = expenseMaster.map((item) => item.category).filter(Boolean);
        return Array.from(new Set(fromMaster)).sort((a, b) => a.localeCompare(b));
    }, [expenseMaster]);

    const [form, setForm] = useState({
        type: 'GENERAL' as 'GENERAL' | 'SUPPLIER',
        category: '',
        supplierId: '',
        amount: '',
        gstAmount: '0',
        date: toDateInputValue(new Date()),
        paymentMode: 'Cash',
        referenceNo: '',
        description: '',
    });

    useEffect(() => {
        if (!initialData) return;
        setForm({
            type: initialData.type || 'GENERAL',
            category: initialData.category || '',
            supplierId: initialData.supplierId || '',
            amount: String(initialData.amount || ''),
            gstAmount: String(initialData.gstAmount || '0'),
            date: initialData.date ? toDateInputValue(new Date(initialData.date)) : toDateInputValue(new Date()),
            paymentMode: initialData.paymentMode || 'Cash',
            referenceNo: initialData.referenceNo || '',
            description: initialData.description || '',
        });
    }, [initialData]);

    useEffect(() => {
        if (initialData) return;
        if (form.category.trim()) return;
        if (!categoryOptions.length) return;
        setForm((prev) => ({
            ...prev,
            category: categoryOptions[0],
        }));
    }, [categoryOptions, form.category, initialData]);

    const selectedCategoryHint = useMemo(() => {
        const matched = expenseMaster.find(
            (item) => item.category.toLowerCase() === form.category.trim().toLowerCase(),
        );
        return matched?.description || '';
    }, [expenseMaster, form.category]);
    const matchedCategoryOption = useMemo(() => {
        return (
            categoryOptions.find(
                (item) => item.toLowerCase() === form.category.trim().toLowerCase(),
            ) || null
        );
    }, [categoryOptions, form.category]);
    const showCustomCategoryInput = categoryOptions.length === 0 || !matchedCategoryOption;

    const totalWithGst = toNumber(form.amount) + toNumber(form.gstAmount);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!form.category.trim()) {
            appNotify('Choose or enter an expense category.', 'error');
            return;
        }

        if (!form.amount || toNumber(form.amount) <= 0) {
            appNotify('Please enter a valid amount.', 'error');
            return;
        }

        if (form.type === 'SUPPLIER' && !form.supplierId) {
            appNotify('Please select a supplier.', 'error');
            return;
        }

        setLoading(true);
        try {
            const payload = {
                ...form,
                category: form.category.trim(),
                supplierId: form.type === 'SUPPLIER' ? form.supplierId : '',
                amount: toNumber(form.amount),
                gstAmount: toNumber(form.gstAmount),
            };

            if (initialData?.id) {
                await updateExpense(initialData.id, payload);
            } else {
                await addExpense(payload);
            }
            onClose();
        } catch (error) {
            console.error(error);
            appNotify('Unable to save expense.', 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-5">
            <div
                className="rounded-2xl border p-4"
                style={{
                    borderColor: 'var(--card-border)',
                    background:
                        'linear-gradient(135deg, rgba(20, 184, 166, 0.12) 0%, rgba(249, 115, 22, 0.08) 100%)',
                }}
            >
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--text-secondary)]">
                            Expense Snapshot
                        </p>
                        <h3 className="mt-1 text-xl font-bold text-[var(--text-primary)]">
                            {initialData?.id ? 'Update this entry' : 'Create a clear expense record'}
                        </h3>
                        <p className="mt-1 text-sm text-[var(--text-secondary)]">
                            Keep the category simple and tag supplier-linked costs explicitly.
                        </p>
                    </div>
                    <div className="rounded-2xl border border-white/40 bg-white/50 px-4 py-3 text-right shadow-sm">
                        <div className="flex items-center justify-end gap-2 text-[var(--text-secondary)]">
                            <Wallet size={16} />
                            <span className="text-xs font-semibold uppercase tracking-wider">Total payable</span>
                        </div>
                        <p className="mt-1 text-2xl font-black text-[var(--text-primary)]">
                            ₹{totalWithGst.toFixed(2)}
                        </p>
                    </div>
                </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                        Expense Type
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                        {[
                            {
                                value: 'GENERAL' as const,
                                label: 'General',
                                note: 'Office, fuel, rent, utilities',
                            },
                            {
                                value: 'SUPPLIER' as const,
                                label: 'Supplier',
                                note: 'Vendor service or outsourced cost',
                            },
                        ].map((option) => {
                            const active = form.type === option.value;
                            return (
                                <button
                                    key={option.value}
                                    type="button"
                                    onClick={() =>
                                        setForm((prev) => ({
                                            ...prev,
                                            type: option.value,
                                            supplierId: option.value === 'SUPPLIER' ? prev.supplierId : '',
                                        }))
                                    }
                                    className={`rounded-xl border px-4 py-3 text-left transition-colors ${
                                        active ? 'shadow-sm' : ''
                                    }`}
                                    style={{
                                        borderColor: active ? 'var(--primary)' : 'var(--input-border)',
                                        backgroundColor: active ? 'rgba(20, 184, 166, 0.10)' : 'var(--input-bg)',
                                    }}
                                >
                                    <p className="font-semibold text-[var(--text-primary)]">{option.label}</p>
                                    <p className="mt-1 text-xs text-[var(--text-secondary)]">{option.note}</p>
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                        Date
                    </label>
                    <input
                        type="date"
                        className="mt-2 w-full rounded-xl border px-3 py-3 outline-none transition focus:ring-2"
                        style={{
                            borderColor: 'var(--input-border)',
                            backgroundColor: 'var(--input-bg)',
                            color: 'var(--text-primary)',
                        }}
                        value={form.date}
                        onChange={(e) => setForm((prev) => ({ ...prev, date: e.target.value }))}
                    />
                </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                        Category
                    </label>
                    <select
                        className="mt-2 w-full rounded-xl border px-3 py-3 outline-none transition focus:ring-2"
                        style={{
                            borderColor: 'var(--input-border)',
                            backgroundColor: 'var(--input-bg)',
                            color: 'var(--text-primary)',
                        }}
                        value={matchedCategoryOption || CUSTOM_CATEGORY_VALUE}
                        onChange={(e) => {
                            const value = e.target.value;
                            setForm((prev) => ({
                                ...prev,
                                category: value === CUSTOM_CATEGORY_VALUE ? '' : value,
                            }));
                        }}
                    >
                        {categoryOptions.map((category) => (
                            <option key={category} value={category}>
                                {category}
                            </option>
                        ))}
                        <option value={CUSTOM_CATEGORY_VALUE}>Other / Custom Category</option>
                    </select>
                    {showCustomCategoryInput && (
                        <input
                            className="mt-3 w-full rounded-xl border px-3 py-3 outline-none transition focus:ring-2"
                            style={{
                                borderColor: 'var(--input-border)',
                                backgroundColor: 'var(--input-bg)',
                                color: 'var(--text-primary)',
                            }}
                            value={form.category}
                            onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                            placeholder="Type a new category"
                        />
                    )}
                    <p className="mt-2 text-xs text-[var(--text-secondary)]">
                        {selectedCategoryHint || 'Use a short category name so it stays visible in the register.'}
                    </p>
                </div>

                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                        Payment Mode
                    </label>
                    <div className="relative mt-2">
                        <CreditCard
                            size={16}
                            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                        />
                        <select
                            className="w-full rounded-xl border py-3 pl-10 pr-3 outline-none transition focus:ring-2"
                            style={{
                                borderColor: 'var(--input-border)',
                                backgroundColor: 'var(--input-bg)',
                                color: 'var(--text-primary)',
                            }}
                            value={form.paymentMode}
                            onChange={(e) => setForm((prev) => ({ ...prev, paymentMode: e.target.value }))}
                        >
                            {PAYMENT_MODES.map((mode) => (
                                <option key={mode} value={mode}>
                                    {mode}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>

            {form.type === 'SUPPLIER' && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4">
                    <label className="block text-xs font-bold uppercase tracking-wider text-amber-700">
                        Supplier
                    </label>
                    <select
                        className="mt-2 w-full rounded-xl border border-amber-200 bg-white px-3 py-3 text-[var(--text-primary)] outline-none transition focus:ring-2"
                        value={form.supplierId}
                        onChange={(e) => setForm((prev) => ({ ...prev, supplierId: e.target.value }))}
                        required
                    >
                        <option value="">Select a Supplier</option>
                        {suppliers.map((supplier) => (
                            <option key={supplier.id} value={supplier.id}>
                                {supplier.name}
                            </option>
                        ))}
                    </select>
                    <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-white/70 px-3 py-2">
                        <Info className="mt-0.5 text-amber-600" size={14} />
                        <p className="text-xs leading-5 text-amber-800">
                            Supplier expenses stay in the service-cost register only. Use Purchases when stock should
                            move into inventory.
                        </p>
                    </div>
                </div>
            )}

            <div className="grid gap-4 md:grid-cols-2">
                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                        Amount Excluding GST
                    </label>
                    <input
                        type="number"
                        step="0.01"
                        className="mt-2 w-full rounded-xl border px-3 py-3 outline-none transition focus:ring-2"
                        style={{
                            borderColor: 'var(--input-border)',
                            backgroundColor: 'var(--input-bg)',
                            color: 'var(--text-primary)',
                        }}
                        value={form.amount}
                        onChange={(e) => setForm((prev) => ({ ...prev, amount: e.target.value }))}
                        onWheel={(e) => e.currentTarget.blur()}
                        placeholder="0.00"
                        required
                    />
                </div>

                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                        GST Amount
                    </label>
                    <input
                        type="number"
                        step="0.01"
                        className="mt-2 w-full rounded-xl border px-3 py-3 outline-none transition focus:ring-2"
                        style={{
                            borderColor: 'var(--input-border)',
                            backgroundColor: 'var(--input-bg)',
                            color: 'var(--text-primary)',
                        }}
                        value={form.gstAmount}
                        onChange={(e) => setForm((prev) => ({ ...prev, gstAmount: e.target.value }))}
                        onWheel={(e) => e.currentTarget.blur()}
                        placeholder="0.00"
                    />
                </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                        Reference Number
                    </label>
                    <input
                        className="mt-2 w-full rounded-xl border px-3 py-3 outline-none transition focus:ring-2"
                        style={{
                            borderColor: 'var(--input-border)',
                            backgroundColor: 'var(--input-bg)',
                            color: 'var(--text-primary)',
                        }}
                        value={form.referenceNo}
                        onChange={(e) => setForm((prev) => ({ ...prev, referenceNo: e.target.value }))}
                        placeholder="Invoice no, voucher no, UTR..."
                    />
                </div>

                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                        Short Description
                    </label>
                    <input
                        className="mt-2 w-full rounded-xl border px-3 py-3 outline-none transition focus:ring-2"
                        style={{
                            borderColor: 'var(--input-border)',
                            backgroundColor: 'var(--input-bg)',
                            color: 'var(--text-primary)',
                        }}
                        value={form.description}
                        onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                        placeholder="What was this expense for?"
                    />
                </div>
            </div>

            <div className="flex justify-end gap-3 border-t pt-4" style={{ borderColor: 'var(--card-border)' }}>
                <button
                    type="button"
                    onClick={onClose}
                    className="rounded-lg px-4 py-2 text-sm font-medium transition hover:bg-[var(--hover-overlay)]"
                    style={{ color: 'var(--text-secondary)' }}
                >
                    Cancel
                </button>
                <Button
                    type="submit"
                    variant="cosmos"
                    loading={loading}
                    className="min-w-[180px] justify-center"
                    leftIcon={<CheckCircle size={16} />}
                >
                    {initialData?.id ? 'Update Expense' : 'Save Expense'}
                </Button>
            </div>
        </form>
    );
}
