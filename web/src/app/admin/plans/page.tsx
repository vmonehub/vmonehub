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
            if (res.ok) {
                const rawPlans = await res.json();
                // Map nested pricing data to flat structure for table
                const mappedPlans = rawPlans.map((plan: any) => {
                    // Find generic pricing or default
                    const price = plan.pricing?.[0]?.price || 0;
                    const interval = plan.pricing?.[0]?.interval || 'YEARLY';
                    return {
                        ...plan,
                        price,
                        interval
                    };
                });
                setPlans(mappedPlans);
            }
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
        { header: "Plan Name", accessorKey: "name" as const, render: (row: any) => <span className="font-bold" style={{ color: 'var(--text-primary)' }}>{row.name}</span> },
        { header: "Price", render: (row: any) => <span>₹{row.price}</span> },
        { header: "Billing Interval", accessorKey: "interval" as const },
        { header: "Key Features", accessorKey: "description" as const, className: "", render: (row: any) => <span style={{ color: 'var(--text-muted)' }}>{row.description}</span> },
        { header: "Actions", render: () => <button className="text-indigo-400 hover:text-indigo-300 text-xs">Edit</button> }
    ];

    return (
        <div>
            {/* Responsive Header - accounts for hamburger menu on mobile */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 md:mb-6 gap-3 pt-14 pl-16 md:pt-0 md:pl-0">
                <div>
                    <h1 className="text-responsive-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">
                        Subscription Plans
                    </h1>
                    <p className="text-responsive-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
                        Manage pricing tiers and features
                    </p>
                </div>
                <Button
                    variant="cosmos"
                    onClick={() => setShowModal(!showModal)}
                    className="w-full sm:w-auto tap-target"
                >
                    {showModal ? 'Close' : '+ Create Plan'}
                </Button>
            </div>

            {showModal && (
                <GlassCard variant="cosmos" className="mb-6 border-indigo-500/50">
                    <h3 className="text-lg font-bold mb-4" style={{ color: 'var(--text-primary)' }}>Create New Plan</h3>
                    <div className="grid grid-cols-2 gap-4 mb-4">
                        <div className="space-y-1">
                            <label className="text-xs" style={{ color: 'var(--text-secondary)' }}>Plan Name</label>
                            <input
                                value={formData.name}
                                onChange={e => setFormData({ ...formData, name: e.target.value })}
                                className="w-full border rounded px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500"
                                style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                placeholder="Gold Plan"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs" style={{ color: 'var(--text-secondary)' }}>Price (₹)</label>
                            <input
                                type="number"
                                value={formData.price}
                                onChange={e => setFormData({ ...formData, price: e.target.value })}
                                className="w-full border rounded px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500"
                                style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                placeholder="999"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs" style={{ color: 'var(--text-secondary)' }}>Interval</label>
                            <select
                                value={formData.interval}
                                onChange={e => setFormData({ ...formData, interval: e.target.value })}
                                className="w-full border rounded px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500"
                                style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                            >
                                <option value="MONTHLY">Monthly</option>
                                <option value="YEARLY">Yearly</option>
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs" style={{ color: 'var(--text-secondary)' }}>Description</label>
                            <input
                                value={formData.description}
                                onChange={e => setFormData({ ...formData, description: e.target.value })}
                                className="w-full border rounded px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500"
                                style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                placeholder="Features..."
                            />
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
