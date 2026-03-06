'use client';

import React, { useState, useEffect } from 'react';
import { PortalModal } from '@/components/ui/PortalModal';
import { Button } from '@/components/ui/Button';
import { Info, Wallet, CreditCard, Banknote, QrCode } from 'lucide-react';

interface RecordPaymentModalProps {
    isOpen: boolean;
    onClose: () => void;
    invoice: any;
    onRecord: (data: { amount: number; method: string; reference?: string }) => Promise<void>;
}

export const RecordPaymentModal: React.FC<RecordPaymentModalProps> = ({
    isOpen,
    onClose,
    invoice,
    onRecord
}) => {
    const [amount, setAmount] = useState<string>('');
    const [method, setMethod] = useState<string>('Cash');
    const [reference, setReference] = useState<string>('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const pending = Number(invoice?.balanceDue || 0);

    useEffect(() => {
        if (isOpen && invoice) {
            setAmount(pending.toFixed(2));
            setMethod('Cash');
            setReference('');
            setError(null);
        }
    }, [isOpen, invoice, pending]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        const numAmount = Number(amount);
        if (!Number.isFinite(numAmount) || numAmount <= 0) {
            setError('Please enter a valid amount.');
            return;
        }

        if (numAmount > pending + 0.01) {
            setError(`Amount cannot exceed the pending balance of ₹${pending.toFixed(2)}.`);
            return;
        }

        setIsSubmitting(true);
        try {
            await onRecord({
                amount: numAmount,
                method,
                reference: reference.trim() || undefined
            });
            onClose();
        } catch (err: any) {
            setError(err?.message || 'Failed to record payment. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!invoice) return null;

    return (
        <PortalModal isOpen={isOpen} onClose={onClose} title="Record Payment">
            <div className="p-6 md:p-8 space-y-6">
                <div className="bg-[var(--bg-secondary)] rounded-2xl p-4 border border-[var(--card-border)] flex items-center gap-4">
                    <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-xl flex items-center justify-center shadow-sm">
                        <Wallet size={24} />
                    </div>
                    <div>
                        <p className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">Invoice Balance</p>
                        <p className="text-xl font-black text-[var(--text-primary)]">₹ {pending.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                    </div>
                    <div className="ml-auto text-right">
                        <p className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">Invoice #</p>
                        <p className="text-xs font-bold text-[var(--primary)]">{invoice.number}</p>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div className="space-y-2">
                        <label className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest pl-1">Payment Amount</label>
                        <div className="relative group">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)] font-black text-xs">₹</span>
                            <input
                                type="number"
                                step="0.01"
                                value={amount}
                                onChange={(e) => setAmount(e.target.value)}
                                className="w-full pl-8 pr-4 py-3.5 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-2xl text-sm font-black text-[var(--text-primary)] focus:ring-4 focus:ring-[var(--primary)]/10 outline-none transition-all placeholder:text-[var(--text-muted)]"
                                placeholder="0.00"
                                required
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest pl-1">Payment Method</label>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                            {['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Credit'].map((m) => {
                                const isActive = method === m;
                                const Icon = m === 'Cash' ? Banknote : m === 'UPI' ? QrCode : CreditCard;
                                return (
                                    <button
                                        key={m}
                                        type="button"
                                        onClick={() => setMethod(m)}
                                        className={`flex flex-col items-center justify-center p-3 rounded-2xl border transition-all gap-2 ${isActive
                                                ? 'bg-[var(--primary)] border-[var(--primary)] text-white shadow-lg shadow-[var(--primary)]/20'
                                                : 'bg-[var(--card-bg)] border-[var(--card-border)] text-[var(--text-secondary)] hover:border-[var(--primary)]'
                                            }`}
                                    >
                                        <Icon size={18} />
                                        <span className="text-[10px] font-bold tracking-tight">{m}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest pl-1">Reference Number (Optional)</label>
                        <input
                            type="text"
                            value={reference}
                            onChange={(e) => setReference(e.target.value)}
                            className="w-full px-4 py-3.5 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-2xl text-sm font-bold text-[var(--text-primary)] focus:ring-4 focus:ring-[var(--primary)]/10 outline-none transition-all placeholder:text-[var(--text-muted)]"
                            placeholder="UTR, Transaction ID, etc."
                        />
                    </div>

                    {error && (
                        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex items-start gap-3 animate-shake">
                            <div className="mt-0.5 text-red-500"><Info size={16} /></div>
                            <p className="text-xs font-medium text-red-700 leading-tight">{error}</p>
                        </div>
                    )}

                    <div className="pt-2 flex flex-col md:flex-row gap-3">
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={onClose}
                            className="flex-1 h-14 rounded-2xl font-black uppercase tracking-widest text-xs"
                            disabled={isSubmitting}
                        >
                            Back to List
                        </Button>
                        <Button
                            type="submit"
                            variant="cosmos"
                            className="flex-[2] h-14 rounded-2xl font-black uppercase tracking-widest text-xs shadow-xl"
                            loading={isSubmitting}
                        >
                            Record Payment
                        </Button>
                    </div>
                </form>
            </div>
        </PortalModal>
    );
};
