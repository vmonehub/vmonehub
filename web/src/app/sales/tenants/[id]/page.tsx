'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

interface TenantDetails {
    id: string;
    name: string;
    businessType: string;
    phone: string;
    email: string;
    street?: string;
    city?: string;
    state?: string;
    stateCode?: string;
    gstin?: string;
    plan: {
        id: string;
        name: string;
    };
    subscription: {
        status: string;
        startDate: string;
        endDate?: string;
    };
}

export default function TenantDetailsPage() {
    const params = useParams();
    const router = useRouter();
    const tenantId = params.id as string;

    const [tenant, setTenant] = useState<TenantDetails | null>(null);
    const [loading, setLoading] = useState(true);
    const [editing, setEditing] = useState(false);
    const [formData, setFormData] = useState({
        name: '',
        businessType: '',
        phone: '',
        email: '',
        street: '',
        city: '',
        state: '',
        stateCode: '',
        planId: ''
    });
    const [plans, setPlans] = useState<any[]>([]);
    const [states, setStates] = useState<any[]>([]);
    const [cities, setCities] = useState<string[]>([]);

    useEffect(() => {
        fetchTenantDetails();
        fetchPlans();
        fetchStates();
    }, [tenantId]);

    const fetchTenantDetails = async () => {
        try {
            const res = await fetch(`${API_URL}/tenants/${tenantId}`);
            const data = await res.json();
            setTenant(data);
            setFormData({
                name: data.name,
                businessType: data.businessType,
                phone: data.phone,
                email: data.email,
                street: data.street || '',
                city: data.city || '',
                state: data.state || '',
                stateCode: data.stateCode || '',
                planId: data.plan?.id || ''
            });
        } catch (error) {
            console.error('Failed to fetch tenant:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchPlans = async () => {
        try {
            const res = await fetch(`${API_URL}/plans`);
            const data = await res.json();
            setPlans(data);
        } catch (error) {
            console.error('Failed to fetch plans:', error);
        }
    };

    const fetchStates = async () => {
        try {
            const res = await fetch(`${API_URL}/sales/states`);
            const data = await res.json();
            if (Array.isArray(data)) {
                setStates(data);
            }
        } catch (error) {
            console.error('Failed to fetch states:', error);
        }
    };

    const handleStateChange = async (stateCode: string) => {
        setFormData({ ...formData, stateCode, city: '' });
        if (stateCode) {
            try {
                const res = await fetch(`${API_URL}/sales/cities/${stateCode}`);
                const data = await res.json();
                setCities(data.cities || []);
            } catch (error) {
                console.error('Failed to fetch cities:', error);
            }
        }
    };

    const handleSave = async () => {
        try {
            const res = await fetch(`${API_URL}/tenants/${tenantId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });

            if (res.ok) {
                alert('Tenant updated successfully!');
                setEditing(false);
                fetchTenantDetails();
            } else {
                const error = await res.json();
                alert(`Error: ${error.message || 'Failed to update tenant'}`);
            }
        } catch (error) {
            console.error('Error updating tenant:', error);
            alert('Failed to update tenant');
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-950 flex items-center justify-center">
                <div className="text-emerald-400">Loading...</div>
            </div>
        );
    }

    if (!tenant) {
        return (
            <div className="min-h-screen bg-slate-950 flex items-center justify-center">
                <div className="text-red-400">Tenant not found</div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-950 p-3 md:p-6 pt-16 lg:pt-6">
            <div className="max-w-4xl mx-auto">
                {/* Header */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-4 md:mb-6 gap-4">
                    <div>
                        <button
                            onClick={() => router.back()}
                            className="text-slate-400 hover:text-white mb-2 flex items-center gap-2 text-sm"
                        >
                            ← Back to Tenants
                        </button>
                        <h1 className="text-responsive-2xl font-bold text-white">{tenant.name}</h1>
                        <p className="text-responsive-sm text-slate-400">{tenant.businessType}</p>
                    </div>
                    <div className="flex gap-2 w-full sm:w-auto">
                        {!editing ? (
                            <button
                                onClick={() => setEditing(true)}
                                className="flex-1 sm:flex-none tap-target px-4 py-2 bg-emerald-600 text-white rounded hover:bg-emerald-700"
                            >
                                Edit Details
                            </button>
                        ) : (
                            <>
                                <button
                                    onClick={() => {
                                        setEditing(false);
                                        fetchTenantDetails();
                                    }}
                                    className="flex-1 sm:flex-none tap-target px-4 py-2 bg-slate-700 text-white rounded hover:bg-slate-600"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleSave}
                                    className="flex-1 sm:flex-none tap-target px-4 py-2 bg-emerald-600 text-white rounded hover:bg-emerald-700"
                                >
                                    Save Changes
                                </button>
                            </>
                        )}
                    </div>
                </div>

                {/* Tenant Details */}
                <div className="bg-slate-900 rounded-lg p-6 space-y-6">
                    {/* Business Information */}
                    <div>
                        <h2 className="text-lg md:text-xl font-semibold text-white mb-4">Business Information</h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="text-sm text-slate-400">Business Name</label>
                                {editing ? (
                                    <input
                                        type="text"
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        className="w-full mt-1 bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white"
                                    />
                                ) : (
                                    <p className="text-white mt-1">{tenant.name}</p>
                                )}
                            </div>
                            <div>
                                <label className="text-sm text-slate-400">Business Type</label>
                                {editing ? (
                                    <select
                                        value={formData.businessType}
                                        onChange={(e) => setFormData({ ...formData, businessType: e.target.value })}
                                        className="w-full mt-1 bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white"
                                    >
                                        <option value="RETAIL">Retail</option>
                                        <option value="WHOLESALE">Wholesale</option>
                                        <option value="MANUFACTURING">Manufacturing</option>
                                        <option value="SERVICES">Services</option>
                                    </select>
                                ) : (
                                    <p className="text-white mt-1">{tenant.businessType}</p>
                                )}
                            </div>
                            <div>
                                <label className="text-sm text-slate-400">Phone</label>
                                {editing ? (
                                    <input
                                        type="tel"
                                        value={formData.phone}
                                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                        className="w-full mt-1 bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white"
                                    />
                                ) : (
                                    <p className="text-white mt-1">{tenant.phone}</p>
                                )}
                            </div>
                            <div>
                                <label className="text-sm text-slate-400">Email</label>
                                {editing ? (
                                    <input
                                        type="email"
                                        value={formData.email}
                                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                        className="w-full mt-1 bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white"
                                    />
                                ) : (
                                    <p className="text-white mt-1">{tenant.email}</p>
                                )}
                            </div>
                            <div className="col-span-2">
                                <label className="text-sm text-slate-400">GSTIN (Cannot be edited)</label>
                                <p className="text-slate-500 mt-1">{tenant.gstin || 'Not provided'}</p>
                            </div>
                        </div>
                    </div>

                    {/* Address */}
                    <div>
                        <h2 className="text-lg md:text-xl font-semibold text-white mb-4">Address</h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="col-span-2">
                                <label className="text-sm text-slate-400">Street</label>
                                {editing ? (
                                    <input
                                        type="text"
                                        value={formData.street}
                                        onChange={(e) => setFormData({ ...formData, street: e.target.value })}
                                        className="w-full mt-1 bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white"
                                    />
                                ) : (
                                    <p className="text-white mt-1">{tenant.street || 'Not provided'}</p>
                                )}
                            </div>
                            <div>
                                <label className="text-sm text-slate-400">State</label>
                                {editing ? (
                                    <select
                                        value={formData.stateCode}
                                        onChange={(e) => handleStateChange(e.target.value)}
                                        className="w-full mt-1 bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white"
                                    >
                                        <option value="">Select State</option>
                                        {states.map((state) => (
                                            <option key={state.gstCode} value={state.gstCode}>
                                                {state.name}
                                            </option>
                                        ))}
                                    </select>
                                ) : (
                                    <p className="text-white mt-1">{tenant.state || 'Not provided'}</p>
                                )}
                            </div>
                            <div>
                                <label className="text-sm text-slate-400">City</label>
                                {editing ? (
                                    <select
                                        value={formData.city}
                                        onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                                        disabled={!formData.stateCode}
                                        className="w-full mt-1 bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white disabled:opacity-50"
                                    >
                                        <option value="">Select City</option>
                                        {cities.map((city) => (
                                            <option key={city} value={city}>
                                                {city}
                                            </option>
                                        ))}
                                    </select>
                                ) : (
                                    <p className="text-white mt-1">{tenant.city || 'Not provided'}</p>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Subscription */}
                    <div>
                        <h2 className="text-lg md:text-xl font-semibold text-white mb-4">Subscription</h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="text-sm text-slate-400">Plan</label>
                                {editing ? (
                                    <>
                                        <select
                                            value={formData.planId}
                                            onChange={(e) => {
                                                const selectedPlan = plans.find(p => p.id === e.target.value);
                                                const isStarter = selectedPlan?.name.toLowerCase() === 'starter';
                                                const hasGST = !!tenant.gstin;
                                                const isDisabled = !hasGST && !isStarter;

                                                if (isDisabled) {
                                                    alert('⚠️ GST registration is required to select this plan.\n\nThis tenant does not have GST registration and can only use the Starter plan.');
                                                    return;
                                                }
                                                setFormData({ ...formData, planId: e.target.value });
                                            }}
                                            className="w-full mt-1 bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white"
                                        >
                                            <option value="">Select Plan</option>
                                            {plans.map((plan) => {
                                                const isStarter = plan.name.toLowerCase() === 'starter';
                                                const hasGST = !!tenant.gstin;
                                                const isDisabled = !hasGST && !isStarter;
                                                return (
                                                    <option
                                                        key={plan.id}
                                                        value={plan.id}
                                                        disabled={isDisabled}
                                                    >
                                                        {plan.name}{isDisabled ? ' (GST Required)' : ''}
                                                    </option>
                                                );
                                            })}
                                        </select>
                                        {!tenant.gstin && (
                                            <p className="text-xs text-amber-400 mt-1">🔒 Professional and Enterprise plans require GST registration</p>
                                        )}
                                    </>
                                ) : (
                                    <p className="text-white mt-1">{tenant.plan?.name || 'No plan'}</p>
                                )}
                            </div>
                            <div>
                                <label className="text-sm text-slate-400">Status</label>
                                <p className="text-white mt-1">
                                    <span className={`px-2 py-1 rounded text-xs ${tenant.subscription?.status === 'ACTIVE'
                                        ? 'bg-emerald-900 text-emerald-300'
                                        : 'bg-slate-700 text-slate-300'
                                        }`}>
                                        {tenant.subscription?.status || 'INACTIVE'}
                                    </span>
                                </p>
                            </div>
                            <div>
                                <label className="text-sm text-slate-400">Start Date</label>
                                <p className="text-white mt-1">
                                    {tenant.subscription?.startDate
                                        ? new Date(tenant.subscription.startDate).toLocaleDateString()
                                        : 'Not started'}
                                </p>
                            </div>
                            {tenant.subscription?.endDate && (
                                <div>
                                    <label className="text-sm text-slate-400">End Date</label>
                                    <p className="text-white mt-1">
                                        {new Date(tenant.subscription.endDate).toLocaleDateString()}
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
