'use client';

import React, { useState } from 'react';
import { Building2, CheckCircle, AlertTriangle, MapPin, Loader2, ArrowRight, X } from 'lucide-react';
import { useShop } from '@/context/ShopContext';
import { getTokenFromStorage, parseAuthToken } from '@/lib/auth/token';
import { GlassCard } from '@/components/ui/GlassCard';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

export default function OnboardingWizardModal({ onClose }: { onClose?: () => void }) {
    const { fetchShopDetails } = useShop();
    const [step, setStep] = useState(1);
    const [hasGst, setHasGst] = useState<boolean | null>(null);
    const [gstin, setGstin] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const [formData, setFormData] = useState({
        name: '',
        businessType: '',
        street: '',
        city: '',
        state: '',
        stateCode: '',
        pincode: '',
        gstin: '',
    });

    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

    const handleGstValidation = async () => {
        if (!gstin || gstin.length !== 15) {
            setError('Please enter a valid 15-character GSTIN');
            return;
        }

        setIsLoading(true);
        setError('');

        try {
            const token = getTokenFromStorage();
            const res = await fetch(`${API_URL}/gst/validate/${gstin}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.message || 'Failed to validate GSTIN');
            }

            const payload = await res.json();

            if (payload.valid && payload.company_details) {
                const details = payload.company_details;
                const stateParts = details.state?.split(' - ') || [];
                const stateCode = stateParts[0] || details.state_info?.code || '';
                const stateName = stateParts[1] || details.state_info?.name || '';
                const addressStr = details.pradr?.addr || '';
                const cityStr = details.pradr?.city || '';
                const pincodeStr = details.pradr?.pinc || '';

                setFormData({
                    name: details.legal_name || details.trade_name || '',
                    businessType: details.company_status || '',
                    street: addressStr,
                    city: cityStr,
                    state: stateName,
                    stateCode: stateCode,
                    pincode: pincodeStr,
                    gstin: gstin.toUpperCase(),
                });
                setStep(3);
            } else {
                setError('Invalid GSTIN or data not found');
            }
        } catch (err: any) {
            setError(err.message || 'Something went wrong');
        } finally {
            setIsLoading(false);
        }
    };

    const handleManualSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        if (!formData.name || formData.name.trim() === '') {
            setError('Business Name is required');
            return;
        }
        setStep(3);
    };

    const handleFinalSubmit = async () => {
        setIsLoading(true);
        setError('');

        try {
            const token = getTokenFromStorage();
            const parsed = parseAuthToken(token || '');
            const tenantId = parsed?.tenantId;

            if (!tenantId) {
                throw new Error('Tenant ID not found');
            }

            const res = await fetch(`${API_URL}/tenants/${tenantId}/complete-onboarding`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(formData)
            });

            if (!res.ok) {
                throw new Error('Failed to complete onboarding');
            }

            // Refresh shop details to clear PENDING status, closing the modal naturally
            await fetchShopDetails();
        } catch (err: any) {
            setError(err.message || 'Something went wrong');
            setIsLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[999] flex items-center justify-center bg-surface/80 backdrop-blur-md portal-fresh p-4 font-sans">
            {/* Background Decor - Fresh Theme */}
            <div className="fixed inset-0 pointer-events-none opacity-100">
                <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary/10 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/3" />
                <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-[var(--accent)]/10 rounded-full blur-[120px] translate-y-1/3 -translate-x-1/4" />
            </div>

            <div className="relative w-full max-w-2xl z-10 animate-fade-in slide-in-from-bottom-4">
                <GlassCard variant="fresh" className="p-8 shadow-2xl border-border relative">
                    {/* Close Button */}
                    {onClose && (
                        <button
                            onClick={onClose}
                            className="absolute top-4 right-4 p-2 rounded-full hover:bg-surface text-muted hover:text-foreground transition-colors z-20"
                            title="Close — you can set this up later"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    )}

                    <div className="mb-8 text-center">
                        <div className="w-16 h-16 bg-primary/10 border border-primary/20 rounded-2xl mx-auto mb-6 flex items-center justify-center">
                            <Building2 className="w-8 h-8 text-primary" />
                        </div>
                        <h1 className="text-3xl font-bold text-foreground mb-2">Let's set up your workspace</h1>
                        <p className="text-muted font-medium">Tell us a bit about your business to get started.</p>
                    </div>

                    {error && (
                        <div className="mb-6 p-4 bg-rose-500/10 border border-rose-500/20 rounded-xl flex items-start gap-3">
                            <AlertTriangle className="w-5 h-5 text-rose-500 flex-shrink-0 mt-0.5" />
                            <p className="text-sm text-rose-600 font-medium">{error}</p>
                        </div>
                    )}

                    {step === 1 && (
                        <div className="space-y-6">
                            <h2 className="text-xl text-foreground font-semibold text-center">Do you have a registered GST Number?</h2>
                            <div className="grid grid-cols-2 gap-4">
                                <button
                                    onClick={() => { setHasGst(true); setStep(2); }}
                                    className="p-6 rounded-2xl border border-border bg-background hover:border-primary hover:shadow-lg transition-all flex flex-col items-center gap-3 group"
                                >
                                    <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                                        <CheckCircle className="w-6 h-6 text-primary" />
                                    </div>
                                    <span className="text-foreground font-bold">Yes, I have GST</span>
                                    <span className="text-xs text-muted text-center">Auto-fill details using your GSTIN</span>
                                </button>
                                <button
                                    onClick={() => { setHasGst(false); setStep(2); }}
                                    className="p-6 rounded-2xl border border-border bg-background hover:border-primary hover:shadow-lg transition-all flex flex-col items-center gap-3 group"
                                >
                                    <div className="w-12 h-12 rounded-full bg-[var(--text-secondary)]/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                                        <Building2 className="w-6 h-6 text-muted" />
                                    </div>
                                    <span className="text-foreground font-bold">No, I don't</span>
                                    <span className="text-xs text-muted text-center">Enter business details manually</span>
                                </button>
                            </div>
                        </div>
                    )}

                    {step === 2 && hasGst && (
                        <div className="space-y-6">
                            <Input
                                label="Enter your GSTIN"
                                type="text"
                                value={gstin}
                                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                                maxLength={15}
                                placeholder="e.g. 29ABCDE1234F1Z5"
                                className="uppercase bg-surface text-foreground border-border"
                            />
                            <div className="flex justify-between items-center pt-4">
                                <Button variant="outline" onClick={() => setStep(1)} className="text-muted">Back</Button>
                                <Button
                                    variant="fresh"
                                    onClick={handleGstValidation}
                                    disabled={isLoading || gstin.length !== 15}
                                    className="flex items-center gap-2"
                                >
                                    {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Fetch Details'}
                                </Button>
                            </div>
                        </div>
                    )}

                    {step === 2 && !hasGst && (
                        <form onSubmit={handleManualSubmit} className="space-y-4">
                            <Input
                                label="Business Name *"
                                type="text"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                required
                                placeholder="Your Business Name"
                                className="bg-surface text-foreground border-border"
                            />
                            <Input
                                label="Street Address"
                                type="text"
                                value={formData.street}
                                onChange={(e) => setFormData({ ...formData, street: e.target.value })}
                                placeholder="e.g. 123 Main St, Sector 4"
                                className="bg-surface text-foreground border-border"
                            />
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <Input
                                    label="City"
                                    type="text"
                                    value={formData.city}
                                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                                    placeholder="e.g. Bangalore"
                                    className="bg-surface text-foreground border-border"
                                />
                                <Input
                                    label="State"
                                    type="text"
                                    value={formData.state}
                                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                                    placeholder="e.g. Karnataka"
                                    className="bg-surface text-foreground border-border"
                                />
                                <Input
                                    label="Pincode"
                                    type="text"
                                    value={formData.pincode}
                                    onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
                                    placeholder="e.g. 560001"
                                    className="bg-surface text-foreground border-border"
                                />
                            </div>
                            <div className="flex justify-between items-center pt-4">
                                <Button type="button" variant="outline" onClick={() => setStep(1)} className="text-muted">Back</Button>
                                <Button type="submit" variant="fresh" className="flex items-center gap-2">
                                    Continue <ArrowRight className="w-4 h-4" />
                                </Button>
                            </div>
                        </form>
                    )}

                    {step === 3 && (
                        <div className="space-y-6">
                            <div className="bg-background border border-border rounded-2xl p-6">
                                <h3 className="text-xl text-foreground font-bold mb-4">{formData.name}</h3>
                                {formData.gstin && (
                                    <div className="flex items-center gap-2 mb-4 bg-primary/10 text-primary px-3 py-1.5 rounded-lg w-fit border border-primary/20">
                                        <CheckCircle className="w-4 h-4" />
                                        <span className="text-sm font-bold">GSTIN: {formData.gstin}</span>
                                    </div>
                                )}
                                <div className="flex items-start gap-3 text-muted">
                                    <MapPin className="w-5 h-5 flex-shrink-0 mt-0.5" />
                                    <div className="text-sm space-y-1 font-medium">
                                        {formData.street && <p>{formData.street}</p>}
                                        <p>{[formData.city, formData.state, formData.pincode].filter(Boolean).join(', ')}</p>
                                    </div>
                                </div>
                            </div>

                            <div className="flex justify-between items-center pt-4">
                                <Button onClick={() => setStep(2)} variant="outline" className="text-muted">Edit Details</Button>
                                <Button
                                    onClick={handleFinalSubmit}
                                    disabled={isLoading}
                                    variant="fresh"
                                    className="flex items-center gap-2 shadow-lg shadow-[var(--primary)]/20"
                                >
                                    {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Complete Setup'}
                                </Button>
                            </div>
                        </div>
                    )}
                </GlassCard>
            </div>
        </div>
    );
}
