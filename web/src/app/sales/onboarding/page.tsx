'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { useState, useEffect } from 'react';

export default function OnboardTenantPage() {
    const [executives, setExecutives] = useState<any[]>([]);
    const [plans, setPlans] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);

    // Form State
    const [formData, setFormData] = useState({
        name: '',
        businessType: 'RETAIL',
        phone: '',
        planId: '', // Will be set after fetch
        salesId: ''
    });

    const businessTypes = ['RETAIL', 'RESTAURANT', 'PHARMACY', 'SERVICE', 'GROCERY'];

    // Fetch Data
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    useEffect(() => {
        // Fetch Sales Executives
        fetch(`${API_URL}/sales/executives`)
            .then(res => res.json())
            .then(data => {
                setExecutives(data);
                if (data.length > 0) setFormData(prev => ({ ...prev, salesId: data[0].id }));
            })
            .catch(err => console.error(err));

        // Fetch Plans
        fetch(`${API_URL}/plans`)
            .then(res => res.json())
            .then(data => {
                setPlans(data);
                if (data.length > 0) setFormData(prev => ({ ...prev, planId: data[0].id }));
            })
            .catch(err => console.error(err));
    }, []);



    const handleChange = (e: any) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e: any) => {
        e.preventDefault();
        setLoading(true);

        // Validation
        if (!formData.salesId) {
            alert("Please select a Sales Executive");
            setLoading(false);
            return;
        }
        if (!formData.name || !formData.phone) {
            alert("Please fill all required fields");
            setLoading(false);
            return;
        }

        try {
            const res = await fetch(`${API_URL}/sales/register-tenant`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });

            if (res.ok) {
                alert("Tenant Onboarded Successfully!");
                // Reset form but keep salesId
                setFormData(prev => ({
                    ...prev,
                    name: '',
                    phone: '',
                    businessType: 'RETAIL'
                }));
            } else {
                const err = await res.json();
                alert("Error: " + (err.message || "Failed to onboard tenant"));
            }
        } catch (error) {
            alert("Network Error: Failed to connect to server");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div>
            <div className="mb-6">
                <h1 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-emerald-400">
                    Onboard New Tenant
                </h1>
                <p className="text-slate-400 text-sm">Register a new business and activate their subscription.</p>
            </div>

            <GlassCard variant="cosmos" className="max-w-2xl border-emerald-500/30">
                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* Sales Exec Selection (Temporary) */}
                    <div className="p-4 bg-indigo-900/20 rounded border border-indigo-500/20">
                        <label className="text-xs text-indigo-300 font-bold uppercase tracking-wider mb-2 block">
                            Onboarding By (Sales Executive)
                        </label>
                        <select
                            name="salesId"
                            value={formData.salesId}
                            onChange={handleChange}
                            className="w-full bg-slate-900 border border-indigo-500/40 rounded px-3 py-2 text-white outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                            <option value="">Select Sales Executive</option>
                            {executives.map(ex => (
                                <option key={ex.id} value={ex.id}>
                                    {ex.name} ({ex.user?.email})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Business Name */}
                        <div className="space-y-2">
                            <label className="text-sm text-slate-300">Business Name <span className="text-red-400">*</span></label>
                            <input
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                placeholder="e.g. Sri Krishna Stores"
                                className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2.5 text-white focus:ring-2 focus:ring-emerald-500 outline-none"
                            />
                        </div>

                        {/* Phone Number */}
                        <div className="space-y-2">
                            <label className="text-sm text-slate-300">Phone Number <span className="text-red-400">*</span></label>
                            <input
                                name="phone"
                                type="tel"
                                value={formData.phone}
                                onChange={(e) => {
                                    // Numeric only
                                    const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                                    setFormData(prev => ({ ...prev, phone: val }));
                                }}
                                placeholder="9876543210"
                                className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2.5 text-white focus:ring-2 focus:ring-emerald-500 outline-none"
                            />
                        </div>

                        {/* Business Type */}
                        <div className="space-y-2">
                            <label className="text-sm text-slate-300">Business Type</label>
                            <select
                                name="businessType"
                                value={formData.businessType}
                                onChange={handleChange}
                                className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2.5 text-white focus:ring-2 focus:ring-emerald-500 outline-none"
                            >
                                {businessTypes.map(type => (
                                    <option key={type} value={type}>{type}</option>
                                ))}
                            </select>
                        </div>

                        {/* Subscription Plan */}
                        <div className="space-y-2">
                            <label className="text-sm text-slate-300">Subscription Plan</label>
                            <select
                                name="planId"
                                value={formData.planId}
                                onChange={handleChange}
                                className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2.5 text-white focus:ring-2 focus:ring-emerald-500 outline-none"
                            >
                                {plans.map(plan => (
                                    <option key={plan.id} value={plan.id}>{plan.name}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="pt-4 border-t border-slate-700/50 flex justify-end">
                        <Button
                            variant="cosmos"
                            className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 border-none px-8"
                            disabled={loading}
                        >
                            {loading ? 'Processing...' : 'Register Tenant & Activate'}
                        </Button>
                    </div>
                </form>
            </GlassCard>
        </div>
    );
}
