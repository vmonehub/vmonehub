'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { GlassTable } from '@/components/ui/GlassTable';
import { useState } from 'react';

export default function CommissionsPage() {
    const data = [
        { id: 1, agent: "Rahul Sharma", amount: "₹ 500", type: "Activation", date: "Jan 12, 2026", status: "Pending" },
        { id: 2, agent: "Priya Singh", amount: "₹ 500", type: "Activation", date: "Jan 11, 2026", status: "Paid" },
        { id: 3, agent: "Rahul Sharma", amount: "₹ 150", type: "Renewal", date: "Jan 10, 2026", status: "Paid" },
    ];

    // State for Rule Editing
    const [editingRule, setEditingRule] = useState<string | null>(null);

    const columns = [
        { header: "Sales Executive", accessorKey: "agent" as const, render: (row: any) => <div className="text-white font-medium">{row.agent}</div> },
        { header: "Amount", accessorKey: "amount" as const },
        { header: "Type", accessorKey: "type" as const },
        { header: "Date", accessorKey: "date" as const },
        {
            header: "Status",
            render: (row: any) => (
                <span className={`px-2 py-1 rounded text-xs border ${row.status === 'Paid' ? 'bg-emerald-900/30 text-emerald-400 border-emerald-900' : 'bg-orange-900/30 text-orange-400 border-orange-900'}`}>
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
        <div>
            <h1 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400 mb-6">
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
                        <button onClick={() => setEditingRule('Activation Bonus')} className="text-xs bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 rounded text-white font-medium transition-colors">Edit Rule</button>
                    </div>
                    <h3 className="text-slate-400 text-sm font-bold uppercase tracking-wider mb-2">Activation Bonus</h3>
                    <div className="text-3xl font-bold text-white">₹ 500.00</div>
                    <p className="text-xs text-slate-500 mt-2">Paid when a new tenant completes onboarding payment.</p>
                </GlassCard>

                <GlassCard variant="cosmos" className="relative group overflow-hidden hover:border-indigo-500/50 transition-colors">
                    <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => setEditingRule('Renewal Commission')} className="text-xs bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 rounded text-white font-medium transition-colors">Edit Rule</button>
                    </div>
                    <h3 className="text-slate-400 text-sm font-bold uppercase tracking-wider mb-2">Renewal Commission</h3>
                    <div className="text-3xl font-bold text-white">10%</div>
                    <p className="text-xs text-slate-500 mt-2">Percentage of subscription renewal fee.</p>
                </GlassCard>
            </div>

            <h3 className="text-lg font-bold text-white mb-4">Recent Commission Log</h3>
            <GlassCard variant="cosmos">
                <GlassTable columns={columns} data={data} variant="cosmos" />
            </GlassCard>
        </div>
    );
}
