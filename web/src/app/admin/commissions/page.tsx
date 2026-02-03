'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { GlassTable } from '@/components/ui/GlassTable';
import { useState, useEffect } from 'react';

export default function CommissionsPage() {
    const [data, setData] = useState<any[]>([]);
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    useEffect(() => {
        fetch(`${API_URL}/sales/commissions/all`)
            .then(res => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.json();
            })
            .then(commissions => {
                if (!Array.isArray(commissions)) {
                    console.error("Expected array but got:", commissions);
                    return;
                }
                const formatted = commissions.map((c: any) => ({
                    id: c.id,
                    agent: c.salesExecutive?.name || 'Unknown',
                    amount: `₹ ${c.amount}`,
                    type: c.type,
                    date: new Date(c.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
                    status: c.status === 'PENDING' ? 'Pending' : c.status === 'PAID' ? 'Paid' : c.status
                }));
                setData(formatted);
            })
            .catch(err => console.error("Failed to fetch commissions:", err));
    }, []);

    // State for Rule Editing
    const [editingRule, setEditingRule] = useState<string | null>(null);

    const columns = [
        { header: "Sales Executive", accessorKey: "agent" as const, render: (row: any) => <div className="font-medium" style={{ color: 'var(--text-primary)' }}>{row.agent}</div> },
        { header: "Amount", accessorKey: "amount" as const },
        { header: "Type", accessorKey: "type" as const },
        { header: "Date", accessorKey: "date" as const },
        {
            header: "Status",
            render: (row: any) => (
                <span className={`px-2 py-1 rounded text-xs border font-medium ${row.status === 'Paid'
                    ? 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-900'
                    : 'bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-900'
                    }`}>
                    {row.status}
                </span>
            )
        },
        {
            header: "Action",
            render: (row: any) => row.status === 'Pending' ? <Button variant="cosmos" className="py-1 px-3 text-xs h-auto">Approve</Button> : <span className="text-slate-600 text-xs">None</span>
        }
    ];

    return (
        <div className="pt-14 pl-16 md:pt-0 md:pl-0">
            <h1 className="text-responsive-2xl font-bold mb-4 md:mb-6" style={{ color: 'var(--primary)' }}>
                Commissions & Payouts
            </h1>

            {/* Edit Rule Modal */}
            {editingRule && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <GlassCard variant="cosmos" className="w-full max-w-md border-indigo-500 shadow-2xl animate-fade-in relative z-50 bg-slate-900">
                        <h3 className="text-xl font-bold mb-4">Edit Configuration</h3>
                        <p className="text-slate-400 mb-6 text-sm">Modifying <strong>{editingRule}</strong> logic.</p>

                        <div className="space-y-4">
                            <div>
                                <label className="text-xs text-slate-500 uppercase font-bold">Commission Value</label>
                                <input autoFocus defaultValue={editingRule === 'Activation Bonus' ? '500.00' : '10'} className="w-full mt-2 bg-slate-800 border border-slate-700 rounded px-4 py-3 text-white text-lg font-mono focus:ring-2 focus:ring-indigo-600 outline-none" />
                            </div>
                            <div className="text-xs text-slate-500">
                                {editingRule === 'Activation Bonus' ? 'Fixed amount (INR) per successful activation.' : 'Percentage (%) of total transaction value.'}
                            </div>
                        </div>

                        <div className="flex justify-end gap-3 mt-8">
                            <button onClick={() => setEditingRule(null)} className="px-4 py-2 rounded text-slate-400 hover:text-white transition-colors">Cancel</button>
                            <Button variant="cosmos" onClick={() => setEditingRule(null)}>Save Changes</Button>
                        </div>
                    </GlassCard>
                </div>
            )}

            {/* Rules Config Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                <GlassCard variant="cosmos" className="relative group overflow-hidden hover:border-indigo-500/50 transition-colors">
                    <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => setEditingRule('Activation Bonus')} className="text-xs bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded font-medium transition-colors">Edit Rule</button>
                    </div>
                    <h3 className="text-sm font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--text-secondary)' }}>Activation Bonus</h3>
                    <div className="text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>₹ 500.00</div>
                    <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>Paid when a new tenant completes onboarding payment.</p>
                </GlassCard>

                <GlassCard variant="cosmos" className="relative group overflow-hidden hover:border-indigo-500/50 transition-colors">
                    <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => setEditingRule('Renewal Commission')} className="text-xs bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded font-medium transition-colors">Edit Rule</button>
                    </div>
                    <h3 className="text-sm font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--text-secondary)' }}>Renewal Commission</h3>
                    <div className="text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>10%</div>
                    <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>Percentage of subscription renewal fee.</p>
                </GlassCard>
            </div>

            <h3 className="text-lg font-bold mb-4" style={{ color: 'var(--text-primary)' }}>Recent Commission Log</h3>
            <GlassCard variant="cosmos">
                <GlassTable columns={columns} data={data} variant="cosmos" />
            </GlassCard>
        </div>
    );
}
