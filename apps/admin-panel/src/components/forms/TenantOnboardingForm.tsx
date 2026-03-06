'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import AddressForm from './AddressForm';
import {
    normalizeStateCode,
    resolveStateCodeFromStateName,
} from '@/utils/gstState';



interface TenantOnboardingFormProps {
    onSuccess?: () => void;
    prefilledSalesId?: string;
}

export default function TenantOnboardingForm({ onSuccess, prefilledSalesId }: TenantOnboardingFormProps) {
    const router = useRouter();
    const [currentStep, setCurrentStep] = useState(1);
    const [executives, setExecutives] = useState<any[]>([]);
    const [plans, setPlans] = useState<any[]>([]);
    const [addOns, setAddOns] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [quotation, setQuotation] = useState<any>(null);

    // Form State
    const [formData, setFormData] = useState({
        name: '',
        businessType: 'RETAIL',
        phone: '',
        email: '',
        password: '',
        salesId: prefilledSalesId || '',

        // Step 2 factors
        planId: '',
        region: 'RURAL' as 'RURAL' | 'SEMI_URBAN' | 'URBAN',
        hasGST: false,
        gstInclusive: false,

        // Step 3
        addOnIds: [] as string[],

        // Address fields
        street: '',
        city: '',
        state: '',
        stateCode: '',
        pincode: '',
        locality: '',
        gstin: ''
    });

    const [gstError, setGstError] = useState<string>('');
    const businessTypes = ['RETAIL', 'RESTAURANT', 'PHARMACY', 'SERVICE', 'GROCERY'];

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
    const selectedPlan = plans.find(p => p.id === formData.planId);
    const isSelectedPlanTrial = String(selectedPlan?.name || '').toLowerCase().includes('trial');
    const validateEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const emailPatternInvalid = Boolean(formData.email) && !validateEmail(formData.email);

    // Initial Data Fetch
    useEffect(() => {
        if (prefilledSalesId) {
            setFormData(prev => ({ ...prev, salesId: prefilledSalesId }));
        }

        // Fetch Executives
        fetch(`${API_URL}/sales/executives`)
            .then(res => res.json())
            .then(data => {
                setExecutives(data);
                if (!prefilledSalesId && data.length > 0) {
                    setFormData(prev => ({ ...prev, salesId: data[0].id }));
                }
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

        // Fetch Add-ons
        fetch(`${API_URL}/add-ons`)
            .then(res => res.json())
            .then(data => setAddOns(data))
            .catch(err => console.error(err));
    }, [prefilledSalesId]);

    // Helpers
    const handleChange = (field: string, value: any) => {
        setFormData(prev => ({ ...prev, [field]: value }));
        if (field === 'gstin' || field === 'stateCode' || field === 'state' || field === 'pincode') setGstError('');
    };

    // GSTIN Validation
    useEffect(() => {
        const normalizedGstin = String(formData.gstin || '').trim().toUpperCase();
        const expectedStateCode =
            normalizeStateCode(formData.stateCode) ||
            resolveStateCodeFromStateName(formData.state);

        if (normalizedGstin.length === 15 && expectedStateCode) {
            const gstinStateCode = normalizedGstin.substring(0, 2);
            if (gstinStateCode !== expectedStateCode) {
                setGstError(`GSTIN state code (${gstinStateCode}) mismatch (${expectedStateCode})`);
            } else {
                setGstError('');
            }
        } else {
            setGstError('');
        }
    }, [formData.gstin, formData.stateCode, formData.state]);

    // Navigation Logic
    const handleNext = async () => {
        if (currentStep === 1 && emailPatternInvalid) {
            alert('Please enter a valid email address');
            return;
        }

        if (currentStep === 2 && isSelectedPlanTrial) {
            // Free Trial flow: skip add-ons and move directly to quotation review.
            setLoading(true);
            try {
                const res = await fetch(`${API_URL}/sales/quotation/preview`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        planId: formData.planId,
                        region: formData.region,
                        addOnIds: [],
                        hasGST: formData.hasGST
                    })
                });
                const data = await res.json();
                setQuotation(data);
                setCurrentStep(4);
            } catch (err) {
                alert('Failed to generate quotation');
            } finally {
                setLoading(false);
            }
            return;
        }

        if (currentStep === 3) {
            // Generate Quotation Preview before Step 4
            setLoading(true);
            try {
                const res = await fetch(`${API_URL}/sales/quotation/preview`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        planId: formData.planId,
                        region: formData.region,
                        addOnIds: formData.addOnIds,
                        hasGST: formData.hasGST
                    })
                });
                const data = await res.json();
                setQuotation(data);
                setCurrentStep(4);
            } catch (err) {
                alert('Failed to generate quotation');
            } finally {
                setLoading(false);
            }
        } else if (currentStep === 4) {
            // Proceed to Payment/Activation (Step 5)
            // Ideally creates a pending payment request here
            setCurrentStep(5);
        } else {
            setCurrentStep(prev => prev + 1);
        }
    };

    const handleBack = () => {
        if (currentStep === 4 && isSelectedPlanTrial) {
            // Trial flow reaches review from step 2, so back should return to plan selection.
            setCurrentStep(2);
            return;
        }
        setCurrentStep(prev => prev - 1);
    };

    // Final Submission
    const handleActivate = async () => {
        if (!formData.locality) {
            alert('Locality is required');
            return;
        }

        setLoading(true);

        // Get Current Admin ID (assuming stored in localStorage 'user' or 'auth')
        const storedUser = localStorage.getItem('user');
        const adminId = storedUser ? JSON.parse(storedUser).id : null;

        try {
            const res = await fetch(`${API_URL}/sales/register-tenant`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    salesId: formData.salesId || null, // Allow null if Admin
                    createdById: adminId, // Track Admin as creator
                    name: formData.name,
                    businessType: formData.businessType,
                    phone: formData.phone,
                    planId: formData.planId,
                    email: formData.email,
                    password: formData.password,
                    region: formData.region,
                    addOnIds: isSelectedPlanTrial ? [] : formData.addOnIds,
                    street: formData.street,
                    city: formData.city,
                    locality: formData.locality,
                    state: formData.state,
                    stateCode: formData.stateCode,
                    pincode: formData.pincode,
                    gstin: formData.gstin
                })
            });

            if (res.ok) {
                alert("Tenant Onboarded & Activated Successfully!");
                if (onSuccess) onSuccess();
                else router.push('/admin/tenants');
            } else {
                const err = await res.json();
                alert("Error: " + (err.message || "Failed to onboard"));
            }
        } catch (error) {
            alert("Network Error");
        } finally {
            setLoading(false);
        }
    };

    const steps = [
        { number: 1, title: 'Business Info' },
        { number: 2, title: 'Select Plan' },
        { number: 3, title: 'Add-ons' },
        { number: 4, title: 'Quotation' },
        { number: 5, title: 'Activation' },
    ];

    return (
        <div className="max-w-5xl mx-auto">
            {/* Stepper Header */}
            <div className="flex justify-between items-center mb-8 px-4">
                {steps.map((step, idx) => (
                    <div key={step.number} className="flex items-center">
                        <div className={`flex items-center justify-center w-10 h-10 rounded-full border-2 transition-all ${currentStep >= step.number
                            ? 'bg-emerald-600 border-emerald-500 text-white shadow-[0_0_15px_rgba(16,185,129,0.4)]'
                            : 'bg-transparent border-gray-300 dark:bg-slate-900 dark:border-slate-700 text-gray-400 dark:text-slate-500'
                            }`}>
                            {step.number}
                        </div>
                        <div className={`ml-3 hidden sm:block ${currentStep >= step.number ? 'text-emerald-500' : 'text-gray-400 dark:text-slate-600'}`}>
                            <p className="text-sm font-semibold">{step.title}</p>
                        </div>
                        {idx < steps.length - 1 && (
                            <div className={`w-12 h-0.5 mx-4 hidden sm:block ${currentStep > step.number ? 'bg-emerald-600' : 'bg-gray-200 dark:bg-slate-800'}`} />
                        )}
                    </div>
                ))}
            </div>

            <GlassCard variant="cosmos" className="min-h-[500px] border-emerald-500/20">
                {/* Step 1: Business Info */}
                {currentStep === 1 && (
                    <div className="space-y-6 text-left">
                        <h2 className="text-2xl font-bold mb-4" style={{ color: 'var(--text-primary)' }}>Business Information</h2>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <label className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>Business Name *</label>
                                <input
                                    value={formData.name}
                                    onChange={(e) => handleChange('name', e.target.value)}
                                    className="w-full border rounded px-3 py-2.5 outline-none focus:ring-2 focus:ring-emerald-500 transition-all font-medium"
                                    style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>Phone *</label>
                                <input
                                    value={formData.phone}
                                    onChange={(e) => handleChange('phone', e.target.value)}
                                    className="w-full border rounded px-3 py-2.5 outline-none focus:ring-2 focus:ring-emerald-500 transition-all font-medium"
                                    style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>Login Email *</label>
                                <input
                                    type="email"
                                    value={formData.email}
                                    onChange={(e) => handleChange('email', e.target.value)}
                                    className="w-full border rounded px-3 py-2.5 outline-none focus:ring-2 focus:ring-emerald-500 transition-all font-medium"
                                    style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                />
                                {emailPatternInvalid && <p className="text-red-500 text-xs">Invalid email format</p>}
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>Login Password *</label>
                                <input
                                    type="password"
                                    value={formData.password}
                                    onChange={(e) => handleChange('password', e.target.value)}
                                    className="w-full border rounded px-3 py-2.5 outline-none focus:ring-2 focus:ring-emerald-500 transition-all font-medium"
                                    style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                    placeholder="Create password"
                                />
                            </div>
                        </div>

                        {/* GST Checkbox */}
                        <div className="p-4 rounded-lg border" style={{ background: 'var(--bg-gradient)', borderColor: 'var(--glass-border)' }}>
                            <label className="flex items-start gap-3 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={formData.hasGST}
                                    onChange={(e) => {
                                        const hasGST = e.target.checked;
                                        handleChange('hasGST', hasGST);
                                        if (!hasGST) {
                                            handleChange('gstin', '');
                                            // Auto-switch to Starter if disabling GST
                                            const starterPlan = plans.find(p => p.name.toLowerCase() === 'starter');
                                            if (starterPlan) handleChange('planId', starterPlan.id);
                                        }
                                    }}
                                    className="w-5 h-5 mt-0.5 text-emerald-600 rounded focus:ring-emerald-500 accent-emerald-500"
                                />
                                <div>
                                    <span className="font-bold" style={{ color: 'var(--text-primary)' }}>Does this business have GST registration?</span>
                                    <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
                                        {formData.hasGST ? "✓ All plans available" : "⚠️ Only Starter plan available for non-GST businesses"}
                                    </p>
                                </div>
                            </label>
                        </div>

                        <AddressForm
                            value={{
                                street: formData.street,
                                city: formData.city,
                                state: formData.state,
                                stateCode: formData.stateCode,
                                pincode: formData.pincode || '',
                                locality: formData.locality,
                                region: formData.region
                            }}
                            onChange={(field, value) => {
                                handleChange(field, value);
                            }}
                            showGSTIN={formData.hasGST}
                            gstin={formData.gstin}
                            onGSTChange={(val) => handleChange('gstin', val)}
                            gstError={gstError}
                        />
                        <div className="mt-2 space-y-1">
                            {!formData.locality && <p className="text-red-500 text-xs">Locality is required</p>}
                            {!formData.street && <p className="text-red-500 text-xs">Street is required</p>}
                        </div>

                        <div className="flex justify-end pt-4">
                            <Button
                                variant="cosmos"
                                onClick={handleNext}
                                disabled={!formData.name || !formData.phone || !formData.email || !formData.password ||
                                    emailPatternInvalid ||
                                    (formData.hasGST && (!formData.gstin || !!gstError)) || !formData.pincode || !formData.locality || !formData.city}
                            >
                                Next Step →
                            </Button>
                        </div>
                    </div>
                )}

                {/* Step 2: Select Plan */}
                {currentStep === 2 && (
                    <div className="space-y-6 text-left">
                        <h2 className="text-2xl font-bold mb-4" style={{ color: 'var(--text-primary)' }}>Choose Plan</h2>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            {plans.map((plan) => {
                                const price = plan.pricing?.find((p: any) => p.region === formData.region)?.price || 0;
                                const isStarter = plan.name.toLowerCase() === 'starter';
                                const isDisabled = !formData.hasGST && !isStarter;

                                return (
                                    <GlassCard
                                        key={plan.id}
                                        variant="cosmos"
                                        className={`cursor-pointer transition-all ${formData.planId === plan.id ? 'ring-2 ring-emerald-500 bg-emerald-900/20' : 'hover:border-emerald-500/50'} ${isDisabled ? 'opacity-50 grayscale cursor-not-allowed' : ''}`}
                                        onClick={() => {
                                            if (isDisabled) alert("GST Registration required for this plan.");
                                            else handleChange('planId', plan.id);
                                        }}
                                    >
                                        <div className="flex justify-between items-start mb-2">
                                            <h3 className="font-bold text-lg" style={{ color: 'var(--text-primary)' }}>{plan.name}</h3>
                                            {isDisabled && <span className="text-[10px] uppercase font-bold tracking-wider bg-gray-200 dark:bg-slate-700 text-gray-500 dark:text-slate-300 px-2 py-0.5 rounded">Locked</span>}
                                        </div>
                                        <div className="text-lg font-bold mb-4" style={{ color: 'var(--primary)' }}>₹{price}<span className="text-xs font-normal" style={{ color: 'var(--text-muted)' }}>/yr</span></div>

                                        {/* Limits */}
                                        <div className="text-xs mb-4 space-y-1 font-medium" style={{ color: 'var(--text-secondary)' }}>
                                            <div className="flex justify-between"><span>Users:</span> <span>{plan.config?.limits?.users || '-'}</span></div>
                                            <div className="flex justify-between"><span>Branches:</span> <span>{plan.config?.limits?.branches || '-'}</span></div>
                                            <div className="flex justify-between"><span>Invoices:</span> <span>{plan.config?.limits?.invoices || '-'}</span></div>
                                        </div>

                                        <ul className="text-xs space-y-1.5" style={{ color: 'var(--text-muted)' }}>
                                            {(() => {
                                                try {
                                                    const features = plan.config?.features || [];
                                                    return (Array.isArray(features) ? features : []).slice(0, 3).map((f: string, i: number) => (
                                                        <li key={i} className="flex gap-1.5"><span>•</span> <span className="capitalize">{f.replace(/_/g, ' ')}</span></li>
                                                    ));
                                                } catch (e) {
                                                    return <li className="italic opacity-50">Features unavailable</li>;
                                                }
                                            })()}
                                        </ul>
                                    </GlassCard>
                                );
                            })}
                        </div>

                        <div className="flex justify-between pt-4">
                            <Button variant="cosmos" onClick={handleBack} className="bg-gray-200 dark:bg-slate-700 !text-gray-700 dark:!text-white border-transparent">← Back</Button>
                            <Button variant="cosmos" onClick={handleNext} disabled={!formData.planId}>
                                {isSelectedPlanTrial ? 'Next: Review →' : 'Next Step →'}
                            </Button>
                        </div>
                    </div>
                )}

                {/* Step 3: Add-ons */}
                {currentStep === 3 && (
                    <div className="space-y-6 text-left">
                        <h2 className="text-2xl font-bold mb-4" style={{ color: 'var(--text-primary)' }}>Select Add-ons</h2>

                        {(() => {
                            const selectedPlan = plans.find(p => p.id === formData.planId);
                            const isEnterprise = selectedPlan?.name?.toLowerCase().includes('enterprise');

                            // Definition of Categories based on name matching
                            const getCategory = (addon: any) => {
                                const name = addon.name.toLowerCase();
                                if (name.includes('branch')) return 'Branch Expansion';
                                if (name.includes('user')) return 'Extra Users';
                                if (name.includes('invoice')) return 'Invoice Packs';
                                return 'Value Added Services';
                            };

                            // Filter Logic
                            const filteredAddOns = addOns.filter(addon => {
                                const name = addon.name.toLowerCase();

                                // Rule 1: No Invoice packs for Enterprise (unlimited)
                                if (isEnterprise && name.includes('invoice')) return false;

                                // Rule 2: No E-Way Bill for Non-GST
                                if (!formData.hasGST && name.includes('e-way')) return false;

                                return true;
                            });

                            // Grouping
                            const groupedAddOns: Record<string, any[]> = {};
                            filteredAddOns.forEach(addon => {
                                const cat = getCategory(addon);
                                if (!groupedAddOns[cat]) groupedAddOns[cat] = [];
                                groupedAddOns[cat].push(addon);
                            });

                            const categoryOrder = ['Branch Expansion', 'Extra Users', 'Invoice Packs', 'Value Added Services'];

                            return (
                                <div className="space-y-8">
                                    {categoryOrder.map(category => {
                                        const addonsInCategory = groupedAddOns[category];
                                        if (!addonsInCategory || addonsInCategory.length === 0) return null;

                                        return (
                                            <div key={category} className="animate-in fade-in slide-in-from-bottom-2 duration-500">
                                                <h3 className="text-sm font-bold uppercase tracking-wider mb-3 px-1 border-l-4 border-emerald-500 pl-2" style={{ color: 'var(--text-secondary)' }}>
                                                    {category}
                                                </h3>
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    {addonsInCategory.map(addon => {
                                                        const isSelected = formData.addOnIds.includes(addon.id);
                                                        return (
                                                            <div
                                                                key={addon.id}
                                                                onClick={() => {
                                                                    const newIds = isSelected
                                                                        ? formData.addOnIds.filter(id => id !== addon.id)
                                                                        : [...formData.addOnIds, addon.id];
                                                                    handleChange('addOnIds', newIds);
                                                                }}
                                                                className={`cursor-pointer p-4 rounded-lg border transition-all relative overflow-hidden group ${isSelected ? 'bg-emerald-500/10 border-emerald-500' : 'hover:border-emerald-500/50'}`}
                                                                style={{
                                                                    backgroundColor: isSelected ? 'var(--sidebar-link-active)' : 'var(--glass-bg)',
                                                                    borderColor: isSelected ? 'var(--primary)' : 'var(--glass-border)'
                                                                }}
                                                            >
                                                                <div className="flex justify-between items-start relative z-10">
                                                                    <div>
                                                                        <h4 className="font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                                                                            {addon.name}
                                                                            {isSelected && <span className="text-emerald-500 text-xs bg-emerald-500/10 px-2 py-0.5 rounded-full">Selected</span>}
                                                                        </h4>
                                                                        <p className="text-xs mt-1 max-w-[80%]" style={{ color: 'var(--text-muted)' }}>
                                                                            {addon.description || 'Enhance your plan capabilities'}
                                                                        </p>
                                                                    </div>
                                                                    <div className="text-right">
                                                                        <div className="font-bold text-lg" style={{ color: 'var(--primary)' }}>₹{addon.price}</div>
                                                                        <span className="text-[10px] uppercase font-medium" style={{ color: 'var(--text-muted)' }}>
                                                                            /{addon.type === 'ONE_TIME' ? 'once' : 'yr'}
                                                                        </span>
                                                                    </div>
                                                                </div>

                                                                {/* Hover Effect */}
                                                                <div className={`absolute inset-0 bg-emerald-500/5 transition-transform duration-500 origin-left ${isSelected ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'}`} />
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        );
                                    })}

                                    {filteredAddOns.length === 0 && (
                                        <div className="text-center py-10 opacity-50">
                                            <p>No add-ons available for the selected plan configuration.</p>
                                        </div>
                                    )}
                                </div>
                            );
                        })()}

                        <div className="flex justify-between pt-4 border-t" style={{ borderColor: 'var(--glass-border)' }}>
                            <Button variant="cosmos" onClick={handleBack} className="bg-gray-200 dark:bg-slate-700 !text-gray-700 dark:!text-white border-transparent">← Back</Button>
                            <Button variant="cosmos" onClick={handleNext}>Next: Review →</Button>
                        </div>
                    </div>
                )}

                {/* Step 4: Quotation Review */}
                {currentStep === 4 && quotation && (
                    <div className="space-y-6 text-left">
                        <h2 className="text-2xl font-bold mb-4" style={{ color: 'var(--text-primary)' }}>Review Quotation</h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-4">
                                <GlassCard variant="cosmos" className="!bg-transparent border-dashed">
                                    <h3 className="font-bold mb-3 uppercase text-xs tracking-widest" style={{ color: 'var(--text-muted)' }}>Customer Details</h3>
                                    <div className="space-y-2 text-sm">
                                        <p className="flex justify-between"><span style={{ color: 'var(--text-muted)' }}>Business:</span> <span className="font-bold" style={{ color: 'var(--text-primary)' }}>{formData.name}</span></p>
                                        <p className="flex justify-between"><span style={{ color: 'var(--text-muted)' }}>Email:</span> <span className="font-bold" style={{ color: 'var(--text-primary)' }}>{formData.email}</span></p>
                                        <p className="flex justify-between"><span style={{ color: 'var(--text-muted)' }}>Phone:</span> <span className="font-bold" style={{ color: 'var(--text-primary)' }}>{formData.phone}</span></p>
                                        <p className="flex justify-between"><span style={{ color: 'var(--text-muted)' }}>Region:</span> <span className="font-bold" style={{ color: 'var(--text-primary)' }}>{formData.region}</span></p>
                                    </div>
                                </GlassCard>
                            </div>
                            <div className="space-y-4">
                                <GlassCard variant="cosmos" style={{ backgroundColor: 'var(--sidebar-link-active)', borderColor: 'var(--primary)' }}>
                                    <h3 className="font-bold mb-3 uppercase text-xs tracking-widest" style={{ color: 'var(--primary)' }}>Cost Breakdown</h3>
                                    <div className="space-y-2 text-sm mb-4">
                                        <div className="flex justify-between" style={{ color: 'var(--text-secondary)' }}>
                                            <span>Base Plan ({quotation.plan.name})</span>
                                            <span className="font-medium">₹{quotation.basePrice}</span>
                                        </div>
                                        {quotation.addOnsTotal > 0 && (
                                            <div className="flex justify-between" style={{ color: 'var(--text-secondary)' }}>
                                                <span>Add-ons Total</span>
                                                <span className="font-medium">₹{quotation.addOnsTotal}</span>
                                            </div>
                                        )}
                                        <div className="border-t my-2 pt-2 flex justify-between font-bold text-lg" style={{ color: 'var(--text-primary)', borderColor: 'var(--glass-border)' }}>
                                            <span>Subtotal</span>
                                            <span>₹{quotation.subtotal}</span>
                                        </div>
                                        <div className="flex justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
                                            <span>GST ({quotation.gstRate}%)</span>
                                            <span>₹{quotation.gst}</span>
                                        </div>
                                        <div className="flex justify-between font-bold text-xl pt-1" style={{ color: 'var(--primary)' }}>
                                            <span>Grand Total</span>
                                            <span>₹{quotation.total}</span>
                                        </div>
                                    </div>
                                </GlassCard>
                            </div>
                        </div>
                        <div className="flex justify-between pt-4">
                            <Button variant="cosmos" onClick={handleBack} className="bg-gray-200 dark:bg-slate-700 !text-gray-700 dark:!text-white border-transparent">← Back</Button>
                            <Button variant="cosmos" onClick={handleNext}>Confirm & Proceed →</Button>
                        </div>
                    </div>
                )}

                {/* Step 5: Activation (Admin Mode) */}
                {currentStep === 5 && (
                    <div className="space-y-6 text-center py-10">
                        <div className="w-20 h-20 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-6 text-4xl shadow-inner">
                            🚀
                        </div>
                        <h2 className="text-3xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>Ready to Activate?</h2>
                        <p className="max-w-md mx-auto mb-8" style={{ color: 'var(--text-secondary)' }}>
                            You are about to activate the tenant <b style={{ color: 'var(--text-primary)' }}>{formData.name}</b> on the <b style={{ color: 'var(--primary)' }}>{plans.find(p => p.id === formData.planId)?.name}</b> plan.
                            <br /><br />
                            <span className="p-3 rounded-lg border block text-sm font-medium" style={{ backgroundColor: 'rgba(245, 158, 11, 0.1)', borderColor: 'rgba(245, 158, 11, 0.3)', color: '#d97706' }}>
                                ⚠️ Note: As an Admin, you are bypassing the online payment step. Ensure you have authorized this activation.
                            </span>
                        </p>

                        <div className="flex justify-center gap-4">
                            <Button variant="cosmos" onClick={handleBack} className="bg-gray-200 dark:bg-slate-700 !text-gray-700 dark:!text-white border-transparent">← Review</Button>
                            <Button
                                variant="cosmos"
                                onClick={handleActivate}
                                disabled={loading}
                                className="px-8 py-3 text-lg font-bold shadow-lg"
                            >
                                {loading ? 'Activating...' : 'Activate Now'}
                            </Button>
                        </div>
                    </div>
                )}
            </GlassCard>
        </div>
    );
}
