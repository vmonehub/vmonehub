'use client';

import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { GlassCard } from '@/components/ui/GlassCard';
import { appConfirm } from '@/lib/appDialog';

type Plan = {
    id: string;
    name: string;
    description?: string;
    monthlyPrice?: number;
    yearlyPrice?: number;
    userLimit?: number;
    branchLimit?: number;
    invoiceLimit?: number;
    trialDays?: number;
    features?: { featureKey: string; isEnabled?: boolean }[];
};

type AddOn = {
    id: string;
    name: string;
    description?: string;
    priceMonthly?: number;
    priceYearly?: number;
    isActive?: boolean;
    features?: { featureKey: string }[];
    planMappings?: { planId: string; isAvailable: boolean; plan?: { id: string; name: string } }[];
};

const emptyPlan = {
    name: '',
    description: '',
    monthlyPrice: '',
    yearlyPrice: '',
    userLimit: '',
    branchLimit: '',
    invoiceLimit: '',
    trialDays: '',
    features: '',
};

const emptyAddOn = {
    name: '',
    description: '',
    priceMonthly: '',
    priceYearly: '',
    features: '',
    planIds: [] as string[],
    isActive: true,
};

export default function PlanAddOnManager({ density = 'expanded' }: { density?: 'compact' | 'expanded' }) {
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
    const [plans, setPlans] = useState<Plan[]>([]);
    const [addOns, setAddOns] = useState<AddOn[]>([]);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState('');

    const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
    const [planForm, setPlanForm] = useState(emptyPlan);

    const [editingAddOnId, setEditingAddOnId] = useState<string | null>(null);
    const [addOnForm, setAddOnForm] = useState(emptyAddOn);
    const [draggedPlanId, setDraggedPlanId] = useState<string | null>(null);

    const authHeaders = useMemo<Record<string, string>>(() => {
        const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
        return token ? { Authorization: `Bearer ${token}` } : {} as Record<string, string>;
    }, []);

    const resetPlanForm = () => {
        setEditingPlanId(null);
        setPlanForm(emptyPlan);
    };

    const resetAddOnForm = () => {
        setEditingAddOnId(null);
        setAddOnForm(emptyAddOn);
    };

    const addMappedPlan = (planId: string) => {
        setAddOnForm((prev) =>
            prev.planIds.includes(planId)
                ? prev
                : { ...prev, planIds: [...prev.planIds, planId] },
        );
    };

    const removeMappedPlan = (planId: string) => {
        setAddOnForm((prev) => ({
            ...prev,
            planIds: prev.planIds.filter((id) => id !== planId),
        }));
    };

    const loadAll = async () => {
        setLoading(true);
        setMessage('');
        try {
            const [plansRes, addOnsRes] = await Promise.all([
                fetch(`${API_URL}/plans`, { headers: authHeaders }),
                fetch(`${API_URL}/add-ons`, { headers: authHeaders }),
            ]);
            const plansData = plansRes.ok ? await plansRes.json() : [];
            const addOnsData = addOnsRes.ok ? await addOnsRes.json() : [];
            setPlans(Array.isArray(plansData) ? plansData : []);
            setAddOns(Array.isArray(addOnsData) ? addOnsData : []);
        } catch {
            setMessage('Failed to load plans and add-ons');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadAll();
    }, []);

    const savePlan = async () => {
        if (!planForm.name.trim()) {
            setMessage('Plan name is required');
            return;
        }
        setMessage('');
        const payload = {
            name: planForm.name.trim(),
            description: planForm.description.trim(),
            monthlyPrice: Number(planForm.monthlyPrice || 0),
            yearlyPrice: Number(planForm.yearlyPrice || 0),
            userLimit: Number(planForm.userLimit || 0),
            branchLimit: Number(planForm.branchLimit || 0),
            invoiceLimit: Number(planForm.invoiceLimit || 0),
            trialDays: Number(planForm.trialDays || 0),
            features: String(planForm.features || '')
                .split(',')
                .map((f) => f.trim())
                .filter(Boolean),
        };
        const url = editingPlanId ? `${API_URL}/plans/${editingPlanId}` : `${API_URL}/plans`;
        const method = editingPlanId ? 'PUT' : 'POST';
        try {
            const res = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json',
                    ...authHeaders,
                },
                body: JSON.stringify(payload),
            });
            if (!res.ok) {
                const err = await res.text();
                setMessage(`Failed to save plan: ${err || res.status}`);
                return;
            }
            setMessage(editingPlanId ? 'Plan updated' : 'Plan created');
            resetPlanForm();
            loadAll();
        } catch {
            setMessage('Failed to save plan');
        }
    };

    const removePlan = async (id: string, name: string) => {
        const confirmed = await appConfirm(`Delete plan "${name}"?`, {
            title: 'Delete Plan',
            confirmLabel: 'Delete',
            intent: 'danger',
        });
        if (!confirmed) return;
        setMessage('');
        try {
            const res = await fetch(`${API_URL}/plans/${id}`, {
                method: 'DELETE',
                headers: authHeaders,
            });
            if (!res.ok) {
                const err = await res.text();
                setMessage(`Failed to delete plan: ${err || res.status}`);
                return;
            }
            setMessage('Plan deleted');
            if (editingPlanId === id) resetPlanForm();
            loadAll();
        } catch {
            setMessage('Failed to delete plan');
        }
    };

    const saveAddOn = async () => {
        if (!addOnForm.name.trim()) {
            setMessage('Add-on name is required');
            return;
        }
        if (!addOnForm.planIds.length) {
            setMessage('Select at least one plan mapping for this add-on');
            return;
        }

        const features = addOnForm.features
            .split(',')
            .map((f) => f.trim())
            .filter(Boolean);

        const payload = {
            name: addOnForm.name.trim(),
            type: 'BUNDLE',
            description: addOnForm.description.trim() || addOnForm.name.trim(),
            monthlyPrice: Number(addOnForm.priceMonthly || 0),
            yearlyPrice: Number(addOnForm.priceYearly || 0),
            priceMonthly: Number(addOnForm.priceMonthly || 0),
            priceYearly: Number(addOnForm.priceYearly || 0),
            features,
            planIds: addOnForm.planIds,
            availablePlans: addOnForm.planIds,
            isActive: addOnForm.isActive,
        };
        const url = editingAddOnId ? `${API_URL}/add-ons/${editingAddOnId}` : `${API_URL}/add-ons`;
        const method = editingAddOnId ? 'PUT' : 'POST';
        setMessage('');
        try {
            const res = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json',
                    ...authHeaders,
                },
                body: JSON.stringify(payload),
            });
            if (!res.ok) {
                const err = await res.text();
                setMessage(`Failed to save add-on: ${err || res.status}`);
                return;
            }
            setMessage(editingAddOnId ? 'Add-on updated' : 'Add-on created');
            resetAddOnForm();
            loadAll();
        } catch {
            setMessage('Failed to save add-on');
        }
    };

    const removeAddOn = async (id: string, name: string) => {
        const confirmed = await appConfirm(`Delete add-on "${name}"?`, {
            title: 'Delete Add-on',
            confirmLabel: 'Delete',
            intent: 'danger',
        });
        if (!confirmed) return;
        setMessage('');
        try {
            const res = await fetch(`${API_URL}/add-ons/${id}`, {
                method: 'DELETE',
                headers: authHeaders,
            });
            if (!res.ok) {
                const err = await res.text();
                setMessage(`Failed to delete add-on: ${err || res.status}`);
                return;
            }
            setMessage('Add-on deleted');
            if (editingAddOnId === id) resetAddOnForm();
            loadAll();
        } catch {
            setMessage('Failed to delete add-on');
        }
    };

    const mappedAddOnsByPlan = useMemo(() => {
        const map = new Map<string, AddOn[]>();
        plans.forEach((plan) => map.set(plan.id, []));
        addOns.forEach((addon) => {
            (addon.planMappings || []).forEach((m) => {
                if (!m.isAvailable) return;
                const curr = map.get(m.planId);
                if (curr) curr.push(addon);
            });
        });
        return map;
    }, [plans, addOns]);

    const activeAddOnCount = useMemo(
        () => addOns.filter((addon) => addon.isActive !== false).length,
        [addOns],
    );

    const totalMappings = useMemo(
        () => addOns.reduce((sum, addon) => sum + (addon.planMappings || []).filter((m) => m.isAvailable).length, 0),
        [addOns],
    );

    return (
        <div className="space-y-8">

            <div className={`grid grid-cols-1 md:grid-cols-3 ${density === 'compact' ? 'gap-3' : 'gap-4'}`}>
                <GlassCard className="border border-[var(--card-border)]">
                    <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">Total Plans</p>
                    <p className="mt-2 text-3xl font-black text-[var(--text-primary)]">{plans.length}</p>
                </GlassCard>
                <GlassCard className="border border-[var(--card-border)]">
                    <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">Active Add-ons</p>
                    <p className="mt-2 text-3xl font-black text-[var(--text-primary)]">{activeAddOnCount}</p>
                </GlassCard>
                <GlassCard className="border border-[var(--card-border)]">
                    <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">Total Mappings</p>
                    <p className="mt-2 text-3xl font-black text-[var(--text-primary)]">{totalMappings}</p>
                </GlassCard>
            </div>

            <div className={`grid grid-cols-1 xl:grid-cols-12 ${density === 'compact' ? 'gap-4' : 'gap-6'}`}>
                <GlassCard className={`xl:col-span-4 border border-[var(--card-border)] transition-all duration-300 ${editingPlanId ? 'ring-2 ring-indigo-500/25 shadow-lg' : ''} ${density === 'compact' ? 'space-y-3' : 'space-y-4'}`}>
                    <div className="flex items-center justify-between">
                        <h3 className="font-bold text-lg text-[var(--text-primary)]">
                            Plan Editor
                            <span className={`ml-2 align-middle rounded-full px-2 py-0.5 text-[10px] font-semibold border transition-all ${editingPlanId ? 'border-indigo-400/40 bg-indigo-500/10 text-indigo-600' : 'border-emerald-400/40 bg-emerald-500/10 text-emerald-600'}`}>
                                {editingPlanId ? 'EDIT MODE' : 'CREATE MODE'}
                            </span>
                        </h3>
                        <Button variant="ghost" size="sm" onClick={resetPlanForm}>Reset</Button>
                    </div>
                    <div className="grid grid-cols-1 gap-3">
                        <input className="rounded-xl border px-3 py-2.5 text-sm" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)', color: 'var(--text-primary)' }} placeholder="Plan name" value={planForm.name ?? ''} onChange={(e) => setPlanForm((p) => ({ ...p, name: e.target.value }))} />
                        <textarea className="rounded-xl border px-3 py-2.5 text-sm min-h-[84px]" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)', color: 'var(--text-primary)' }} placeholder="Plan description" value={planForm.description ?? ''} onChange={(e) => setPlanForm((p) => ({ ...p, description: e.target.value }))} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <input className="rounded-xl border px-3 py-2.5 text-sm" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)', color: 'var(--text-primary)' }} placeholder="Monthly ₹" type="number" value={planForm.monthlyPrice ?? ''} onChange={(e) => setPlanForm((p) => ({ ...p, monthlyPrice: e.target.value }))} />
                        <input className="rounded-xl border px-3 py-2.5 text-sm" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)', color: 'var(--text-primary)' }} placeholder="Yearly ₹" type="number" value={planForm.yearlyPrice ?? ''} onChange={(e) => setPlanForm((p) => ({ ...p, yearlyPrice: e.target.value }))} />
                        <input className="rounded-xl border px-3 py-2.5 text-sm" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)', color: 'var(--text-primary)' }} placeholder="Users" type="number" value={planForm.userLimit ?? ''} onChange={(e) => setPlanForm((p) => ({ ...p, userLimit: e.target.value }))} />
                        <input className="rounded-xl border px-3 py-2.5 text-sm" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)', color: 'var(--text-primary)' }} placeholder="Branches" type="number" value={planForm.branchLimit ?? ''} onChange={(e) => setPlanForm((p) => ({ ...p, branchLimit: e.target.value }))} />
                        <input className="rounded-xl border px-3 py-2.5 text-sm" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)', color: 'var(--text-primary)' }} placeholder="Invoices" type="number" value={planForm.invoiceLimit ?? ''} onChange={(e) => setPlanForm((p) => ({ ...p, invoiceLimit: e.target.value }))} />
                        <input className="rounded-xl border px-3 py-2.5 text-sm" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)', color: 'var(--text-primary)' }} placeholder="Trial days" type="number" value={planForm.trialDays ?? ''} onChange={(e) => setPlanForm((p) => ({ ...p, trialDays: e.target.value }))} />
                    </div>
                    <input className="w-full rounded-xl border px-3 py-2.5 text-sm" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)', color: 'var(--text-primary)' }} placeholder="Feature keys (comma separated)" value={planForm.features ?? ''} onChange={(e) => setPlanForm((p) => ({ ...p, features: e.target.value }))} />
                    <Button variant="cosmos" className="w-full" onClick={savePlan}>
                        {editingPlanId ? 'Update Plan' : 'Create Plan'}
                    </Button>
                </GlassCard>

                <div className={`xl:col-span-8 grid grid-cols-1 md:grid-cols-2 ${density === 'compact' ? 'gap-3' : 'gap-4'}`}>
                    {plans.map((plan) => (
                        <GlassCard key={plan.id} className={`border border-[var(--card-border)] transition-all duration-300 hover:-translate-y-0.5 ${density === 'compact' ? 'p-4' : ''}`}>
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h4 className="text-lg font-bold text-[var(--text-primary)]">{plan.name}</h4>
                                    <p className="text-xs mt-1 text-[var(--text-muted)]">{plan.description || 'No description provided'}</p>
                                </div>
                                <div className="rounded-lg px-2.5 py-1 text-xs font-semibold border border-indigo-400/30 text-indigo-600 bg-indigo-500/10">
                                    ₹{Number(plan.yearlyPrice || 0)}/yr
                                </div>
                            </div>
                            <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                                <div className="rounded-lg p-2 border border-[var(--card-border)]"><p className="text-[10px] text-[var(--text-muted)]">Users</p><p className="font-bold text-[var(--text-primary)]">{Number(plan.userLimit || 0)}</p></div>
                                <div className="rounded-lg p-2 border border-[var(--card-border)]"><p className="text-[10px] text-[var(--text-muted)]">Branches</p><p className="font-bold text-[var(--text-primary)]">{Number(plan.branchLimit || 0)}</p></div>
                                <div className="rounded-lg p-2 border border-[var(--card-border)]"><p className="text-[10px] text-[var(--text-muted)]">Invoices</p><p className="font-bold text-[var(--text-primary)]">{Number(plan.invoiceLimit || 0)}</p></div>
                            </div>
                            <div className="mt-4 flex flex-wrap gap-1.5">
                                {(plan.features || []).slice(0, density === 'compact' ? 3 : 6).map((f) => (
                                    <span key={`${plan.id}-${f.featureKey}`} className="rounded-full px-2 py-1 text-[10px] font-medium border border-emerald-500/20 bg-emerald-500/10 text-emerald-600">
                                        {f.featureKey}
                                    </span>
                                ))}
                                {(plan.features || []).length > (density === 'compact' ? 3 : 6) && (
                                    <span className="rounded-full px-2 py-1 text-[10px] font-semibold border border-[var(--card-border)] text-[var(--text-muted)]">
                                        +{(plan.features || []).length - (density === 'compact' ? 3 : 6)}
                                    </span>
                                )}
                            </div>
                            <div className={`mt-4 flex gap-2 ${density === 'compact' ? 'pt-1' : ''}`}>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="flex-1"
                                    onClick={() => {
                                        setEditingPlanId(plan.id);
                                        setPlanForm({
                                            name: plan.name || '',
                                            description: plan.description || '',
                                            monthlyPrice: String(plan.monthlyPrice || ''),
                                            yearlyPrice: String(plan.yearlyPrice || ''),
                                            userLimit: String(plan.userLimit || ''),
                                            branchLimit: String(plan.branchLimit || ''),
                                            invoiceLimit: String(plan.invoiceLimit || ''),
                                            trialDays: String(plan.trialDays || ''),
                                            features: (plan.features || []).map((f) => f.featureKey).join(', '),
                                        });
                                    }}
                                >
                                    Edit
                                </Button>
                                <Button variant="danger" size="sm" className="flex-1" onClick={() => removePlan(plan.id, plan.name)}>
                                    Delete
                                </Button>
                            </div>
                        </GlassCard>
                    ))}
                    {!plans.length && (
                        <div className="md:col-span-2 rounded-2xl border border-dashed p-10 text-center text-sm text-[var(--text-muted)]" style={{ borderColor: 'var(--card-border)' }}>
                            {loading ? 'Loading plans...' : 'No plans available'}
                        </div>
                    )}
                </div>
            </div>

            <div className={`grid grid-cols-1 xl:grid-cols-12 ${density === 'compact' ? 'gap-4' : 'gap-6'}`}>
                <GlassCard className={`xl:col-span-4 border border-[var(--card-border)] transition-all duration-300 ${editingAddOnId ? 'ring-2 ring-indigo-500/25 shadow-lg' : ''} ${density === 'compact' ? 'space-y-3' : 'space-y-4'}`}>
                    <div className="flex items-center justify-between">
                        <h3 className="font-bold text-lg text-[var(--text-primary)]">
                            Add-on Editor
                            <span className={`ml-2 align-middle rounded-full px-2 py-0.5 text-[10px] font-semibold border transition-all ${editingAddOnId ? 'border-indigo-400/40 bg-indigo-500/10 text-indigo-600' : 'border-emerald-400/40 bg-emerald-500/10 text-emerald-600'}`}>
                                {editingAddOnId ? 'EDIT MODE' : 'CREATE MODE'}
                            </span>
                        </h3>
                        <Button variant="ghost" size="sm" onClick={resetAddOnForm}>Reset</Button>
                    </div>
                    <input className="rounded-xl border px-3 py-2.5 text-sm" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)', color: 'var(--text-primary)' }} placeholder="Add-on name" value={addOnForm.name ?? ''} onChange={(e) => setAddOnForm((p) => ({ ...p, name: e.target.value }))} />
                    <input className="rounded-xl border px-3 py-2.5 text-sm" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)', color: 'var(--text-primary)' }} placeholder="Description" value={addOnForm.description ?? ''} onChange={(e) => setAddOnForm((p) => ({ ...p, description: e.target.value }))} />
                    <div className="grid grid-cols-2 gap-3">
                        <input className="rounded-xl border px-3 py-2.5 text-sm" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)', color: 'var(--text-primary)' }} placeholder="Monthly ₹" type="number" value={addOnForm.priceMonthly ?? ''} onChange={(e) => setAddOnForm((p) => ({ ...p, priceMonthly: e.target.value }))} />
                        <input className="rounded-xl border px-3 py-2.5 text-sm" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)', color: 'var(--text-primary)' }} placeholder="Yearly ₹" type="number" value={addOnForm.priceYearly ?? ''} onChange={(e) => setAddOnForm((p) => ({ ...p, priceYearly: e.target.value }))} />
                    </div>
                    <input className="rounded-xl border px-3 py-2.5 text-sm" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)', color: 'var(--text-primary)' }} placeholder="Feature keys (comma separated)" value={addOnForm.features ?? ''} onChange={(e) => setAddOnForm((p) => ({ ...p, features: e.target.value }))} />
                    <label className="flex items-center gap-2 text-sm text-[var(--text-primary)]">
                        <input type="checkbox" checked={addOnForm.isActive ?? true} onChange={(e) => setAddOnForm((p) => ({ ...p, isActive: e.target.checked }))} />
                        Active add-on
                    </label>
                    <div>
                        <p className="text-xs font-semibold mb-2 uppercase tracking-wider text-[var(--text-muted)]">Plan Mapping (Drag or Click)</p>
                        <div
                            className="rounded-xl border border-dashed p-3 min-h-[76px]"
                            style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)' }}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => {
                                e.preventDefault();
                                if (draggedPlanId) addMappedPlan(draggedPlanId);
                                setDraggedPlanId(null);
                            }}
                        >
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">Mapped Plans</p>
                            <div className="flex flex-wrap gap-2">
                                {addOnForm.planIds.map((planId) => {
                                    const mappedPlan = plans.find((p) => p.id === planId);
                                    if (!mappedPlan) return null;
                                    return (
                                        <button
                                            key={planId}
                                            type="button"
                                            draggable
                                            onDragStart={() => setDraggedPlanId(planId)}
                                            onClick={() => removeMappedPlan(planId)}
                                            className="rounded-full px-2.5 py-1 text-[10px] font-semibold border border-emerald-500/30 bg-emerald-500/10 text-emerald-700"
                                            title="Click to remove"
                                        >
                                            {mappedPlan.name} ×
                                        </button>
                                    );
                                })}
                                {addOnForm.planIds.length === 0 && (
                                    <span className="text-xs text-[var(--text-muted)]">Drop plans here or click from available plans.</span>
                                )}
                            </div>
                        </div>
                        <div
                            className="mt-3 rounded-xl border border-dashed p-3"
                            style={{ borderColor: 'var(--card-border)' }}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => {
                                e.preventDefault();
                                if (draggedPlanId) removeMappedPlan(draggedPlanId);
                                setDraggedPlanId(null);
                            }}
                        >
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">Available Plans</p>
                            <div className="flex flex-wrap gap-2">
                                {plans
                                    .filter((plan) => !addOnForm.planIds.includes(plan.id))
                                    .map((plan) => (
                                        <button
                                            key={plan.id}
                                            type="button"
                                            draggable
                                            onDragStart={() => setDraggedPlanId(plan.id)}
                                            onClick={() => addMappedPlan(plan.id)}
                                            className="rounded-full px-2.5 py-1 text-[10px] font-semibold border border-indigo-500/30 bg-indigo-500/10 text-indigo-700"
                                            title="Click to map"
                                        >
                                            + {plan.name}
                                        </button>
                                    ))}
                            </div>
                        </div>
                    </div>
                    <Button variant="cosmos" className="w-full" onClick={saveAddOn}>
                        {editingAddOnId ? 'Update Add-on' : 'Create Add-on'}
                    </Button>
                </GlassCard>

                <div className={`xl:col-span-8 grid grid-cols-1 md:grid-cols-2 ${density === 'compact' ? 'gap-3' : 'gap-4'}`}>
                    {addOns.map((addon) => (
                        <GlassCard key={addon.id} className={`border border-[var(--card-border)] transition-all duration-300 hover:-translate-y-0.5 ${density === 'compact' ? 'p-4' : ''}`}>
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h4 className="text-lg font-bold text-[var(--text-primary)]">{addon.name}</h4>
                                    <p className="text-xs mt-1 text-[var(--text-muted)]">{addon.description || 'No description provided'}</p>
                                </div>
                                <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold border ${addon.isActive === false ? 'text-red-500 border-red-400/30 bg-red-500/10' : 'text-emerald-600 border-emerald-400/30 bg-emerald-500/10'}`}>
                                    {addon.isActive === false ? 'INACTIVE' : 'ACTIVE'}
                                </span>
                            </div>
                            <div className="mt-4 flex gap-2 text-sm">
                                <span className="rounded-lg border px-2 py-1 text-[var(--text-secondary)]" style={{ borderColor: 'var(--card-border)' }}>₹{Number(addon.priceMonthly || 0)}/mo</span>
                                <span className="rounded-lg border px-2 py-1 text-[var(--text-secondary)]" style={{ borderColor: 'var(--card-border)' }}>₹{Number(addon.priceYearly || 0)}/yr</span>
                            </div>
                            <div className="mt-3 flex flex-wrap gap-1.5">
                                {(addon.features || []).map((f) => (
                                    <span key={`${addon.id}-${f.featureKey}`} className="rounded-full px-2 py-1 text-[10px] font-medium border border-indigo-500/20 bg-indigo-500/10 text-indigo-600">
                                        {f.featureKey}
                                    </span>
                                ))}
                                {(addon.features || []).length === 0 && (
                                    <span className="text-xs text-[var(--text-muted)]">No feature keys</span>
                                )}
                            </div>
                            <div className="mt-3 flex flex-wrap gap-1.5">
                                {(addon.planMappings || []).filter((m) => m.isAvailable).map((m) => (
                                    <span key={`${addon.id}-${m.planId}`} className="rounded-full px-2 py-1 text-[10px] font-medium border border-amber-500/20 bg-amber-500/10 text-amber-600">
                                        {m.plan?.name || plans.find((p) => p.id === m.planId)?.name || m.planId}
                                    </span>
                                ))}
                            </div>
                            <div className="mt-4 flex gap-2">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="flex-1"
                                    onClick={() => {
                                        setEditingAddOnId(addon.id);
                                        setAddOnForm({
                                            name: addon.name || '',
                                            description: addon.description || '',
                                            priceMonthly: String(addon.priceMonthly || ''),
                                            priceYearly: String(addon.priceYearly || ''),
                                            features: (addon.features || []).map((f) => f.featureKey).join(', '),
                                            planIds: (addon.planMappings || []).filter((m) => m.isAvailable).map((m) => m.planId),
                                            isActive: addon.isActive ?? true,
                                        });
                                    }}
                                >
                                    Edit
                                </Button>
                                <Button variant="danger" size="sm" className="flex-1" onClick={() => removeAddOn(addon.id, addon.name)}>
                                    Delete
                                </Button>
                            </div>
                        </GlassCard>
                    ))}
                    {!addOns.length && (
                        <div className="md:col-span-2 rounded-2xl border border-dashed p-10 text-center text-sm text-[var(--text-muted)]" style={{ borderColor: 'var(--card-border)' }}>
                            {loading ? 'Loading add-ons...' : 'No add-ons available'}
                        </div>
                    )}
                </div>
            </div>

            <GlassCard className="border border-[var(--card-border)]">
                <h3 className="font-bold text-lg text-[var(--text-primary)] mb-4">Plan to Add-on Matrix</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                    {plans.map((plan) => (
                        <div key={plan.id} className="rounded-xl border p-3" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)' }}>
                            <p className="font-semibold text-[var(--text-primary)]">{plan.name}</p>
                            <p className="text-[11px] text-[var(--text-muted)] mt-1">{plan.description || 'No description'}</p>
                            <div className="mt-3 flex flex-wrap gap-1.5">
                                {(mappedAddOnsByPlan.get(plan.id) || []).map((addon) => (
                                    <span key={`${plan.id}-${addon.id}`} className="rounded-full bg-emerald-500/10 px-2 py-1 text-[10px] border border-emerald-500/20 text-emerald-700">
                                        {addon.name}
                                    </span>
                                ))}
                                {!(mappedAddOnsByPlan.get(plan.id) || []).length && (
                                    <span className="text-[11px] text-[var(--text-muted)]">No mapped add-ons</span>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </GlassCard>
        </div>
    );
}
