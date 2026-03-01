import { useState } from 'react';
import { usePurchases } from '@/context/PurchaseContext';
import { Button } from '@/components/ui/Button';

interface RecordPaymentModalProps {
    purchaseId: string;
    currentBalance: number;
    onClose: () => void;
}

export function RecordPaymentModal({ purchaseId, currentBalance, onClose }: RecordPaymentModalProps) {
    const { updatePurchase } = usePurchases();
    const [amount, setAmount] = useState('');
    const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
    const [paymentMode, setPaymentMode] = useState('Cash');
    const [paymentRef, setPaymentRef] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!amount || Number(amount) <= 0) return;

        setLoading(true);
        const success = await updatePurchase(purchaseId, {
            amountPaid: Number(amount),
            paymentDate,
            paymentMode,
            paymentRef
        });

        setLoading(false);
        if (success) onClose();
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-fade-in">
            <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl shadow-xl w-full max-w-sm overflow-hidden">
                <div className="p-4 border-b border-[var(--card-border)] bg-[var(--bg-secondary)] flex justify-between items-center">
                    <h3 className="font-bold text-[var(--text-primary)]">Record Payment</h3>
                    <button onClick={onClose} className="text-[var(--text-muted)] hover:text-red-500">✕</button>
                </div>

                <form onSubmit={handleSubmit} className="p-4 space-y-4">
                    <div>
                        <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">
                            Balance Due: ₹{currentBalance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </label>
                        <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]">₹</span>
                            <input
                                type="number"
                                autoFocus
                                required
                                min="1"
                                max={currentBalance}
                                value={amount}
                                onChange={(e) => setAmount(e.target.value)}
                                className="w-full pl-8 pr-4 py-2 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-lg outline-none focus:ring-2 focus:ring-indigo-500 text-[var(--text-primary)]"
                                placeholder="Enter amount"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Payment Mode</label>
                        <select
                            value={paymentMode}
                            onChange={(e) => setPaymentMode(e.target.value)}
                            className="w-full p-2 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-lg outline-none text-[var(--text-primary)]"
                        >
                            <option value="Cash">Cash</option>
                            <option value="UPI">UPI</option>
                            <option value="Bank Transfer">Bank Transfer</option>
                            <option value="Cheque">Cheque</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Reference No. (Optional)</label>
                        <input
                            type="text"
                            value={paymentRef}
                            onChange={(e) => setPaymentRef(e.target.value)}
                            className="w-full p-2 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-lg outline-none focus:ring-2 focus:ring-indigo-500 text-[var(--text-primary)]"
                            placeholder="e.g. UPI Transaction ID"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">Payment Date</label>
                        <input
                            type="date"
                            value={paymentDate}
                            onChange={(e) => setPaymentDate(e.target.value)}
                            className="w-full p-2 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-lg outline-none text-[var(--text-primary)]"
                        />
                    </div>

                    <div className="pt-2 flex gap-2">
                        <Button variant="ghost" className="flex-1" onClick={onClose} type="button">Cancel</Button>
                        <Button variant="cosmos" className="flex-1" type="submit" loading={loading}>
                            Record
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    );
}
