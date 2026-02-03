'use client';
import { useState, useEffect } from 'react';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';

interface LedgerEntry {
    id: string;
    date: string;
    type: 'DEBIT' | 'CREDIT';
    refType: string;
    refId?: string;
    amount: string;
    description?: string;
}

interface LedgerSummary {
    totalDebit: number;
    totalCredit: number;
    balance: number;
}

interface Customer {
    id: string;
    name: string;
    phone?: string;
}

export default function CustomerLedgerModal({ customer, onClose }: { customer: Customer, onClose: () => void }) {
    const [history, setHistory] = useState<LedgerEntry[]>([]);
    const [summary, setSummary] = useState<LedgerSummary | null>(null);
    const [loading, setLoading] = useState(true);
    const [showAdvanceForm, setShowAdvanceForm] = useState(false);
    const [advanceData, setAdvanceData] = useState({ amount: '', paymentMode: 'Cash', description: '' });
    const [isSaving, setIsSaving] = useState(false);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const getToken = () => localStorage.getItem('token');

    const fetchHistory = async () => {
        setLoading(true);
        const token = getToken();
        try {
            const res = await fetch(`${API_URL}/ledger/${customer.id}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setHistory(data.entries);
                setSummary(data.summary);
            }
        } catch (error) {
            console.error('Failed to fetch ledger history', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchHistory();
    }, [customer.id]);

    const handleRecordAdvance = async () => {
        if (!advanceData.amount || parseFloat(advanceData.amount) <= 0) {
            alert('Please enter a valid amount');
            return;
        }

        setIsSaving(true);
        const token = getToken();
        try {
            const res = await fetch(`${API_URL}/ledger/advance`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    customerId: customer.id,
                    amount: parseFloat(advanceData.amount),
                    paymentMode: advanceData.paymentMode,
                    description: advanceData.description
                })
            });

            if (res.ok) {
                alert('Advance payment recorded successfully');
                setShowAdvanceForm(false);
                setAdvanceData({ amount: '', paymentMode: 'Cash', description: '' });
                fetchHistory(); // Refresh
            } else {
                alert('Failed to record advance');
            }
        } catch (error) {
            console.error('Error recording advance', error);
            alert('An error occurred');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
            <GlassCard variant="fresh" className="w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border-white/20">
                {/* Header */}
                <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                    <div>
                        <h2 className="text-xl font-bold text-gray-800">Customer Ledger: {customer.name}</h2>
                        <p className="text-xs text-gray-500 font-medium">{customer.phone || 'No phone provided'}</p>
                    </div>
                    <div className="flex gap-3">
                        <Button
                            variant="fresh"
                            className="bg-emerald-600 hover:bg-emerald-700 text-white"
                            onClick={() => setShowAdvanceForm(true)}
                        >
                            + Record Advance
                        </Button>
                        <button onClick={onClose} className="text-gray-400 hover:text-red-500 w-8 h-8 flex items-center justify-center rounded-full hover:bg-red-50 transition-colors">✕</button>
                    </div>
                </div>

                {/* Summary Tiles */}
                {summary && (
                    <div className="grid grid-cols-3 gap-4 p-6 bg-white border-b border-gray-100">
                        <div className="bg-red-50 p-4 rounded-xl border border-red-100">
                            <span className="text-[10px] font-bold text-red-600 uppercase tracking-wider block mb-1">Total Invoiced (Debits)</span>
                            <span className="text-2xl font-black text-red-700">₹{summary.totalDebit.toLocaleString()}</span>
                        </div>
                        <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-100">
                            <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider block mb-1">Total Paid (Credits)</span>
                            <span className="text-2xl font-black text-emerald-700">₹{summary.totalCredit.toLocaleString()}</span>
                        </div>
                        <div className={`${summary.balance > 0 ? 'bg-amber-50 border-amber-100' : 'bg-blue-50 border-blue-100'} p-4 rounded-xl border`}>
                            <span className={`text-[10px] font-bold ${summary.balance > 0 ? 'text-amber-600' : 'text-blue-600'} uppercase tracking-wider block mb-1`}>
                                {summary.balance > 0 ? 'Current Outstanding' : 'Advance Balance'}
                            </span>
                            <span className={`text-2xl font-black ${summary.balance > 0 ? 'text-amber-700' : 'text-blue-700'}`}>
                                ₹{Math.abs(summary.balance).toLocaleString()}
                                {summary.balance > 0 ? ' DR' : ' CR'}
                            </span>
                        </div>
                    </div>
                )}

                {/* Advance Form (Overlay/Inline) */}
                {showAdvanceForm && (
                    <div className="p-6 bg-indigo-50 border-b border-indigo-100 animate-slide-down">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="font-bold text-indigo-900">Record Advance Payment</h3>
                            <button onClick={() => setShowAdvanceForm(false)} className="text-indigo-400 hover:text-indigo-600">Cancel</button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                            <div>
                                <label className="block text-[10px] font-bold text-indigo-600 uppercase mb-1">Amount *</label>
                                <input
                                    type="number"
                                    className="w-full bg-white border border-indigo-200 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500"
                                    value={advanceData.amount}
                                    onChange={e => setAdvanceData({ ...advanceData, amount: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-indigo-600 uppercase mb-1">Payment Mode</label>
                                <select
                                    className="w-full bg-white border border-indigo-200 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500"
                                    value={advanceData.paymentMode}
                                    onChange={e => setAdvanceData({ ...advanceData, paymentMode: e.target.value })}
                                >
                                    <option>Cash</option>
                                    <option>UPI</option>
                                    <option>Card</option>
                                    <option>Bank Transfer</option>
                                </select>
                            </div>
                            <div className="md:col-span-1">
                                <label className="block text-[10px] font-bold text-indigo-600 uppercase mb-1">Notes (Optional)</label>
                                <input
                                    className="w-full bg-white border border-indigo-200 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500"
                                    value={advanceData.description}
                                    onChange={e => setAdvanceData({ ...advanceData, description: e.target.value })}
                                    placeholder="e.g. Diwalii advance"
                                />
                            </div>
                            <Button
                                variant="fresh"
                                className="bg-indigo-600 hover:bg-indigo-700 text-white"
                                onClick={handleRecordAdvance}
                                disabled={isSaving}
                            >
                                {isSaving ? 'Recording...' : 'Save Payment'}
                            </Button>
                        </div>
                    </div>
                )}

                {/* Ledger Table */}
                <div className="flex-1 overflow-y-auto min-h-0 bg-white">
                    {loading ? (
                        <div className="p-10 text-center text-gray-400">Loading history...</div>
                    ) : history.length === 0 ? (
                        <div className="p-10 text-center text-gray-400">No transactions found for this customer.</div>
                    ) : (
                        <table className="w-full border-collapse">
                            <thead className="sticky top-0 bg-gray-50 border-b border-gray-100 shadow-sm z-10">
                                <tr>
                                    <th className="text-left p-4 text-[10px] font-bold text-gray-500 uppercase tracking-widest">Date</th>
                                    <th className="text-left p-4 text-[10px] font-bold text-gray-500 uppercase tracking-widest">Description</th>
                                    <th className="text-right p-4 text-[10px] font-bold text-gray-500 uppercase tracking-widest">Debit (+)</th>
                                    <th className="text-right p-4 text-[10px] font-bold text-gray-500 uppercase tracking-widest">Credit (-)</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {history.map((entry) => (
                                    <tr key={entry.id} className="hover:bg-gray-50/50 transition-colors">
                                        <td className="p-4 text-sm text-gray-600 font-medium">
                                            {new Date(entry.date).toLocaleDateString()}
                                            <div className="text-[10px] text-gray-400 font-normal">{new Date(entry.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                                        </td>
                                        <td className="p-4">
                                            <div className="text-sm font-bold text-gray-800">{entry.description || entry.refType}</div>
                                            <div className="text-[10px] text-gray-400 font-mono">{entry.refType} {entry.refId ? `#${entry.refId.slice(-6).toUpperCase()}` : ''}</div>
                                        </td>
                                        <td className="p-4 text-right">
                                            {entry.type === 'DEBIT' ? (
                                                <span className="text-sm font-bold text-red-600">₹{parseFloat(entry.amount).toLocaleString()}</span>
                                            ) : '-'}
                                        </td>
                                        <td className="p-4 text-right">
                                            {entry.type === 'CREDIT' ? (
                                                <span className="text-sm font-bold text-emerald-600">₹{parseFloat(entry.amount).toLocaleString()}</span>
                                            ) : '-'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>

                {/* Footer */}
                <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end">
                    <Button variant="fresh" onClick={onClose}>Close Window</Button>
                </div>
            </GlassCard>
        </div>
    );
}
