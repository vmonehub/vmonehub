import { useState } from 'react';
import { PortalModal } from '@/components/ui/PortalModal';
import { Button } from '@/components/ui/Button';
import { appNotify } from '@/lib/appDialog';
import { GlassCard } from '@/components/ui/GlassCard';
import { Plus, Trash2 } from 'lucide-react';
import { useShop } from '@/context/ShopContext';

export function IssuePurchaseDebitNoteModal({ isOpen, onClose, purchase, onSuccess }: { isOpen: boolean, onClose: () => void, purchase: any, onSuccess: () => void }) {
    const { shopDetails } = useShop();
    const [loading, setLoading] = useState(false);
    const [reason, setReason] = useState('');

    // items: { id?, description, qty, rate, amount }
    const [items, setItems] = useState<{ id?: string, description: string, qty: number, rate: number, amount: number, gstRate: number }[]>([]);

    if (!purchase) return null;

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    const handleAddItem = () => {
        setItems([...items, { description: '', qty: 1, rate: 0, amount: 0, gstRate: 0 }]);
    };

    const handleRemoveItem = (index: number) => {
        setItems(items.filter((_, i) => i !== index));
    };

    const handleItemChange = (index: number, field: string, value: any) => {
        const newItems = [...items];
        newItems[index] = { ...newItems[index], [field]: value };
        if (field === 'qty' || field === 'rate' || field === 'gstRate') {
            const qty = Number(newItems[index].qty) || 0;
            const rate = Number(newItems[index].rate) || 0;
            const gstRate = Number(newItems[index].gstRate) || 0;
            if (shopDetails.gstMode === 'inclusive') {
                const baseRate = rate / (1 + gstRate / 100);
                newItems[index].amount = qty * baseRate;
            } else {
                newItems[index].amount = qty * rate;
            }
        }
        setItems(newItems);
    };

    const handleSubmit = async () => {
        if (!reason.trim()) {
            appNotify('Reason is required', 'error');
            return;
        }
        if (items.length === 0) {
            appNotify('Please add at least one item or additional charge', 'error');
            return;
        }

        const token = localStorage.getItem('token');
        if (!token) return;

        try {
            setLoading(true);
            const res = await fetch(`${API_URL}/debit-note/create`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    purchase_id: purchase.id,
                    reason,
                    return_items: [],
                    additional_charges: items.map(item => {
                        const rate = Number(item.rate) || 0;
                        const qty = Number(item.qty) || 0;
                        const gstRate = Number(item.gstRate) || 0;
                        const baseRate = shopDetails.gstMode === 'inclusive' ? rate / (1 + gstRate / 100) : rate;
                        return {
                            description: item.description,
                            qty,
                            rate: baseRate,
                            amount: qty * baseRate,
                            gstRate
                        };
                    })
                })
            });

            const payload = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(payload?.message || 'Failed to issue debit note');
            }

            appNotify('Debit Note issued successfully', 'success');
            onSuccess();
            onClose();
        } catch (error: any) {
            appNotify(error?.message || 'An error occurred', 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <PortalModal isOpen={isOpen} onClose={onClose} title={`Issue Debit Note for Purchase ${purchase.number}`}>
            <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
                <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">Reason for Debit Note</label>
                    <input
                        className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] text-sm p-2 rounded-lg outline-none focus:ring-1 focus:ring-[var(--primary)] text-[var(--text-primary)]"
                        placeholder="e.g. Undercharged rate, Additional freight charges"
                        value={reason}
                        onChange={e => setReason(e.target.value)}
                    />
                </div>

                <div>
                    <div className="flex justify-between items-center mb-2">
                        <label className="block text-xs font-semibold text-[var(--text-secondary)]">Additional Charges / Rate Differences</label>
                        <Button variant="ghost" size="sm" onClick={handleAddItem} leftIcon={<Plus size={14} />}>Add Item</Button>
                    </div>

                    {items.length === 0 ? (
                        <div className="text-center py-6 text-sm text-[var(--text-muted)] border border-dashed rounded-lg border-[var(--card-border)]">
                            No items added. Click 'Add Item' to include additional charges.
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {items.map((item, index) => (
                                <GlassCard key={index} className="p-3 flex items-center gap-3">
                                    <div className="flex-1 grid grid-cols-12 gap-2 text-sm">
                                        <div className="col-span-12 md:col-span-5">
                                            <input
                                                className="w-full bg-[var(--bg-secondary)] border border-[var(--input-border)] p-1.5 rounded outline-none"
                                                placeholder="Description"
                                                value={item.description}
                                                onChange={e => handleItemChange(index, 'description', e.target.value)}
                                            />
                                        </div>
                                        <div className="col-span-4 md:col-span-2">
                                            <input
                                                type="number"
                                                className="w-full bg-[var(--bg-secondary)] border border-[var(--input-border)] p-1.5 rounded outline-none"
                                                placeholder="Qty"
                                                value={item.qty}
                                                onChange={e => handleItemChange(index, 'qty', e.target.value)}
                                            />
                                        </div>
                                        <div className="col-span-4 md:col-span-2">
                                            <input
                                                type="number"
                                                className="w-full bg-[var(--bg-secondary)] border border-[var(--input-border)] p-1.5 rounded outline-none"
                                                placeholder="Rate"
                                                value={item.rate}
                                                onChange={e => handleItemChange(index, 'rate', e.target.value)}
                                            />
                                        </div>
                                        <div className="col-span-4 md:col-span-1">
                                            <input
                                                type="number"
                                                className="w-full bg-[var(--bg-secondary)] border border-[var(--input-border)] p-1.5 rounded outline-none"
                                                placeholder="GST%"
                                                title="GST Rate %"
                                                value={item.gstRate}
                                                onChange={e => handleItemChange(index, 'gstRate', e.target.value)}
                                            />
                                        </div>
                                        <div className="col-span-12 md:col-span-2 flex items-center justify-end font-semibold">
                                            ₹{item.amount.toFixed(2)}
                                        </div>
                                    </div>
                                    <button onClick={() => handleRemoveItem(index)} className="text-rose-500 hover:bg-rose-50 p-1.5 rounded">
                                        <Trash2 size={16} />
                                    </button>
                                </GlassCard>
                            ))}
                        </div>
                    )}
                </div>

                <div className="pt-4 flex justify-end gap-2 border-t border-[var(--card-border)]">
                    <Button variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button variant="fresh" onClick={handleSubmit} disabled={loading} loading={loading}>Issue Debit Note</Button>
                </div>
            </div>
        </PortalModal>
    );
}

