'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useSuppliers } from '@/context/SupplierContext';
import { useExpenses } from '@/context/ExpenseContext';
import { CheckCircle, Info } from 'lucide-react';

interface ExpenseFormProps {
    onClose: () => void;
    initialData?: any;
}

const PAYMENT_MODES = ['Cash', 'UPI', 'Bank', 'Credit'];

export function ExpenseForm({ onClose, initialData }: ExpenseFormProps) {
    const { suppliers } = useSuppliers();
    const { addExpense, updateExpense, expenseMaster } = useExpenses();
    const [loading, setLoading] = useState(false);

    const resolveTypeFromCategory = (category: string) => {
        return category.toLowerCase().includes('supplier') ? 'SUPPLIER' : 'GENERAL';
    };

    const categoryOptions = useMemo(() => {
        const fromMaster = expenseMaster.map((item) => item.category).filter(Boolean);
        return Array.from(new Set(fromMaster));
    }, [expenseMaster]);

    const [form, setForm] = useState({
        type: 'GENERAL' as 'GENERAL' | 'SUPPLIER',
        category: '',
        supplierId: '',
        amount: '',
        gstAmount: '0',
        date: new Date().toISOString().split('T')[0],
        paymentMode: 'Cash',
        referenceNo: '',
        description: ''
    });

    useEffect(() => {
        if (!initialData) return;
        setForm({
            type: initialData.type || resolveTypeFromCategory(initialData.category || ''),
            category: initialData.category || '',
            supplierId: initialData.supplierId || '',
            amount: String(initialData.amount || ''),
            gstAmount: String(initialData.gstAmount || '0'),
            date: initialData.date ? new Date(initialData.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
            paymentMode: initialData.paymentMode || 'Cash',
            referenceNo: initialData.referenceNo || '',
            description: initialData.description || ''
        });
    }, [initialData]);

    useEffect(() => {
        if (initialData) return;
        if (categoryOptions.length === 0) return;
        if (form.category && categoryOptions.includes(form.category)) return;
        const defaultCategory = categoryOptions[0];
        setForm((prev) => ({
            ...prev,
            category: defaultCategory,
            type: resolveTypeFromCategory(defaultCategory)
        }));
    }, [categoryOptions, form.category, initialData]);

    const handleCategoryChange = (cat: string) => {
        const type = resolveTypeFromCategory(cat);
        setForm({ ...form, category: cat, type });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.amount || parseFloat(form.amount) <= 0) {
            alert("Please enter a valid amount");
            return;
        }

        if (form.type === 'SUPPLIER' && !form.supplierId) {
            alert("Please select a supplier");
            return;
        }

        setLoading(true);
        try {
            const payload = {
                ...form,
                amount: parseFloat(form.amount),
                gstAmount: parseFloat(form.gstAmount || '0')
            };
            if (initialData?.id) {
                await updateExpense(initialData.id, payload);
            } else {
                await addExpense(payload);
            }
            onClose();
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
                <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Expense Category</label>
                    <select
                        className="w-full bg-gray-50 border border-gray-200 rounded px-3 py-2 outline-none focus:border-indigo-500"
                        value={form.category}
                        onChange={e => handleCategoryChange(e.target.value)}
                    >
                        {Array.from(new Set([...categoryOptions, form.category])).map(cat => (
                            <option key={cat} value={cat}>{cat}</option>
                        ))}
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Date</label>
                    <input
                        type="date"
                        className="w-full bg-gray-50 border border-gray-200 rounded px-3 py-2 outline-none focus:border-indigo-500"
                        value={form.date}
                        onChange={e => setForm({ ...form, date: e.target.value })}
                    />
                </div>
            </div>

            {form.type === 'SUPPLIER' && (
                <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Supplier *</label>
                    <select
                        className="w-full bg-gray-50 border border-indigo-200 rounded px-3 py-2 outline-none focus:border-indigo-500"
                        value={form.supplierId}
                        onChange={e => setForm({ ...form, supplierId: e.target.value })}
                        required
                    >
                        <option value="">Select a Supplier</option>
                        {suppliers.map(s => (
                            <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                    </select>
                    <div className="mt-2 p-2 bg-amber-50 rounded border border-amber-100 flex items-start gap-2">
                        <Info className="text-amber-500 mt-0.5" size={14} />
                        <p className="text-[10px] text-amber-700 leading-tight">
                            <strong>Note:</strong> This is a service-based expense. It will <strong>not</strong> add any items to your inventory.
                            Use "Purchases" for stock entries.
                        </p>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-2 gap-4">
                <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Amount (Excl. GST) *</label>
                    <input
                        type="number"
                        step="0.01"
                        className="w-full bg-gray-50 border border-gray-200 rounded px-3 py-2 outline-none focus:border-indigo-500"
                        value={form.amount}
                        onChange={e => setForm({ ...form, amount: e.target.value })}
                        onWheel={e => e.currentTarget.blur()}
                        placeholder="0.00"
                        required
                    />
                </div>
                <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">GST Amount (Optional)</label>
                    <input
                        type="number"
                        step="0.01"
                        className="w-full bg-gray-50 border border-gray-200 rounded px-3 py-2 outline-none focus:border-indigo-500"
                        value={form.gstAmount}
                        onChange={e => setForm({ ...form, gstAmount: e.target.value })}
                        onWheel={e => e.currentTarget.blur()}
                        placeholder="0.00"
                    />
                </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
                <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Payment Mode</label>
                    <select
                        className="w-full bg-gray-50 border border-gray-200 rounded px-3 py-2 outline-none focus:border-indigo-500"
                        value={form.paymentMode}
                        onChange={e => setForm({ ...form, paymentMode: e.target.value })}
                    >
                        {PAYMENT_MODES.map(mode => (
                            <option key={mode} value={mode}>{mode}</option>
                        ))}
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Ref No / Invoice No</label>
                    <input
                        className="w-full bg-gray-50 border border-gray-200 rounded px-3 py-2 outline-none focus:border-indigo-500"
                        value={form.referenceNo}
                        onChange={e => setForm({ ...form, referenceNo: e.target.value })}
                        placeholder="Optional"
                    />
                </div>
            </div>

            <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Description</label>
                <textarea
                    className="w-full bg-gray-50 border border-gray-200 rounded px-3 py-2 outline-none focus:border-indigo-500 h-20"
                    value={form.description}
                    onChange={e => setForm({ ...form, description: e.target.value })}
                    placeholder="Briefly describe the expense..."
                />
            </div>

            <div className="pt-4 border-t border-gray-100 flex justify-end gap-3">
                <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded"
                >
                    Cancel
                </button>
                <Button
                    type="submit"
                    variant="fresh"
                    disabled={loading}
                    className="min-w-[170px] h-11 justify-center shadow-md"
                    leftIcon={<CheckCircle size={16} />}
                >
                    {loading
                        ? (initialData?.id ? 'Updating...' : 'Saving...')
                        : (initialData?.id ? 'Update Expense' : 'Save Expense')}
                </Button>
            </div>
        </form>
    );
}
