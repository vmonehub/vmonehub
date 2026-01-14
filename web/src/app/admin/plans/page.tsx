'use client';
import { useState, useEffect } from 'react';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { GlassTable } from '@/components/ui/GlassTable';

export default function PlansPage() {
    const [plans, setPlans] = useState([]);
    const [showModal, setShowModal] = useState(false);
    const [formData, setFormData] = useState({
        name: '', price: '', interval: 'MONTHLY', description: ''
    });

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    const fetchPlans = async () => {
        try {
            const res = await fetch(`${API_URL}/plans`);
            if (res.ok) setPlans(await res.json());
        } catch (e) { console.error(e); }
    };

    useEffect(() => { fetchPlans(); }, []);

    const handleCreate = async () => {
        if (!formData.name || !formData.price) return alert("Fill required fields");
        try {
            const res = await fetch(`${API_URL}/plans`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });
            if (res.ok) {
                alert("Plan Created!");
                setShowModal(false);
                fetchPlans();
                setFormData({ name: '', price: '', interval: 'MONTHLY', description: '' });
            }
        } catch (e) { alert("Failed"); }
    };

    const columns = [
        { header: "Plan Name", accessorKey: "name" as const, render: (row: any) => <span className="font-bold text-white">{row.name}</span> },
        { header: "Price", accessorKey: "price" as const },
        { header: "Billing Interval", accessorKey: "interval" as const },
        { header: "Key Features", accessorKey: "description" as const, className: "text-slate-400" },
        { header: "Actions", render: () => <button className="text-indigo-400 hover:text-white text-xs">Edit</button> }
    ];

    return (
        <div>
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">
                    Subscription Plans
                </h1>
                <Button variant="cosmos" onClick={() => setShowModal(!showModal)}>
                    {showModal ? 'Close' : '+ Create Plan'}
                </Button>
            </div>

            {showModal && (
                <GlassCard variant="cosmos" className="mb-6 border-indigo-500/50">
                    <h3 className="text-lg font-bold mb-4">Create New Plan</h3>
                    <div className="grid grid-cols-2 gap-4 mb-4">
                        <div className="space-y-1">
                            <label className="text-xs text-slate-400">Plan Name</label>
                            <input value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white" placeholder="Gold Plan" />
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs text-slate-400">Price (₹)</label>
                            <input type="number" value={formData.price} onChange={e => setFormData({ ...formData, price: e.target.value })} className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white" placeholder="999" />
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs text-slate-400">Interval</label>
                            <select value={formData.interval} onChange={e => setFormData({ ...formData, interval: e.target.value })} className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white">
                                <option value="MONTHLY">Monthly</option>
                                <option value="YEARLY">Yearly</option>
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs text-slate-400">Description</label>
                            <input value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white" placeholder="Features..." />
                        </div>
                    </div>
                    <Button variant="cosmos" onClick={handleCreate}>Save Plan</Button>
                </GlassCard>
            )}

            <GlassCard variant="cosmos">
                <GlassTable columns={columns} data={plans} variant="cosmos" />
            </GlassCard>
        </div>
    );
}
