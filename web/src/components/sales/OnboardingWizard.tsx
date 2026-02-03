'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import AddressForm from '@/components/forms/AddressForm';

interface OnboardingWizardProps {
    salesId: string;
}

export default function OnboardingWizard({ salesId }: OnboardingWizardProps) {
    const router = useRouter();
    const [currentStep, setCurrentStep] = useState(1);
    const [plans, setPlans] = useState<any[]>([]);
    const [addOns, setAddOns] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [quotation, setQuotation] = useState<any>(null);
    const [paymentRequest, setPaymentRequest] = useState<any>(null);
    const [qrCodeUrl, setQrCodeUrl] = useState<string>('');
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    // Form Data
    const [formData, setFormData] = useState({
        // Step 1: Business Info
        businessName: '',
        contactPerson: '',
        email: '',
        phone: '',
        // Address fields
        street: '',
        city: '',
        state: '',
        stateCode: '',
        pincode: '',
        gstin: '',
        businessType: 'RETAIL',

        // Step 2: Plan Selection
        planId: '',
        region: 'RURAL' as 'RURAL' | 'SEMI_URBAN' | 'URBAN',
        hasGST: false,
        gstInclusive: false, // New field for GST pricing mode

        // Step 3: Add-ons
        addOnIds: [] as string[],

        // Step 5: Account
        password: ''
    });

    // GST validation state
    const [gstError, setGstError] = useState<string>('');

    useEffect(() => {
        // Fetch Plans
        fetch(`${API_URL}/plans`)
            .then(res => res.json())
            .then(data => {
                // Inject Trial Plan
                const trialPlan = {
                    id: 'trial-plan-id',
                    name: 'Trial',
                    description: '7-Day Full Access Pass',
                    pricing: [{ region: 'RURAL', price: 0 }, { region: 'SEMI_URBAN', price: 0 }, { region: 'URBAN', price: 0 }],
                    config: {
                        features: ['7_day_access', 'all_features_enabled', 'no_credit_card'],
                        limits: { users: 10, branches: 5, invoices: 100 }
                    }
                };

                // Sort plans: Trial -> Starter -> Standard -> Premium -> Enterprise
                const order = ['Trial', 'Starter', 'Standard', 'Premium', 'Enterprise'];
                const sorted = [trialPlan, ...data].sort((a, b) => {
                    return order.indexOf(a.name) - order.indexOf(b.name);
                });

                setPlans(sorted);
                // Default to Trial
                setFormData(prev => ({ ...prev, planId: 'trial-plan-id' }));
            });

        // Fetch Add-ons
        fetch(`${API_URL}/add-ons`)
            .then(res => res.json())
            .then(setAddOns);
    }, []);

    const handleChange = (field: string, value: any) => {
        setFormData(prev => ({ ...prev, [field]: value }));

        // Clear GST error when user changes GSTIN or state
        if (field === 'gstin' || field === 'stateCode') {
            setGstError('');
        }
    };
    // GST Validation
    useEffect(() => {
        if (formData.gstin && formData.gstin.length === 15) {
            const stateCodeFromGst = formData.gstin.substring(0, 2);
            if (formData.stateCode && stateCodeFromGst !== formData.stateCode) {
                setGstError(`GSTIN State Code (${stateCodeFromGst}) does not match Address State Code (${formData.stateCode})`);
            } else {
                setGstError('');
            }
        }
    }, [formData.gstin, formData.stateCode]);

    const generateQuotation = async () => {
        if (formData.planId === 'trial-plan-id') {
            setQuotation({
                quotationNumber: 'TRIAL-ACTIVATION',
                quotationDate: new Date().toISOString(),
                validUntil: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
                pricing: { total: 0, subtotal: 0, gst: 0, plan: { name: 'Trial - 7 Days' }, region: formData.region },
                businessDetails: { ...formData }
            });
            return;
        }

        setLoading(true);
        try {
            const res = await fetch(`${API_URL}/sales/quotation/generate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    planId: formData.planId,
                    addOnIds: formData.addOnIds,
                    region: formData.region,
                    hasGST: formData.hasGST,
                    businessName: formData.businessName,
                    contactPerson: formData.contactPerson,
                    email: formData.email,
                    phone: formData.phone,
                    address: {
                        street: formData.street,
                        city: formData.city,
                        state: formData.state,
                        stateCode: formData.stateCode,
                        gstin: formData.gstin
                    }
                })
            });

            if (res.ok) {
                const data = await res.json();
                setQuotation(data);
            } else {
                setQuotation({ error: true, message: 'Failed to generate quotation' });
            }
        } catch (e) {
            setQuotation({ error: true, message: 'Network error' });
        } finally {
            setLoading(false);
        }
    };

    const createPaymentRequest = async () => {
        setLoading(true);
        try {
            setPaymentRequest({
                id: 'PAY-' + Date.now(),
                totalAmount: quotation?.pricing?.total || 0,
                status: 'PENDING',
                quotationNumber: quotation?.quotationNumber || 'REF-' + Date.now()
            });
            // QR Code will be generated by useEffect
        } catch (err) {
            console.error(err)
        } finally {
            setLoading(false);
        }
    };

    // Generate QR Code when entering Step 5
    useEffect(() => {
        if (currentStep === 5 && paymentRequest && canvasRef.current) {
            QRCode.toCanvas(canvasRef.current, `upi://pay?pa=demo@upi&pn=VMTech&am=${paymentRequest.totalAmount}&tn=Subscription`, { width: 200, margin: 2 }, function (error) {
                if (error) console.error(error)
            })
        }
    }, [currentStep, paymentRequest]);

    const handleNext = async () => {
        if (currentStep === 1) {
            if (!formData.businessName) return alert('Business Name is required');
            if (!formData.contactPerson) return alert('Contact Person is required');
            if (!formData.email) return alert('Email is required');
            if (!formData.phone) return alert('Phone is required');
            if (!formData.state) return alert('State is required');
            if (formData.hasGST && !formData.gstin) return alert('GSTIN is required');
            if (gstError) return alert('Please fix GSTIN validation errors');
        }

        if (currentStep === 2) {
            if (!formData.planId) return alert('Please select a plan');
        }

        if (currentStep === 3) {
            await generateQuotation();
        }

        if (currentStep === 4) {
            if (formData.planId === 'trial-plan-id') {
                setCurrentStep(6);
                return;
            }
            await createPaymentRequest();
        }

        setCurrentStep(prev => prev + 1);
    };

    const handleBack = () => {
        if (currentStep === 6 && formData.planId === 'trial-plan-id') {
            setCurrentStep(4);
            return;
        }
        setCurrentStep(prev => Math.max(1, prev - 1));
    };

    const handleSubmit = async () => {
        if (!formData.password || formData.password.length < 6) {
            return alert('Password must be at least 6 characters');
        }

        setLoading(true);
        try {
            const isTrial = formData.planId === 'trial-plan-id';
            const res = await fetch(`${API_URL}/sales/register-tenant`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    salesId,
                    name: formData.businessName,
                    contactPerson: formData.contactPerson,
                    businessType: formData.businessType,
                    phone: formData.phone,
                    planId: isTrial ? null : formData.planId,
                    isTrial: isTrial,
                    email: formData.email,
                    password: formData.password,
                    region: formData.region,
                    addOnIds: formData.addOnIds,
                    street: formData.street,
                    city: formData.city,
                    state: formData.state,
                    stateCode: formData.stateCode,
                    gstin: formData.gstin
                })
            });

            if (res.ok) {
                alert(isTrial ? 'Trial Activated Successfully!' : 'Tenant Onboarded Successfully!');
                router.push('/sales/dashboard');
            } else {
                const err = await res.json();
                alert('Error: ' + (err.message || 'Failed to onboard'));
            }
        } catch (error) {
            alert('Network error');
        } finally {
            setLoading(false);
        }
    };

    // Helper to check included add-ons
    const isAddOnIncluded = (planName: string, addonName: string) => {
        if (!planName) return false;
        const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
        const p = normalize(planName);
        const a = normalize(addonName);

        // Enterprise includes everything
        if (p.includes('enterprise')) return true;

        // Premium inclusions
        if (p.includes('premium')) {
            const included = ['cloudbackup', 'tallyexport', 'batchexpiry', 'whatsappbusinessapi'];
            return included.some(i => a.includes(i));
        }

        return false;
    };

    // Effect to auto-select included add-ons when plan changes or add-ons load
    useEffect(() => {
        if (plans.length > 0 && addOns.length > 0 && formData.planId) {
            const selectedPlan = plans.find(p => p.id === formData.planId);
            if (selectedPlan) {
                const includedAddOnIds = addOns
                    .filter(addon => isAddOnIncluded(selectedPlan.name, addon.name))
                    .map(addon => addon.id);

                // Merge included add-ons with existing selected add-ons, ensuring no duplicates
                const newAddOnIds = Array.from(new Set([...formData.addOnIds, ...includedAddOnIds]));

                // Only update if there's a change to prevent infinite loops
                if (newAddOnIds.length !== formData.addOnIds.length || !newAddOnIds.every(id => formData.addOnIds.includes(id))) {
                    setFormData(prev => ({ ...prev, addOnIds: newAddOnIds }));
                }
            }
        }
    }, [formData.planId, plans, addOns]);


    return (
        <div className="max-w-4xl mx-auto p-4 md:p-8">
            <GlassCard variant="cosmos">
                {/* Step 1: Business Information */}
                {currentStep === 1 && (
                    <div className="space-y-6">
                        <h2 className="text-2xl font-bold text-[var(--text-primary)] mb-4">Business Information</h2>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Input
                                label="Business Name *"
                                value={formData.businessName}
                                onChange={(e) => handleChange('businessName', e.target.value)}
                                placeholder="e.g., Krishna Stores"
                            />

                            <Input
                                label="Contact Person *"
                                value={formData.contactPerson}
                                onChange={(e) => handleChange('contactPerson', e.target.value)}
                                placeholder="Owner name"
                            />

                            <Input
                                label="Email *"
                                type="email"
                                value={formData.email}
                                onChange={(e) => handleChange('email', e.target.value)}
                                placeholder="email@example.com"
                            />

                            <Input
                                label="Phone *"
                                value={formData.phone}
                                onChange={(e) => handleChange('phone', e.target.value)}
                                placeholder="+91 98765 43210"
                            />

                            <Input
                                label="Login Password *"
                                type="password"
                                value={formData.password}
                                onChange={(e) => handleChange('password', e.target.value)}
                                placeholder="Create a strong password"
                            />

                            {/* GST ... */}


                            {/* GST Availability Question - FIRST */}
                            <div className="col-span-full bg-gradient-to-r from-emerald-900/20 to-teal-900/20 p-4 rounded-lg border border-emerald-500/30">
                                <label className="flex items-start gap-3 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={formData.hasGST}
                                        onChange={(e) => {
                                            const hasGST = e.target.checked;
                                            handleChange('hasGST', hasGST);
                                            // Clear GSTIN if unchecked
                                            if (!hasGST) {
                                                handleChange('gstin', '');
                                                // Auto-switch to Starter if disabling GST
                                                const starterPlan = plans.find(p => p.name.toLowerCase() === 'starter');
                                                if (starterPlan) handleChange('planId', starterPlan.id);
                                            }
                                        }}
                                        className="w-5 h-5 mt-0.5 text-emerald-600 rounded focus:ring-emerald-500"
                                    />
                                    <div className="flex-1">
                                        <span className="text-white font-medium text-base">Does your business have GST registration?</span>
                                        <p className="text-sm text-slate-300 mt-1">
                                            {formData.hasGST
                                                ? "✓ Great! You'll have access to all plans and features"
                                                : "⚠️ Only Starter plan will be available for non-GST businesses"}
                                        </p>
                                    </div>
                                </label>
                            </div>

                            {/* Address form now handles State, City, Street, Pincode, and GSTIN */}
                            <div className="col-span-full">
                                <AddressForm
                                    value={{
                                        street: formData.street,
                                        city: formData.city,
                                        state: formData.state,
                                        stateCode: formData.stateCode,
                                        pincode: formData.pincode || '',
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
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm text-slate-300">Industry Type</label>
                                <select
                                    value={formData.businessType}
                                    onChange={(e) => handleChange('businessType', e.target.value)}
                                    className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2.5 text-white focus:ring-2 focus:ring-emerald-500 outline-none"
                                >
                                    <option value="RETAIL">Retail</option>
                                    <option value="RESTAURANT">Restaurant</option>
                                    <option value="PHARMACY">Pharmacy</option>
                                    <option value="GROCERY">Grocery</option>
                                    <option value="SERVICE">Service</option>
                                </select>
                            </div>
                        </div>

                        <div className="flex justify-end pt-4">
                            <Button
                                variant="cosmos"
                                onClick={handleNext}
                                disabled={
                                    !formData.businessName ||
                                    !formData.email ||
                                    !formData.phone ||
                                    !formData.password ||
                                    // Pincode and valid address required
                                    (!formData.pincode || !formData.city || !formData.state || !formData.street) ||
                                    (formData.hasGST && (!formData.gstin || !!gstError))
                                }
                            >
                                Next: Select Plan →
                            </Button>
                        </div>
                    </div>
                )
                }

                {/* Step 2: Plan Selection */}
                {
                    currentStep === 2 && (
                        <div className="space-y-6">
                            <h2 className="text-2xl font-bold text-white mb-4">Choose Your Plan</h2>

                            {/* Plan Cards */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {plans.map(plan => {
                                    const pricing = plan.pricing?.find((p: any) => p.region === formData.region);
                                    const price = pricing ? Number(pricing.price) : 0;
                                    const isStarter = plan.name.toLowerCase() === 'starter';
                                    const isTrial = plan.id === 'trial-plan-id';

                                    // Trial is always enabled. Other non-starter plans require GST.
                                    const isDisabled = !isTrial && !isStarter && !formData.hasGST;

                                    return (
                                        <div
                                            key={plan.id}
                                            onClick={() => {
                                                if (isDisabled) {
                                                    alert('⚠️ GST registration is required to select this plan.');
                                                    return;
                                                }
                                                handleChange('planId', plan.id);
                                            }}
                                            className={`p-6 rounded-lg border-2 transition-all relative overflow-hidden flex flex-col h-full ${isDisabled
                                                ? 'opacity-60 cursor-not-allowed border-[var(--border-primary)] bg-[var(--bg-secondary)]'
                                                : formData.planId === plan.id
                                                    ? 'border-[var(--primary)] bg-[var(--primary)]/10 cursor-pointer shadow-lg'
                                                    : 'border-[var(--border-primary)] bg-[var(--card-bg)] hover:border-[var(--primary)]/50 cursor-pointer'
                                                }`}
                                        >
                                            <div className="relative z-10 flex flex-col h-full">
                                                <div className="flex justify-between items-start mb-2">
                                                    <h3 className="text-xl font-bold text-[var(--text-primary)]">{plan.name}</h3>
                                                    {isDisabled && <span className="text-[10px] uppercase font-bold tracking-wider bg-[var(--bg-secondary)] text-[var(--text-muted)] px-2 py-1 rounded">Locked</span>}
                                                    {isTrial && <span className="text-[10px] uppercase font-bold tracking-wider bg-emerald-500 text-white px-2 py-1 rounded">Free</span>}
                                                </div>

                                                <div className="text-3xl font-bold text-[var(--primary)] mb-4">
                                                    {price === 0 ? 'Free' : `₹${price}`}
                                                    {price > 0 && <span className="text-sm text-[var(--text-secondary)] font-normal">/mo</span>}
                                                </div>

                                                {/* Limits Grid */}
                                                <div className="grid grid-cols-3 gap-2 mb-4 text-xs font-semibold text-[var(--text-secondary)] bg-[var(--bg-secondary)] p-2 rounded">
                                                    <div className="text-center">
                                                        <div className="text-[var(--text-primary)] mb-0.5">{plan.config?.limits?.users || '-'}</div>
                                                        <div>Users</div>
                                                    </div>
                                                    <div className="text-center border-l border-[var(--border-primary)]">
                                                        <div className="text-[var(--text-primary)] mb-0.5">{plan.config?.limits?.branches || '-'}</div>
                                                        <div>Branch</div>
                                                    </div>
                                                    <div className="text-center border-l border-[var(--border-primary)]">
                                                        <div className="text-[var(--text-primary)] mb-0.5">{plan.config?.limits?.invoices || '-'}</div>
                                                        <div>Inv/Mo</div>
                                                    </div>
                                                </div>

                                                <ul className="space-y-2 text-xs text-[var(--text-secondary)] mb-4 flex-1">
                                                    {(() => {
                                                        const features = plan.config?.features || [];
                                                        return (Array.isArray(features) ? features : []).slice(0, 5).map((f: string, i: number) => (
                                                            <li key={i} className="flex gap-2">
                                                                <span className="text-emerald-500">✓</span>
                                                                <span className="capitalize">{f.replace(/_/g, ' ')}</span>
                                                            </li>
                                                        ));
                                                    })()}
                                                </ul>

                                                {isDisabled && (
                                                    <div className="mt-3 p-2 bg-red-900/10 border border-red-500/20 rounded text-xs text-red-500">
                                                        🔒 GST Required
                                                    </div>
                                                )}

                                                {!isDisabled && formData.planId === plan.id && (
                                                    <div className="absolute top-4 right-4 text-[var(--primary)]">
                                                        <div className="h-6 w-6 rounded-full bg-[var(--primary)] flex items-center justify-center text-white font-bold text-xs">✓</div>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="flex justify-between pt-4">
                                <Button variant="cosmos" onClick={handleBack} className="bg-slate-700">
                                    ← Back
                                </Button>
                                <Button variant="cosmos" onClick={handleNext}>
                                    Next: Add-ons →
                                </Button>
                            </div>
                        </div>
                    )
                }

                {/* Step 3: Add-ons Selection */}
                {currentStep === 3 && (
                    <div className="space-y-6">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-2xl font-bold text-[var(--text-primary)]">Select Add-ons</h2>
                            <div className="text-sm bg-blue-900/20 text-blue-400 px-3 py-1 rounded-full border border-blue-500/30">
                                Plan: {plans.find(p => p.id === formData.planId)?.name}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {addOns.map(addon => {
                                const selectedPlan = plans.find(p => p.id === formData.planId);
                                const isIncluded = selectedPlan ? isAddOnIncluded(selectedPlan.name, addon.name) : false;
                                const isSelected = formData.addOnIds.includes(addon.id) || isIncluded;

                                return (
                                    <div
                                        key={addon.id}
                                        onClick={() => {
                                            if (isIncluded) return;
                                            const current = formData.addOnIds.filter(id => id !== addon.id);

                                            if (!formData.addOnIds.includes(addon.id)) {
                                                handleChange('addOnIds', [...formData.addOnIds, addon.id]);
                                            } else {
                                                handleChange('addOnIds', current);
                                            }
                                        }}
                                        className={`cursor-pointer p-4 rounded-lg border-2 transition-all h-full relative ${isSelected
                                            ? 'border-[var(--primary)] bg-[var(--primary)]/10'
                                            : 'border-[var(--border-primary)] bg-[var(--card-bg)] hover:border-[var(--primary)]/50'
                                            } ${isIncluded ? 'opacity-90 cursor-default' : ''}`}
                                    >
                                        {isIncluded && (
                                            <div className="absolute top-2 right-2 flex gap-2">
                                                <span className="bg-emerald-500 text-white text-[10px] uppercase font-bold px-2 py-0.5 rounded">Included</span>
                                            </div>
                                        )}
                                        <div className="flex justify-between items-start h-full">
                                            <div>
                                                <h4 className="font-semibold text-[var(--text-primary)] pr-16">{addon.name}</h4>
                                                <p className="text-xs text-[var(--text-secondary)] mt-1">{addon.description}</p>
                                            </div>
                                            <div className="text-right shrink-0 ml-2 mt-6">
                                                {isIncluded ? (
                                                    <div className="text-lg font-bold text-emerald-500">Free</div>
                                                ) : (
                                                    <>
                                                        <div className="text-lg font-bold text-[var(--primary)]">₹{addon.price}</div>
                                                        <div className="text-xs text-[var(--text-muted)]">/year</div>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="flex justify-between pt-4">
                            <Button variant="secondary" onClick={handleBack}>
                                ← Back
                            </Button>
                            <Button onClick={handleNext}>
                                Next: Review Quotation →
                            </Button>
                        </div>
                    </div>
                )}

                {/* Step 4: Quotation Preview */}
                {
                    currentStep === 4 && (
                        <div className="space-y-6">
                            {!quotation ? (
                                <div className="text-center py-12">
                                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500 mx-auto mb-4"></div>
                                    <p className="text-slate-400">Generating quotation...</p>
                                </div>
                            ) : quotation.error ? (
                                <div className="text-center py-12">
                                    <p className="text-red-400 mb-4">Failed to generate quotation</p>
                                    <p className="text-slate-400 text-sm mb-4">{quotation.message || 'Please check your inputs and try again'}</p>
                                    <Button variant="secondary" onClick={handleBack}>
                                        ← Go Back
                                    </Button>
                                </div>
                            ) : (
                                <>
                                    <div className="flex justify-between items-start mb-6">
                                        <div>
                                            <h2 className="text-2xl font-bold text-[var(--text-primary)]">Quotation Preview</h2>
                                            <p className="text-[var(--text-secondary)] text-sm">Quotation #{quotation.quotationNumber}</p>
                                        </div>
                                        <div className="text-right text-sm text-[var(--text-secondary)]">
                                            <div>Date: {new Date(quotation.quotationDate).toLocaleDateString()}</div>
                                            <div>Valid until: {new Date(quotation.validUntil).toLocaleDateString()}</div>
                                        </div>
                                    </div>

                                    {/* Business Details */}
                                    <div className="bg-[var(--card-bg)] border border-[var(--border-primary)] p-4 rounded-lg">
                                        <h3 className="font-semibold text-[var(--text-primary)] mb-2">Business Details</h3>
                                        <div className="grid grid-cols-2 gap-2 text-sm">
                                            <div><span className="text-[var(--text-secondary)]">Name:</span> <span className="text-[var(--text-primary)]">{quotation.businessDetails?.name}</span></div>
                                            <div><span className="text-[var(--text-secondary)]">Contact:</span> <span className="text-[var(--text-primary)]">{quotation.businessDetails?.contactPerson}</span></div>
                                            <div><span className="text-[var(--text-secondary)]">Email:</span> <span className="text-[var(--text-primary)]">{quotation.businessDetails?.email}</span></div>
                                            <div><span className="text-[var(--text-secondary)]">Phone:</span> <span className="text-[var(--text-primary)]">{quotation.businessDetails?.phone}</span></div>
                                            {quotation.businessDetails?.gstin && (
                                                <div className="col-span-2"><span className="text-[var(--text-secondary)]">GSTIN:</span> <span className="text-[var(--text-primary)]">{quotation.businessDetails.gstin}</span></div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Pricing Breakdown */}
                                    <div className="bg-[var(--card-bg)] border border-[var(--border-primary)] p-4 rounded-lg">
                                        <h3 className="font-semibold text-[var(--text-primary)] mb-4">Pricing Breakdown</h3>

                                        <div className="space-y-2">
                                            <div className="flex justify-between text-[var(--text-primary)]">
                                                <span>{quotation.pricing?.plan?.name} Plan ({quotation.pricing?.region})</span>
                                                <span>₹{quotation.pricing?.basePrice?.toFixed(2)}</span>
                                            </div>

                                            {quotation.pricing?.addOns?.map((addon: any) => (
                                                <div key={addon.id} className="flex justify-between text-[var(--text-secondary)] text-sm">
                                                    <span>+ {addon.name}</span>
                                                    <span>₹{addon.price.toFixed(2)}</span>
                                                </div>
                                            ))}

                                            <div className="border-t border-[var(--border-primary)] pt-2 mt-2">
                                                <div className="flex justify-between text-[var(--text-primary)] font-semibold">
                                                    <span>Subtotal</span>
                                                    <span>₹{quotation.pricing?.subtotal?.toFixed(2)}</span>
                                                </div>
                                            </div>

                                            {quotation.pricing?.hasGST && (
                                                <div className="flex justify-between text-[var(--text-secondary)]">
                                                    <span>GST @ 18%</span>
                                                    <span>₹{quotation.pricing?.gst?.toFixed(2)}</span>
                                                </div>
                                            )}

                                            <div className="border-t-2 border-[var(--primary)] pt-3 mt-3">
                                                <div className="flex justify-between text-2xl font-bold text-[var(--primary)]">
                                                    <span>Total</span>
                                                    <span>₹{quotation.pricing?.total?.toFixed(2)}</span>
                                                </div>
                                                <div className="text-right text-xs text-[var(--text-muted)] mt-1">per year</div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex justify-between pt-4">
                                        <Button variant="secondary" onClick={handleBack}>
                                            ← Back
                                        </Button>
                                        <Button onClick={handleNext}>
                                            Proceed to Activation →
                                        </Button>
                                    </div>
                                </>
                            )}
                        </div>
                    )
                }

                {/* Step 5: Payment */}
                {
                    currentStep === 5 && (
                        <div className="space-y-6">
                            {!paymentRequest ? (
                                <div className="text-center py-12">
                                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500 mx-auto mb-4"></div>
                                    <p className="text-slate-400">Creating payment request...</p>
                                </div>
                            ) : (
                                <>
                                    <div className="text-center mb-6">
                                        <h2 className="text-3xl font-bold text-[var(--text-primary)] mb-2">Payment Required</h2>
                                        <p className="text-[var(--text-secondary)]">Complete payment to proceed with activation</p>
                                    </div>

                                    {/* Payment Amount */}
                                    <div className="bg-[var(--primary)]/10 p-6 rounded-lg border border-[var(--primary)]/30 text-center">
                                        <p className="text-[var(--text-secondary)] text-sm mb-2">Total Amount</p>
                                        <p className="text-5xl font-bold text-[var(--primary)]">₹{Number(paymentRequest.totalAmount).toFixed(2)}</p>
                                        <p className="text-[var(--text-muted)] text-sm mt-2">Quotation #{paymentRequest.quotationNumber}</p>
                                    </div>

                                    {/* QR Code */}
                                    <div className="bg-[var(--card-bg)] p-8 rounded-lg text-center border border-[var(--border-primary)]">
                                        <h3 className="font-semibold text-[var(--text-primary)] mb-4">Scan to Pay via UPI</h3>
                                        <div className="inline-block bg-white p-4 rounded-lg">
                                            <canvas ref={canvasRef} className="mx-auto"></canvas>
                                        </div>
                                        <p className="text-[var(--text-secondary)] text-sm mt-4">Scan this QR code with any UPI app</p>
                                    </div>

                                    {/* Payment Instructions */}
                                    <div className="bg-[var(--card-bg)] border border-[var(--border-primary)] p-6 rounded-lg">
                                        <h3 className="font-semibold text-[var(--text-primary)] mb-3">Payment Instructions</h3>
                                        <ol className="list-decimal list-inside space-y-2 text-[var(--text-secondary)] text-sm">
                                            <li>Open any UPI app (Google Pay, PhonePe, Paytm, etc.)</li>
                                            <li>Scan the QR code above</li>
                                            <li>Verify the amount: ₹{Number(paymentRequest.totalAmount).toFixed(2)}</li>
                                            <li>Complete the payment</li>
                                            <li>Click "Mark as Paid" below after successful payment</li>
                                        </ol>
                                    </div>

                                    {/* Payment Status */}
                                    <div className="bg-[var(--card-bg)] border border-[var(--border-primary)] p-4 rounded-lg flex items-center justify-between">
                                        <div>
                                            <p className="text-sm text-[var(--text-secondary)]">Payment Status</p>
                                            <p className="text-lg font-semibold text-yellow-400">⏳ Pending Payment</p>
                                        </div>
                                        {paymentRequest.status === 'PENDING' && (
                                            <Button
                                                onClick={async () => {
                                                    try {
                                                        const res = await fetch(`${API_URL}/sales/payment/${paymentRequest.id}/mark-paid`, {
                                                            method: 'POST',
                                                            headers: { 'Content-Type': 'application/json' },
                                                            body: JSON.stringify({})
                                                        });
                                                        if (res.ok) {
                                                            const updated = await res.json();
                                                            setPaymentRequest(updated);
                                                            alert('Payment marked as paid! Proceeding to activation...');
                                                            setCurrentStep(6);
                                                        }
                                                    } catch (error) {
                                                        console.error('Failed to mark payment:', error);
                                                        alert('Failed to update payment status');
                                                    }
                                                }}
                                                className="bg-emerald-600 hover:bg-emerald-700"
                                            >
                                                ✓ Mark as Paid
                                            </Button>
                                        )}
                                    </div>

                                    <div className="flex justify-between pt-4">
                                        <Button variant="secondary" onClick={handleBack}>
                                            ← Back
                                        </Button>
                                    </div>
                                </>
                            )}
                        </div>
                    )
                }

                {/* Step 6: Confirmation */}
                {
                    currentStep === 6 && (
                        <div className="space-y-6">
                            <h2 className="text-2xl font-bold text-[var(--text-primary)] mb-4">Final Step: Account Setup</h2>
                            <p className="text-[var(--text-secondary)]">Set a password for the tenant's admin account</p>

                            <div className="space-y-4">
                                <Input
                                    label="Login Email"
                                    type="email"
                                    value={formData.email}
                                    disabled
                                />

                                <Input
                                    label="Set Password *"
                                    type="password"
                                    value={formData.password}
                                    onChange={(e) => handleChange('password', e.target.value)}
                                    placeholder="Minimum 6 characters"
                                />
                            </div>

                            <div className="bg-emerald-900/20 border border-emerald-500/30 rounded-lg p-4">
                                <h4 className="font-semibold text-emerald-400 mb-2">✓ Ready to Activate</h4>
                                <ul className="text-sm text-slate-300 space-y-1">
                                    <li>• Business: {formData.businessName}</li>
                                    <li>• Plan: {plans.find(p => p.id === formData.planId)?.name}</li>
                                    <li>• Add-ons: {formData.addOnIds.length} selected</li>
                                    <li>• Total: ₹{quotation?.pricing.total.toFixed(2)}/year</li>
                                </ul>
                            </div>

                            <div className="flex justify-between pt-4">
                                <Button variant="cosmos" onClick={handleBack} className="bg-slate-700">
                                    ← Back
                                </Button>
                                <Button
                                    variant="cosmos"
                                    onClick={handleSubmit}
                                    disabled={loading || !formData.password}
                                    className="bg-gradient-to-r from-emerald-600 to-teal-600"
                                >
                                    {loading ? 'Activating...' : 'Activate Tenant 🚀'}
                                </Button>
                            </div>
                        </div>
                    )
                }
            </GlassCard >
        </div >
    );
}
