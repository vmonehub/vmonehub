'use client';
import React, { useState, useEffect, useRef , Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { useShop } from '@/context/ShopContext';
import { useSystemState } from '@/context/SystemStateContext';
import QRCode from 'qrcode';
import { Check, ArrowRight, ArrowLeft, Loader2, ShieldCheck, Zap } from 'lucide-react';
import { FEATURES_MAP, ADDON_CATEGORIES } from '@/utils/features';

interface Feature {
    featureKey: string;
    isEnabled: boolean;
}

interface Plan {
    id: string;
    name: string;
    description: string;
    monthlyPrice: number;
    yearlyPrice: number;
    userLimit: number;
    branchLimit: number;
    invoiceLimit: number;
    features: Feature[];
}

interface AddOn {
    id: string;
    name: string;
    description: string;
    monthlyPrice: number;
    yearlyPrice: number;
    category: 'FEATURE' | 'COUNT';
    type: string;
    features?: Array<{ featureKey: string }>;
    planMappings?: Array<{ planId: string; isAvailable?: boolean }>;
}

function SubscriptionPageContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { shopDetails } = useShop();
    const { showServerError } = useSystemState();
    const [step, setStep] = useState(1);
    const [loading, setLoading] = useState(true);
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    // Data
    const [plans, setPlans] = useState<Plan[]>([]);
    const [addOns, setAddOns] = useState<AddOn[]>([]);
    const [tenantDetails, setTenantDetails] = useState<any>(null);

    // Selection
    const [selectedPlanId, setSelectedPlanId] = useState<string>('');
    const [selectedAddOnIds, setSelectedAddOnIds] = useState<string[]>([]);
    const [isMonthly, setIsMonthly] = useState(false); // Default to Yearly for better value

    // Upgrade State
    const [previewData, setPreviewData] = useState<any>(null);
    const [paymentRequest, setPaymentRequest] = useState<any>(null);
    const [isPolling, setIsPolling] = useState(false);

    const canvasRef = useRef<HTMLCanvasElement>(null);
    const isExpiredRedirect = searchParams.get('expired') === '1';

    // Fetch Initial Data
    useEffect(() => {
        const fetchAll = async () => {
            try {
                const token = localStorage.getItem('token');
                const user = JSON.parse(localStorage.getItem('user') || '{}');
                const tenantId = user.tenantId;

                if (!tenantId || !token) {
                    router.push('/auth/login');
                    return;
                }

                // 1. Fetch Tenant Full Details
                const tenantRes = await fetch(`${API_URL}/tenants/${tenantId}`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (tenantRes.ok) {
                    const data = await tenantRes.json();
                    setTenantDetails(data);
                }

                // 2. Fetch Plans
                const plansRes = await fetch(`${API_URL}/plans`);
                const plansData = await plansRes.json();

                // Sort plans by price
                const sortedPlans = Array.isArray(plansData)
                    ? plansData.sort((a: any, b: any) => a.monthlyPrice - b.monthlyPrice)
                    : [];
                setPlans(sortedPlans);

                // 3. Fetch Add-ons
                const addOnsRes = await fetch(`${API_URL}/add-ons`);
                const addOnsData = await addOnsRes.json();
                const normalizedAddons: AddOn[] = Array.isArray(addOnsData)
                    ? addOnsData.map((addon: any) => ({
                        ...addon,
                        category: addon.type === 'COUNT' ? 'COUNT' : 'FEATURE',
                        features: Array.isArray(addon.features) ? addon.features : [],
                        planMappings: Array.isArray(addon.planMappings) ? addon.planMappings : [],
                    }))
                    : [];
                setAddOns(normalizedAddons);

            } catch (err) {
                console.error("Failed to load data", err);
            } finally {
                setLoading(false);
            }
        };

        fetchAll();
    }, [API_URL, router]);

    // Helpers
    const getPlanPrice = (plan: Plan) => isMonthly ? plan.monthlyPrice : plan.yearlyPrice;
    const getAddOnPrice = (addon: AddOn) => isMonthly ? addon.monthlyPrice : addon.yearlyPrice;
    const currentPlanId = tenantDetails?.subscription?.planId || tenantDetails?.plan?.id || '';
    const currentPlanName = tenantDetails?.subscription?.plan?.name || tenantDetails?.plan?.name || 'N/A';

    const isAddOnIncluded = (planId: string, addonFeatureKey?: string) => {
        if (!planId || !addonFeatureKey) return false;
        const plan = plans.find(p => p.id === planId);
        if (!plan) return false;
        return plan.features.some(f => f.featureKey === addonFeatureKey && f.isEnabled);
    };

    const handlePlanSelect = (id: string) => {
        setSelectedPlanId(id);
        setSelectedAddOnIds([]);
        setStep(2);
    };

    const toggleAddOn = (id: string) => {
        setSelectedAddOnIds(prev =>
            prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
        );
    };

    const getPreview = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${API_URL}/tenants/${tenantDetails.id}/upgrade/preview`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    planId: selectedPlanId,
                    addOnIds: selectedAddOnIds,
                    interval: isMonthly ? 'MONTHLY' : 'YEARLY', // Pass interval!
                    hasGST: !!tenantDetails.gstin
                })
            });

            const data = await res.json();

            if (!res.ok) {
                showServerError(data.message || 'Failed to calculate pricing');
                setLoading(false);
                return;
            }

            setPreviewData(data);
            setStep(3);
        } catch (err) {
            console.error(err);
            showServerError('Failed to calculate pricing. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const initiateUpgrade = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${API_URL}/tenants/${tenantDetails.id}/upgrade/initiate`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    planId: selectedPlanId,
                    addOnIds: selectedAddOnIds,
                    interval: isMonthly ? 'MONTHLY' : 'YEARLY',
                    hasGST: !!tenantDetails.gstin,
                    email: tenantDetails.email,
                    phone: tenantDetails.phone,
                    gstin: tenantDetails.gstin,
                    contactPerson: tenantDetails.users?.[0]?.name || tenantDetails.name,
                })
            });

            if (!res.ok) throw new Error('Upgrade Failed');

            const data = await res.json();
            setPaymentRequest(data.paymentRequest);
            setStep(4);
            setIsPolling(true);
        } catch (err) {
            console.error(err);
            showServerError('Failed to initiate upgrade. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    // Render QR
    useEffect(() => {
        if (step === 4 && paymentRequest?.qrCodeData && canvasRef.current) {
            QRCode.toCanvas(canvasRef.current, paymentRequest.qrCodeData, {
                width: 256,
                margin: 2,
                color: { dark: '#000000', light: '#ffffff' }
            });
        }
    }, [step, paymentRequest]);

    // Poll Payment
    useEffect(() => {
        if (!isPolling || !paymentRequest) return;

        const interval = setInterval(async () => {
            try {
                const token = localStorage.getItem('token');
                const res = await fetch(`${API_URL}/sales/payment-requests/${paymentRequest.id}`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                const data = await res.json();

                if (data.status === 'PAID' || data.status === 'VERIFIED') {
                    setIsPolling(false);
                    setStep(5); // Success
                    setTimeout(() => window.location.href = '/portal/dashboard', 3000);
                }
            } catch (e) { console.error(e); }
        }, 3000);

        return () => clearInterval(interval);
    }, [isPolling, paymentRequest, API_URL]);


    if (loading && step === 1) return (
        <div className="flex justify-center items-center min-h-[100dvh] flex flex-col text-slate-500 gap-2">
            <Loader2 className="animate-spin" /> Loading Plans...
        </div>
    );

    return (
        <div className="max-w-7xl mx-auto space-y-8 pb-20 px-4 md:px-8 pt-8">
            {isExpiredRedirect && (
                <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-4 md:p-5 flex gap-3 items-start animate-fade-in-up">
                    <div className="bg-amber-100 p-2 rounded-full text-amber-600 mt-1"><Zap size={18} /></div>
                    <div>
                        <p className="font-bold text-[var(--text-primary)]">Trial expired. Upgrade required.</p>
                        <p className="text-sm text-[var(--text-secondary)] mt-1">
                            Access is blocked for billing, purchases, and data changes until you upgrade.
                        </p>
                    </div>
                </div>
            )}

            {/* Header */}
            <div className="rounded-2xl border p-6 md:p-8 admin-card-hover text-center space-y-4" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--card-bg)' }}>
                <h1 className="text-4xl font-black tracking-tight text-[var(--text-primary)]">
                    {step === 5 ? 'Upgrade Successful!' : 'Choose Your Plan'}
                </h1>
                <p className="text-lg text-[var(--text-secondary)] max-w-2xl mx-auto">
                    {step === 5 ? 'Redirecting to your dashboard...' : 'Select the perfect plan for your business needs. Upgrade seamlessly as you grow.'}
                </p>
                {step < 5 && (
                    <div className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm font-semibold text-emerald-700">
                        Current plan: {currentPlanName}
                    </div>
                )}

                {/* Billing Toggle */}
                {step === 1 && (
                    <div className="flex justify-center mt-8">
                        <div className="bg-slate-100 p-1 rounded-full flex relative">
                            <button
                                onClick={() => setIsMonthly(true)}
                                className={`px-6 py-2 rounded-full text-sm font-bold transition-all ${isMonthly ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                Monthly
                            </button>
                            <button
                                onClick={() => setIsMonthly(false)}
                                className={`px-6 py-2 rounded-full text-sm font-bold transition-all ${!isMonthly ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                Yearly <span className="text-xs ml-1 text-green-500 font-extrabold">-20%</span>
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Steps Progress */}
            {step < 5 && (
                <div className="flex justify-center gap-2 md:gap-8 text-sm font-medium text-[var(--text-secondary)] mb-12 overflow-x-auto py-2">
                    {[
                        { id: 1, label: 'Select Plan' },
                        { id: 2, label: 'Add-ons' },
                        { id: 3, label: 'Review' },
                        { id: 4, label: 'Payment' }
                    ].map((s, i) => (
                        <div key={s.id} className={`flex items-center gap-2 ${step >= s.id ? 'text-indigo-600 font-bold' : 'opacity-50'}`}>
                            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs border ${step >= s.id ? 'border-indigo-600 bg-indigo-50' : 'border-slate-300'}`}>
                                {step > s.id ? <Check size={14} /> : s.id}
                            </div>
                            <span className="whitespace-nowrap">{s.label}</span>
                            {i < 3 && <div className="w-8 h-[1px] bg-slate-200 mx-2 hidden md:block"></div>}
                        </div>
                    ))}
                </div>
            )}

            {/* Step 1: Plans */}
            {step === 1 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {plans.map(plan => {
                        const isCurrentPlan = currentPlanId === plan.id;
                        const isSelected = selectedPlanId === plan.id;
                        return (
                        <GlassCard
                            key={plan.id}
                            className={`relative flex flex-col h-full cursor-pointer transition-all duration-300 hover:border-indigo-500 hover:shadow-xl hover:-translate-y-1 ${isSelected ? 'border-indigo-600 ring-2 ring-indigo-600/20 shadow-lg scale-[1.02]' : ''} ${isCurrentPlan ? 'border-emerald-500/60 ring-2 ring-emerald-500/20' : ''}`}
                            onClick={() => handlePlanSelect(plan.id)}
                            variant={plan.name === 'Premium' ? 'fresh' : undefined}
                        >
                            {isCurrentPlan && (
                                <div className="absolute top-0 left-0 bg-emerald-600 text-white text-[10px] font-bold px-3 py-1 rounded-br-lg rounded-tl-lg">
                                    CURRENT PLAN
                                </div>
                            )}
                            {plan.name === 'Premium' && (
                                <div className="absolute top-0 right-0 bg-indigo-600 text-white text-xs font-bold px-3 py-1 rounded-bl-lg rounded-tr-lg">
                                    MOST POPULAR
                                </div>
                            )}

                            <div className="mb-6">
                                <h3 className="text-xl font-bold mb-2 text-[var(--text-primary)]">{plan.name}</h3>
                                <p className="text-sm text-[var(--text-secondary)] min-h-[40px]">{plan.description}</p>
                            </div>

                            <div className="mb-6">
                                <div className="flex items-baseline">
                                    <span className="text-3xl font-black text-[var(--text-primary)]">₹{getPlanPrice(plan)}</span>
                                    <span className="text-[var(--text-secondary)] ml-1">/{isMonthly ? 'mo' : 'yr'}</span>
                                </div>
                            </div>

                            <div className="flex-1 space-y-3 mb-8">
                                <div className="text-sm font-semibold text-[var(--text-primary)] pb-2 border-b border-slate-100">
                                    Includes:
                                </div>
                                {/* Limits */}
                                <div key="limits" className="text-sm text-[var(--text-secondary)] flex gap-2">
                                    <Check size={16} className="text-green-500 shrink-0 mt-0.5" />
                                    <span>{plan.userLimit} User{plan.userLimit > 1 ? 's' : ''}</span>
                                </div>
                                <div key="branches" className="text-sm text-[var(--text-secondary)] flex gap-2">
                                    <Check size={16} className="text-green-500 shrink-0 mt-0.5" />
                                    <span>{plan.branchLimit} Branch{plan.branchLimit > 1 ? 'es' : ''}</span>
                                </div>
                                <div key="invoices" className="text-sm text-[var(--text-secondary)] flex gap-2">
                                    <Check size={16} className="text-green-500 shrink-0 mt-0.5" />
                                    <span>{plan.invoiceLimit >= 999999 ? 'Unlimited' : plan.invoiceLimit} Invoices/mo</span>
                                </div>

                                {/* Feature List (Top 5 + count) */}
                                {plan.features?.slice(0, 5).map((f, i) => (
                                    <div key={i} className="text-sm text-[var(--text-secondary)] flex gap-2">
                                        <Check size={16} className="text-indigo-500 shrink-0 mt-0.5" />
                                        <span>{FEATURES_MAP[f.featureKey] || f.featureKey}</span>
                                    </div>
                                ))}
                                {plan.features?.length > 5 && (
                                    <div className="text-xs text-indigo-600 font-medium pl-6">
                                        + {plan.features.length - 5} more features
                                    </div>
                                )}
                            </div>

                            <Button className="w-full mt-auto font-bold py-6 group" variant={isSelected || isCurrentPlan ? 'primary' : 'outline'}>
                                {isSelected ? 'Selected' : isCurrentPlan ? 'Current Plan' : 'Select Plan'}
                            </Button>
                        </GlassCard>
                        );
                    })}
                </div>
            )}

            {/* Step 2: Add-ons */}
            {step === 2 && (
                <div className="max-w-5xl mx-auto">
                    <h3 className="text-xl font-bold mb-6 text-[var(--text-primary)]">Optional Add-ons</h3>

                    {/* Group by Category: Resource Packs vs Features */}
                    {['COUNT', 'FEATURE'].map(cat => {
                        const catAddons = addOns.filter(a => a.category === cat);
                        if (catAddons.length === 0) return null;

                        return (
                            <div key={cat} className="mb-10">
                                <h4 className="text-sm font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-4 border-b border-slate-200 pb-2">
                                    {(ADDON_CATEGORIES as any)[cat] || cat}
                                </h4>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {catAddons.map(addon => {
                                        const mappedToPlan = addon.type === 'COUNT'
                                            ? true
                                            : (addon.planMappings || []).some((mapping) => mapping.planId === selectedPlanId && mapping.isAvailable !== false);
                                        const isIncludedInPlan = addon.type !== 'COUNT'
                                            && (addon.features || []).length > 0
                                            && (addon.features || []).every((f) => isAddOnIncluded(selectedPlanId, f.featureKey));
                                        const isSelected = selectedAddOnIds.includes(addon.id) || isIncludedInPlan;
                                        const price = getAddOnPrice(addon);

                                        return (
                                            <GlassCard
                                                key={addon.id}
                                                className={`relative transition-all ${!mappedToPlan ? 'opacity-50' : 'cursor-pointer hover:border-indigo-400'} ${isSelected ? 'border-indigo-600 bg-indigo-50/50 ring-1 ring-indigo-600/20' : ''}`}
                                                onClick={() => {
                                                    if (!mappedToPlan || isIncludedInPlan) return;
                                                    toggleAddOn(addon.id);
                                                }}
                                            >
                                                <div className="flex justify-between items-start gap-4">
                                                    <div>
                                                        <h4 className="font-bold text-[var(--text-primary)]">{addon.name}</h4>
                                                        <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">{addon.description}</p>
                                                        {!mappedToPlan && (
                                                            <p className="mt-2 text-[10px] font-semibold text-amber-600">Not available for selected plan</p>
                                                        )}
                                                        {isIncludedInPlan && (
                                                            <p className="mt-2 text-[10px] font-semibold text-emerald-600">Included in selected plan</p>
                                                        )}
                                                    </div>
                                                    <div className="text-right whitespace-nowrap">
                                                        <span className="font-bold text-lg text-indigo-700">₹{price}</span>
                                                        <span className="text-[10px] text-slate-400 block">/{isMonthly ? 'mo' : 'yr'}</span>
                                                    </div>
                                                </div>
                                                {isSelected && (
                                                    <div className="absolute -top-2 -right-2 bg-indigo-600 text-white rounded-full p-1 shadow-md">
                                                        <Check size={12} />
                                                    </div>
                                                )}
                                            </GlassCard>
                                        )
                                    })}
                                </div>
                            </div>
                        );
                    })}

                    <div className="flex justify-between mt-12 pt-6 border-t border-slate-200">
                        <Button variant="ghost" onClick={() => setStep(1)} className="text-slate-500 hover:text-slate-800">
                            <ArrowLeft size={16} className="mr-2" /> Change Plan
                        </Button>
                        <Button onClick={getPreview} disabled={loading} className="px-8 font-bold shadow-lg shadow-indigo-200" variant="cosmos">
                            {loading ? <Loader2 className="animate-spin" /> : 'Review Upgrade'} <ArrowRight size={16} className="ml-2" />
                        </Button>
                    </div>
                </div>
            )}

            {/* Step 3: Review */}
            {step === 3 && previewData && (
                <div className="max-w-2xl mx-auto">
                    <GlassCard className="space-y-8 p-8 md:p-10 border-indigo-100 shadow-xl">
                        <h2 className="text-2xl font-bold border-b border-slate-100 pb-6 text-center">Order Summary</h2>

                        <div className="space-y-4">
                            <div className="flex justify-between items-center py-2">
                                <div>
                                    <h4 className="font-bold text-lg text-[var(--text-primary)]">{previewData.plan?.name} Plan</h4>
                                    <p className="text-sm text-[var(--text-secondary)]">{isMonthly ? 'Monthly' : 'Yearly'} Billing</p>
                                </div>
                                <span className="font-bold text-lg">₹{previewData.plan?.price}</span>
                            </div>

                            {previewData.addOns && previewData.addOns.length > 0 && (
                                <div className="space-y-2 pt-2">
                                    <h5 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Add-ons</h5>
                                    {previewData.addOns.map((addon: any) => (
                                        <div key={addon.id} className="flex justify-between text-sm">
                                            <span className="text-[var(--text-secondary)]">{addon.name}</span>
                                            <span className="font-medium">₹{addon.price}</span>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Tax / GST Calculation if in Preview Data (Assuming backend returns distinct component, verify schema) */}
                            {/* Assuming backend returns 'total' which includes tax? Or breakdown? */}
                            {/* The backend 'PricingService' usually calculates tax if GSTIN is present. */}
                            {/* Let's show Total directly as that's what backend returns currently. */}

                            <div className="bg-slate-50 p-4 rounded-xl flex justify-between items-center mt-6 border border-slate-100">
                                <span className="text-slate-600 font-medium">Total Payable Amount</span>
                                <span className="text-2xl font-black text-indigo-700">₹{previewData.total}</span>
                            </div>
                        </div>

                        <div className="flex justify-between pt-6">
                            <Button variant="ghost" onClick={() => setStep(2)}>Back</Button>
                            <Button onClick={initiateUpgrade} disabled={loading} className="px-10 py-6 text-lg font-bold shadow-xl shadow-indigo-300 transform transition-all hover:-translate-y-1" variant="cosmos">
                                {loading ? <Loader2 className="animate-spin" /> : 'Proceed to Payment'}
                            </Button>
                        </div>
                    </GlassCard>
                </div>
            )}

            {/* Step 4: Payment */}
            {step === 4 && paymentRequest && (
                <div className="max-w-md mx-auto text-center transform transition-all animate-fade-in-up">
                    <GlassCard className="space-y-8 p-8 border-indigo-200 shadow-2xl bg-gradient-to-b from-white to-indigo-50/30">
                        <div>
                            <h3 className="text-xl font-bold text-[var(--text-primary)] mb-2">Scan & Pay</h3>
                            <p className="text-sm text-[var(--text-secondary)]">Use any UPI app to complete the payment</p>
                        </div>

                        <div className="flex justify-center">
                            <div className="bg-white p-4 rounded-2xl shadow-inner border border-slate-100 inline-block">
                                <canvas ref={canvasRef} className="rounded-lg" />
                            </div>
                        </div>

                        <div>
                            <p className="text-3xl font-black text-[var(--text-primary)]">₹{paymentRequest.totalAmount}</p>
                            <div className="mt-4 flex items-center justify-center gap-2 text-indigo-600 bg-indigo-50 py-2 rounded-lg text-sm font-medium animate-pulse">
                                <Loader2 size={16} className="animate-spin" />
                                Verifying payment status...
                            </div>
                        </div>

                        <Button variant="ghost" onClick={() => setStep(3)} className="w-full text-slate-400 hover:text-slate-600">
                            Cancel Transaction
                        </Button>
                    </GlassCard>
                </div>
            )}

            {/* Step 5: Success */}
            {step === 5 && (
                <div className="max-w-md mx-auto text-center py-12 animate-fade-in-up">
                    <div className="bg-gradient-to-tr from-emerald-400 to-teal-500 w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-8 shadow-lg shadow-emerald-200">
                        <ShieldCheck size={48} className="text-white" />
                    </div>
                    <h2 className="text-3xl font-bold mb-4 text-[var(--text-primary)]">Welcome Aboard!</h2>
                    <p className="text-[var(--text-secondary)] text-lg mb-8">Your account has been successfully upgraded. You can now access all the premium features.</p>
                    <Button className="w-full py-6 text-lg" variant="primary" onClick={() => window.location.href = '/portal/dashboard'}>
                        Go to Dashboard
                    </Button>
                </div>
            )}
        </div>
    );
}


export default function SubscriptionPage() {
    return (
        <Suspense fallback={<div className="p-8 text-center text-gray-500">Loading...</div>}>
            <SubscriptionPageContent />
        </Suspense>
    );
}
