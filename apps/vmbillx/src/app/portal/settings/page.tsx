'use client';

import { Button } from '@/components/ui/Button';
import { useShop } from '@/context/ShopContext';
import { useState, useEffect, useMemo, Suspense, useRef, useCallback, type ChangeEvent } from 'react';
import { useSystemState } from '@/context/SystemStateContext';
import { ErrorState } from '@/components/system-states/ErrorState';
import { TenantAccountsManager } from '@/components/portal/settings/TenantAccountsManager';
import { TenantMessagingConfigManager } from '@/components/portal/settings/TenantMessagingConfigManager';
import type { CustomCharge } from '@/context/ShopContext';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
    normalizeGstRates,
    resolveDefaultGstRate,
    normalizeGstRate
} from '@/utils/gstRates';
import { isValidUpiId } from '@/utils/paymentProfile';
import { getAuthClaimsFromStorage, getAuthTenantIdFromStorage, getTokenFromStorage } from '@/lib/auth/token';
import { Store, Receipt, Printer, CreditCard, Building2, Users, Bell, Zap, Search, Loader2, CheckCircle2, AlertCircle, Plus, ChevronRight, Shield } from 'lucide-react';
import Select from 'react-select';

interface UQCItem {
    code: string;
    description: string;
    type?: string;
}

const INPUT_CLASS = 'w-full h-8 rounded-md border border-gray-200 bg-white px-3 text-[12px] text-gray-900 placeholder-gray-400 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600/10 disabled:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed transition-all';
const TEXTAREA_CLASS = 'w-full rounded-md border border-gray-200 bg-white px-3 py-2 text-[12px] text-gray-900 placeholder-gray-400 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600/10 transition-all';
const SELECT_CLASS = 'w-full h-8 rounded-md border border-gray-200 bg-white px-2.5 text-[12px] text-gray-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600/10 disabled:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed transition-all';
const LABEL_CLASS = 'block mb-1 text-[11px] font-medium text-gray-700';
const HELPER_CLASS = 'block mt-1 text-[11px] text-gray-400';
const SECTION_CARD_CLASS = 'bg-white rounded-lg border border-gray-200 shadow-sm';
const SECTION_HEADER_CLASS = 'px-5 py-4 border-b border-gray-100 bg-gray-50/50 rounded-t-lg';
const SECTION_TITLE_CLASS = 'text-[14px] font-semibold text-gray-900';
const SECTION_DESC_CLASS = 'text-[12px] text-gray-500 mt-0.5';
const SECTION_BODY_CLASS = 'p-5 space-y-5';

const SETTINGS_CATEGORIES = [
    {
        name: 'Store & Compliance',
        items: [
            { id: 'business', title: 'Business Profile', icon: Store, desc: 'Contact, branding & address' },
            { id: 'gst', title: 'GST & Fiscal Protocols', icon: Building2, desc: 'GSTIN, modes & tax defaults' },
            { id: 'payments', title: 'Payments & Settlement', icon: CreditCard, desc: 'UPI & bank accounts' },
        ]
    },
    {
        name: 'Billing & Operations',
        items: [
            { id: 'invoice', title: 'Billing Preferences', icon: Receipt, desc: 'Interface mode & charges' },
            { id: 'printing', title: 'Printing & Format', icon: Printer, desc: 'Thermal 3", A4 & legal' },
            { id: 'inventory', title: 'Inventory Intelligence', icon: Search, desc: 'Thresholds & costing' },
        ]
    },
    {
        name: 'Organization & Cloud',
        items: [
            { id: 'users', title: 'Users & Permissions', icon: Users, desc: 'Team members & branches' },
            { id: 'notifications', title: 'Transmission & Alerts', icon: Bell, desc: 'Email & WhatsApp delivery' },
            { id: 'subscription', title: 'Plan & Cloud Quota', icon: Zap, desc: 'Capacity & validity' },
        ]
    }
] as const;

type SettingsTabId = 'business' | 'gst' | 'invoice' | 'printing' | 'payments' | 'inventory' | 'users' | 'notifications' | 'subscription';
const SHOP_LEVEL_TAB_IDS: SettingsTabId[] = ['business', 'gst', 'invoice', 'printing', 'payments', 'inventory'];
const ACTIVE_UNITS_SELECT_INSTANCE_ID = 'active-units-select';
const BUSINESS_PROFILE_IMAGE_MAX_SIZE_BYTES = 2 * 1024 * 1024;

function isEmailConflictError(message: string): boolean {
    const normalized = message.toLowerCase();
    return normalized.includes('email') && (normalized.includes('already in use') || normalized.includes('already mapped') || normalized.includes('already registered'));
}

export default function SettingsPage() {
    return (
        <Suspense fallback={<div className="p-8 text-center text-[13px] text-gray-500 flex items-center justify-center gap-2"><Loader2 className="animate-spin w-4 h-4" /> Loading settings workspace...</div>}>
            <SettingsContent />
        </Suspense>
    );
}

function SettingsContent() {
    const { shopDetails, updateShopDetails, fetchShopDetails } = useShop();
    const { state, resetState } = useSystemState();
    const pathname = usePathname();
    const router = useRouter();
    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
    const searchParams = useSearchParams();
    
    const [formData, setFormData] = useState(shopDetails);
    const [saved, setSaved] = useState(false);
    const [saveError, setSaveError] = useState('');
    const [activeTab, setActiveTab] = useState<SettingsTabId>('business');
    const [tenantDetails, setTenantDetails] = useState<any>(null);
    const [uqcList, setUqcList] = useState<UQCItem[]>([]);
    const [limits, setLimits] = useState<{ userLimit: number; branchLimit: number; invoiceLimit: number } | null>(null);
    const [businessImageError, setBusinessImageError] = useState('');
    const businessImageInputRef = useRef<HTMLInputElement | null>(null);
    const [authRole, setAuthRole] = useState<string>('');
    const [isMounted, setIsMounted] = useState(false);
    const [gstinFetching, setGstinFetching] = useState(false);
    const [gstinFetchError, setGstinFetchError] = useState('');
    const [gstinInput, setGstinInput] = useState('');

    useEffect(() => {
        const claims = getAuthClaimsFromStorage();
        setAuthRole(String(claims?.role || '').trim());
        const phoneFromToken = String(claims?.phone || '').trim();
        const emailFromToken = String(claims?.username || '').trim();
        setFormData(prev => ({
            ...shopDetails,
            email: shopDetails.email || emailFromToken || prev.email,
            phone: shopDetails.phone || phoneFromToken || prev.phone,
        }));
        setGstinInput(shopDetails.gstin || '');
        setBusinessImageError('');
    }, [shopDetails]);

    useEffect(() => {
        if (!tenantDetails) return;
        setFormData(prev => ({
            ...prev,
            phone: prev.phone || String(tenantDetails.phone || '').trim(),
            email: prev.email || String(tenantDetails.email || '').trim(),
        }));
    }, [tenantDetails]);

    const canManageShop = authRole !== 'TENANT_USER';

    const handleFetchFromGstin = async () => {
        const gstin = gstinInput.trim().toUpperCase();
        if (gstin.length !== 15) {
            setGstinFetchError('Enter a valid 15-character GSTIN');
            return;
        }
        setGstinFetching(true);
        setGstinFetchError('');
        try {
            const token = getTokenFromStorage();
            const res = await fetch(`${API_URL}/gst/validate/${gstin}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (!res.ok) throw new Error('Failed to validate GSTIN');
            const payload = await res.json();
            if (payload.valid && payload.company_details) {
                const d = payload.company_details;
                const stateParts = (d.state || '').split(' - ');
                const stateCode = stateParts[0] || d.state_info?.code || '';
                const stateName = stateParts[1] || d.state_info?.name || '';
                setFormData(prev => ({
                    ...prev,
                    name: d.legal_name || d.trade_name || prev.name,
                    gstin: gstin,
                    address: d.pradr?.addr || prev.address,
                    city: d.pradr?.city || prev.city,
                    state: stateName || prev.state,
                    stateCode: stateCode || prev.stateCode,
                    pincode: d.pradr?.pinc || prev.pincode,
                }));
            } else {
                setGstinFetchError('GSTIN not found or invalid.');
            }
        } catch {
            setGstinFetchError('Validation failed. Try again.');
        } finally {
            setGstinFetching(false);
        }
    };

    const loadTenantDetails = useCallback(async () => {
        const token = getTokenFromStorage();
        const tenantId = getAuthTenantIdFromStorage();
        if (!token || !tenantId) return;
        try {
            const res = await fetch(`${API_URL}/tenants/${tenantId}`, { headers: { Authorization: `Bearer ${token}` } });
            if (res.ok) setTenantDetails(await res.json());
        } catch (err) {
            console.error('Failed to reload tenant details:', err);
        }
    }, [API_URL]);

    useEffect(() => {
        setIsMounted(true);
    }, []);

    const [saving, setSaving] = useState(false);
    const gstRates = useMemo(() => normalizeGstRates(formData.gstRates), [formData.gstRates]);
    const defaultGstRate = resolveDefaultGstRate(gstRates, formData.defaultGstRate);
    const defaultGstRateSecondary = (() => {
        const parsed = normalizeGstRate(formData.defaultGstRateSecondary);
        if (parsed !== null && parsed !== defaultGstRate && gstRates.includes(parsed)) return parsed;
        return null;
    })();
    const defaultTaxMode = String(formData.defaultTaxMode || 'GST').toUpperCase() === 'NON_GST' ? 'NON_GST' : 'GST';
    const isNonGstDefault = defaultTaxMode === 'NON_GST';

    const hasShopLevelChanges = useMemo(() => {
        const toComparable = (value: typeof formData) => ({
            ...value,
            customCharges: (value.customCharges || []).map(charge => ({
                id: String(charge.id),
                name: String(charge.name || '').trim(),
                amount: String(charge.amount ?? '0'),
                gstRate: Number(charge.gstRate ?? 0),
                enabled: Boolean(charge.enabled)
            }))
        });
        return JSON.stringify(toComparable(formData)) !== JSON.stringify(toComparable(shopDetails));
    }, [formData, shopDetails]);

    const normalizedUpiId = String(formData.paymentProfile?.upiId || '').trim().toLowerCase();
    const normalizedUpiPayeeName = String(formData.paymentProfile?.upiPayeeName || formData.name || '').trim();
    const profileImageUrl = String(formData.profileImageUrl || '').trim();
    const isInvoiceQrEnabled = Boolean(formData.paymentProfile?.upiQrEnabled ?? true);
    
    const normalizedBankDetails = {
        bankAccountName: String(formData.paymentProfile?.bankDetails?.bankAccountName || formData.bankDetails?.bankAccountName || '').trim(),
        bankName: String(formData.paymentProfile?.bankDetails?.bankName || formData.bankDetails?.bankName || '').trim(),
        bankAccountNumber: String(formData.paymentProfile?.bankDetails?.bankAccountNumber || formData.bankDetails?.accountNumber || '').trim(),
        bankIFSC: String(formData.paymentProfile?.bankDetails?.bankIFSC || formData.bankDetails?.ifscCode || '').trim().toUpperCase(),
        bankBranch: String(formData.paymentProfile?.bankDetails?.bankBranch || formData.bankDetails?.branchName || '').trim(),
    };
    const isBankDetailsCompleteForInvoices = Boolean(normalizedBankDetails.bankAccountName && normalizedBankDetails.bankName && normalizedBankDetails.bankAccountNumber && normalizedBankDetails.bankIFSC && normalizedBankDetails.bankBranch);

    useEffect(() => {
        let isMounted = true;
        const fetchUqcList = async () => {
            try {
                const token = localStorage.getItem('token');
                const res = await fetch(`${API_URL}/master/uqc`, { headers: { Authorization: `Bearer ${token}` } });
                if (res.ok) {
                    const data = await res.json();
                    if (isMounted) setUqcList(data);
                }
            } catch (error) {
                console.error('Failed to fetch UQC list:', error);
            }
        };
        fetchUqcList();
        return () => { isMounted = false; };
    }, [API_URL]);

    const isShopTab = SHOP_LEVEL_TAB_IDS.includes(activeTab);
    const subscription = tenantDetails?.subscription;
    const subscriptionPlan = subscription?.plan;
    const selectedPlanName = subscriptionPlan?.name || tenantDetails?.businessConfig?.selectedPlanName || (tenantDetails?.isTrial ? 'Trial' : null);
    const currentPlanStatus = tenantDetails?.isTrial ? 'TRIAL' : (subscription?.status || 'INACTIVE');
    const paymentStatusLabel = tenantDetails?.isTrial ? 'TRIAL_ACTIVE' : (subscription?.paymentStatus || 'PENDING');
    const expiryDate = subscription?.endDate ? new Date(subscription.endDate) : tenantDetails?.trialEndDate ? new Date(tenantDetails.trialEndDate) : null;
    const usage = tenantDetails?._count || {};

    useEffect(() => {
        let isMounted = true;
        const loadPlanSnapshot = async () => {
            try {
                const token = getTokenFromStorage();
                const tenantId = getAuthTenantIdFromStorage();
                if (!token || !tenantId) return;
                const [tenantRes, limitRes] = await Promise.all([
                    fetch(`${API_URL}/tenants/${tenantId}`, { headers: { Authorization: `Bearer ${token}` } }),
                    fetch(`${API_URL}/subscriptions/${tenantId}/limits`, { headers: { Authorization: `Bearer ${token}` } }),
                ]);
                if (isMounted && tenantRes.ok) setTenantDetails(await tenantRes.json());
                if (isMounted && limitRes.ok) setLimits(await limitRes.json());
            } catch {}
        };
        loadPlanSnapshot();
        return () => { isMounted = false; };
    }, [API_URL]);

    const addCustomCharge = () => {
        const current = formData.customCharges || [];
        if (current.length >= 5) return;
        const nextIndex = current.length + 1;
        setFormData({
            ...formData,
            customCharges: [...current, { id: `custom-${Date.now()}-${nextIndex}`, name: `Custom Charge ${nextIndex}`, amount: '0', gstRate: isNonGstDefault ? 0 : defaultGstRate, enabled: true }]
        });
    };

    const updateCustomCharge = (id: string, updates: Partial<CustomCharge>) => {
        setFormData({
            ...formData,
            customCharges: (formData.customCharges || []).map(charge =>
                charge.id === id ? { ...charge, ...updates, ...(defaultTaxMode === 'NON_GST' ? { gstRate: 0 } : {}) } : charge
            )
        });
    };

    const removeCustomCharge = (id: string) => {
        setFormData({ ...formData, customCharges: (formData.customCharges || []).filter(charge => charge.id !== id) });
    };

    const setTab = (tabId: SettingsTabId) => {
        setActiveTab(tabId);
        const params = new URLSearchParams(searchParams.toString());
        params.set('tab', tabId);
        router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    };

    const handleBusinessImageSelected = (event: ChangeEvent<HTMLInputElement>) => {
        setBusinessImageError('');
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            setBusinessImageError('Only image files are allowed.');
            return;
        }
        if (file.size > BUSINESS_PROFILE_IMAGE_MAX_SIZE_BYTES) {
            setBusinessImageError('Image must be 2MB or smaller.');
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            const dataUrl = String(reader.result || '').trim();
            if (!dataUrl.startsWith('data:image/')) {
                setBusinessImageError('Invalid image data.');
                return;
            }
            setFormData(prev => ({ ...prev, profileImageUrl: dataUrl }));
        };
        reader.onerror = () => setBusinessImageError('Unable to read image file.');
        reader.readAsDataURL(file);
    };

    const clearBusinessImage = () => {
        setBusinessImageError('');
        setFormData(prev => ({ ...prev, profileImageUrl: '' }));
    };

    const handleSave = async () => {
        setSaveError('');
        setSaving(true);
        try {
            if (normalizedUpiId && !isValidUpiId(normalizedUpiId)) {
                setTab('payments');
                throw new Error('UPI ID must be in valid format (e.g. business@upi).');
            }
            await updateShopDetails({
                ...formData,
                paymentProfile: {
                    ...(formData.paymentProfile || {}),
                    upiId: normalizedUpiId,
                    upiPayeeName: normalizedUpiPayeeName,
                    upiQrEnabled: Boolean(formData.paymentProfile?.upiQrEnabled ?? true),
                    bankDetails: normalizedBankDetails,
                    isUpiComplete: isValidUpiId(normalizedUpiId),
                    isBankDetailsComplete: isBankDetailsCompleteForInvoices,
                    source: formData.paymentProfile?.source || 'TENANT',
                    hasActionRequired: !isBankDetailsCompleteForInvoices || (Boolean(formData.paymentProfile?.upiQrEnabled ?? true) && !isValidUpiId(normalizedUpiId)),
                },
                bankDetails: {
                    bankAccountName: normalizedBankDetails.bankAccountName,
                    bankName: normalizedBankDetails.bankName,
                    accountNumber: normalizedBankDetails.bankAccountNumber,
                    ifscCode: normalizedBankDetails.bankIFSC,
                    branchName: normalizedBankDetails.bankBranch,
                },
                gstRates,
                defaultGstRate,
                defaultGstRateSecondary
            });
            setSaved(true);
            await loadTenantDetails();
            setTimeout(() => setSaved(false), 2000);
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Unable to save shop settings.';
            setSaveError(message);
            if (isEmailConflictError(message) && activeTab !== 'business') setTab('business');
        } finally {
            setSaving(false);
        }
    };

    const handleResetShopSettings = () => {
        setFormData(shopDetails);
        setSaveError('');
        setBusinessImageError('');
    };

    const emailFieldError = isEmailConflictError(saveError) ? saveError : '';

    useEffect(() => {
        const tabFromUrl = searchParams.get('tab') as SettingsTabId;
        if (tabFromUrl && SETTINGS_CATEGORIES.some(cat => cat.items.some(item => item.id === tabFromUrl))) {
            setActiveTab(tabFromUrl);
        }
    }, [searchParams]);

    if (state === 'ERROR') {
        return <div className="flex items-center justify-center h-full min-h-[400px]"><ErrorState onRetry={() => { resetState(); fetchShopDetails(); }} /></div>;
    }

    return (
        <div className="mx-auto w-full px-4 sm:px-6 py-6 pb-24 space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-[20px] font-semibold leading-6 text-gray-900">Workspace Settings</h1>
                <p className="mt-1 text-[13px] text-gray-500">
                    Configure your business identity, fiscal tax protocols, staff access, and billing operations.
                </p>
            </div>

            {/* 2-Column Settings Layout */}
            <div className="flex flex-col lg:flex-row gap-6 items-start">
                {/* 1. Left Vertical Categorized Navigation */}
                <aside className="w-full lg:w-64 shrink-0 rounded-lg border border-gray-200 bg-white p-3 shadow-sm space-y-5">
                    {SETTINGS_CATEGORIES.map((cat, idx) => (
                        <div key={idx} className="space-y-1">
                            <span className="px-2.5 text-[10px] font-semibold tracking-wider text-gray-400 uppercase block">
                                {cat.name}
                            </span>
                            <nav className="space-y-0.5">
                                {cat.items.map((item) => {
                                    const isActive = activeTab === item.id;
                                    const Icon = item.icon;
                                    return (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => setTab(item.id as SettingsTabId)}
                                            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-md text-[12px] font-medium transition-all ${
                                                isActive
                                                    ? 'bg-teal-600 text-white font-semibold shadow-xs'
                                                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <Icon size={15} className={`shrink-0 ${isActive ? 'text-teal-600' : 'text-gray-400'}`} />
                                                <span className="truncate">{item.title}</span>
                                            </div>
                                            {isActive && <ChevronRight size={13} className="text-teal-600 shrink-0" />}
                                        </button>
                                    );
                                })}
                            </nav>
                        </div>
                    ))}
                </aside>

                {/* 2. Right Main Settings Pane */}
                <main className="flex-1 min-w-0 w-full space-y-6">
                    {/* 1. Business Profile */}
                    {activeTab === 'business' && (
                        <div className="space-y-6">
                            <div className={SECTION_CARD_CLASS}>
                                <div className={SECTION_HEADER_CLASS}>
                                    <div>
                                        <h2 className={SECTION_TITLE_CLASS}>Business Information</h2>
                                        <p className={SECTION_DESC_CLASS}>Basic contact and legal identity of your enterprise.</p>
                                    </div>
                                </div>
                                <div className={SECTION_BODY_CLASS}>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="md:col-span-2">
                                            <label className={LABEL_CLASS}>Legal Business Name</label>
                                            <input value={formData.name || ''} onChange={e => setFormData({ ...formData, name: e.target.value })} className={INPUT_CLASS} placeholder="Acme Enterprises" />
                                        </div>
                                        <div>
                                            <label className={LABEL_CLASS}>Primary Phone</label>
                                            <input value={formData.phone || ''} onChange={e => setFormData({ ...formData, phone: e.target.value })} className={INPUT_CLASS} placeholder="+91 9999999999" />
                                        </div>
                                        {canManageShop && (
                                            <div>
                                                <label className={LABEL_CLASS}>Communication Email</label>
                                                <input type="email" value={formData.email || ''} onChange={e => setFormData({ ...formData, email: e.target.value })} className={`${INPUT_CLASS} ${emailFieldError ? 'border-red-500 focus:border-red-500' : ''}`} placeholder="contact@example.com" />
                                                {emailFieldError && <p className="mt-1 text-[11px] text-red-600">{emailFieldError}</p>}
                                            </div>
                                        )}
                                        <div className="md:col-span-2">
                                            <label className={LABEL_CLASS}>Operational Street Address</label>
                                            <textarea rows={2} value={formData.address || ''} onChange={e => setFormData({ ...formData, address: e.target.value })} className={TEXTAREA_CLASS} placeholder="123 Business Hub" />
                                        </div>
                                        <div>
                                            <label className={LABEL_CLASS}>City</label>
                                            <input value={formData.city || ''} onChange={e => setFormData({ ...formData, city: e.target.value })} className={INPUT_CLASS} placeholder="City" />
                                        </div>
                                        <div>
                                            <label className={LABEL_CLASS}>State</label>
                                            <input value={formData.state || ''} onChange={e => setFormData({ ...formData, state: e.target.value })} className={INPUT_CLASS} placeholder="State" />
                                        </div>
                                        <div>
                                            <label className={LABEL_CLASS}>PIN Code</label>
                                            <input value={formData.pincode || ''} onChange={e => setFormData({ ...formData, pincode: e.target.value })} className={INPUT_CLASS} placeholder="6 Digits" />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className={SECTION_CARD_CLASS}>
                                <div className={SECTION_HEADER_CLASS}>
                                    <div>
                                        <h2 className={SECTION_TITLE_CLASS}>Brand Identity &amp; Logo</h2>
                                        <p className={SECTION_DESC_CLASS}>Upload your brand mark to appear on invoice headers and receipts.</p>
                                    </div>
                                </div>
                                <div className={SECTION_BODY_CLASS}>
                                    <div className="flex items-start gap-4">
                                        <div className="w-16 h-16 rounded-md border border-gray-200 bg-gray-50 flex items-center justify-center shrink-0 overflow-hidden">
                                            {profileImageUrl ? (
                                                <img src={profileImageUrl} alt="Logo" className="w-full h-full object-contain" />
                                            ) : (
                                                <Store className="w-6 h-6 text-gray-300" />
                                            )}
                                        </div>
                                        <div className="space-y-1.5">
                                            <input ref={businessImageInputRef} type="file" accept="image/*" className="hidden" onChange={handleBusinessImageSelected} />
                                            <div className="flex gap-2">
                                                <button type="button" onClick={() => businessImageInputRef.current?.click()} className="h-8 px-3 bg-white border border-gray-200 rounded-md text-[12px] font-medium text-gray-700 hover:bg-gray-50 transition-colors shadow-xs">
                                                    {profileImageUrl ? 'Replace Logo' : 'Upload Logo'}
                                                </button>
                                                {profileImageUrl && (
                                                    <button type="button" onClick={clearBusinessImage} className="h-8 px-3 bg-white border border-red-200 rounded-md text-[12px] font-medium text-red-600 hover:bg-red-50 transition-colors shadow-xs">
                                                        Remove
                                                    </button>
                                                )}
                                            </div>
                                            <p className={HELPER_CLASS}>Recommended size: 256x256px. Max file size: 2MB.</p>
                                            {businessImageError && <p className="text-[11px] text-red-600">{businessImageError}</p>}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 2. GST & Tax */}
                    {activeTab === 'gst' && (
                        <div className="space-y-6">
                            <div className={SECTION_CARD_CLASS}>
                                <div className={SECTION_HEADER_CLASS}>
                                    <div>
                                        <h2 className={SECTION_TITLE_CLASS}>GST &amp; Fiscal Mode</h2>
                                        <p className={SECTION_DESC_CLASS}>Manage tax registration, GSTIN verification, and invoice tax calculations.</p>
                                    </div>
                                </div>
                                <div className={SECTION_BODY_CLASS}>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="md:col-span-2">
                                            <label className={LABEL_CLASS}>Primary Fiscal Protocol</label>
                                            <select value={defaultTaxMode} onChange={e => setFormData({ ...formData, defaultTaxMode: e.target.value as any })} className={SELECT_CLASS}>
                                                <option value="GST">GST Tax Regime Active</option>
                                                <option value="NON_GST">Standard Retail Only (Non-GST)</option>
                                            </select>
                                        </div>

                                        {defaultTaxMode === 'GST' && (
                                            <>

                                                <div>
                                                    <label className={LABEL_CLASS}>Registered GSTIN</label>
                                                    <input value={formData.gstin || ''} onChange={e => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })} className={`${INPUT_CLASS} font-mono`} placeholder="15-character GSTIN" />
                                                </div>
                                                <div>
                                                    <label className={LABEL_CLASS}>Default Tax Calculation</label>
                                                    <select value={formData.gstMode || 'exclusive'} onChange={e => setFormData({ ...formData, gstMode: e.target.value as 'exclusive'|'inclusive' })} className={SELECT_CLASS}>
                                                        <option value="exclusive">Exclusive (Price + Tax)</option>
                                                        <option value="inclusive">Inclusive (Price includes Tax)</option>
                                                    </select>
                                                </div>
                                            </>
                                        )}

                                        <div className="md:col-span-2 flex items-center justify-between p-3.5 rounded-lg border border-gray-200 bg-gray-50/50">
                                            <div>
                                                <p className="text-[12px] font-semibold text-gray-900">Dynamic Tax Vector</p>
                                                <p className="text-[11px] text-gray-500">Allow runtime toggling between GST and Non-GST during invoice creation.</p>
                                            </div>
                                            <input type="checkbox" checked={!!formData.isRuntimeTaxModeEnabled} onChange={e => setFormData({ ...formData, isRuntimeTaxModeEnabled: e.target.checked })} className="h-4 w-4 rounded border-gray-300 text-teal-600 focus:ring-teal-600" />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 3. Payments & Banking */}
                    {activeTab === 'payments' && (
                        <div className="space-y-6">
                            {canManageShop ? (
                                <div className={SECTION_CARD_CLASS}>
                                    <div className={SECTION_HEADER_CLASS}>
                                        <div>
                                            <h2 className={SECTION_TITLE_CLASS}>Settlement &amp; Remittance Details</h2>
                                            <p className={SECTION_DESC_CLASS}>Manage UPI QR details and banking accounts for invoice payments.</p>
                                        </div>
                                    </div>
                                    <div className={SECTION_BODY_CLASS}>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label className={LABEL_CLASS}>UPI ID (VPA)</label>
                                                <input value={normalizedUpiId} onChange={e => setFormData({ ...formData, paymentProfile: { ...(formData.paymentProfile || {}), upiId: e.target.value.trim().toLowerCase() } as any })} className={INPUT_CLASS} placeholder="merchant@okhdfcbank" />
                                            </div>
                                            <div>
                                                <label className={LABEL_CLASS}>UPI Payee Legal Name</label>
                                                <input value={normalizedUpiPayeeName} onChange={e => setFormData({ ...formData, paymentProfile: { ...(formData.paymentProfile || {}), upiPayeeName: e.target.value } as any })} className={INPUT_CLASS} placeholder="Legal Name" />
                                            </div>
                                            
                                            <div className="md:col-span-2 flex items-center justify-between p-3.5 rounded-lg border border-gray-200 bg-gray-50/50">
                                                <div>
                                                    <p className="text-[12px] font-semibold text-gray-900">Show Dynamic QR on Invoices</p>
                                                    <p className="text-[11px] text-gray-500">{normalizedUpiId ? 'Active for invoices below ₹1,00,000.' : 'Setup a valid UPI ID to activate.'}</p>
                                                </div>
                                                <input type="checkbox" checked={isInvoiceQrEnabled} onChange={() => setFormData({ ...formData, paymentProfile: { ...(formData.paymentProfile || {}), upiQrEnabled: !isInvoiceQrEnabled } as any })} className="h-4 w-4 rounded border-gray-300 text-teal-600 focus:ring-teal-600" />
                                            </div>

                                            <div className="md:col-span-2 pt-2">
                                                <span className="text-[12px] font-semibold text-gray-900 block border-b border-gray-100 pb-2 mb-3">Bank Account Information</span>
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <div>
                                                        <label className={LABEL_CLASS}>Account Holder Name</label>
                                                        <input value={normalizedBankDetails.bankAccountName} onChange={e => setFormData({ ...formData, bankDetails: { ...formData.bankDetails, bankAccountName: e.target.value } as any, paymentProfile: { ...(formData.paymentProfile || {}), bankDetails: { ...(formData.paymentProfile?.bankDetails || {}), bankAccountName: e.target.value } } as any })} className={INPUT_CLASS} placeholder="Name" />
                                                    </div>
                                                    <div>
                                                        <label className={LABEL_CLASS}>Bank Name</label>
                                                        <input value={normalizedBankDetails.bankName} onChange={e => setFormData({ ...formData, bankDetails: { ...formData.bankDetails, bankName: e.target.value } as any, paymentProfile: { ...(formData.paymentProfile || {}), bankDetails: { ...(formData.paymentProfile?.bankDetails || {}), bankName: e.target.value } } as any })} className={INPUT_CLASS} placeholder="HDFC, ICICI, etc." />
                                                    </div>
                                                    <div>
                                                        <label className={LABEL_CLASS}>Account Number</label>
                                                        <input value={normalizedBankDetails.bankAccountNumber} onChange={e => setFormData({ ...formData, bankDetails: { ...formData.bankDetails, accountNumber: e.target.value } as any, paymentProfile: { ...(formData.paymentProfile || {}), bankDetails: { ...(formData.paymentProfile?.bankDetails || {}), bankAccountNumber: e.target.value } } as any })} className={INPUT_CLASS} placeholder="A/C Number" />
                                                    </div>
                                                    <div>
                                                        <label className={LABEL_CLASS}>IFSC Code</label>
                                                        <input value={normalizedBankDetails.bankIFSC} onChange={e => setFormData({ ...formData, bankDetails: { ...formData.bankDetails, ifscCode: e.target.value.toUpperCase() } as any, paymentProfile: { ...(formData.paymentProfile || {}), bankDetails: { ...(formData.paymentProfile?.bankDetails || {}), bankIFSC: e.target.value.toUpperCase() } } as any })} className={`${INPUT_CLASS} font-mono`} placeholder="IFSC" />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="p-8 text-center border border-gray-200 border-dashed rounded-lg">
                                    <p className="text-[12px] text-gray-500">Only workspace managers have access to financial settlement data.</p>
                                </div>
                            )}
                        </div>
                    )}

                    {/* 4. Billing Preferences */}
                    {activeTab === 'invoice' && (
                        <div className="space-y-6">
                            <div className={SECTION_CARD_CLASS}>
                                <div className={SECTION_HEADER_CLASS}>
                                    <div>
                                        <h2 className={SECTION_TITLE_CLASS}>Billing Workflow &amp; Units</h2>
                                        <p className={SECTION_DESC_CLASS}>Select billing interface style and activate measurement units (UQC).</p>
                                    </div>
                                </div>
                                <div className={SECTION_BODY_CLASS}>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className={LABEL_CLASS}>Billing Interface Flow</label>
                                            <select value={formData.billingMode || 'onepage'} onChange={e => setFormData({ ...formData, billingMode: e.target.value as any })} className={SELECT_CLASS}>
                                                <option value="onepage">One-Page Mode (Instant / Fast POS)</option>
                                                <option value="wizard">Step-by-Step Wizard</option>
                                            </select>
                                        </div>
                                        <div className="md:col-span-2">
                                            <label className={LABEL_CLASS}>Active Unit Master (UQC)</label>
                                            {isMounted && (
                                                <Select
                                                    isMulti
                                                    instanceId={ACTIVE_UNITS_SELECT_INSTANCE_ID}
                                                    options={uqcList.map(item => ({ label: `${item.code} - ${item.description}`, value: item.code }))}
                                                    value={(formData.activeUnits || []).map(code => ({ label: code, value: code }))}
                                                    onChange={(selected) => setFormData({ ...formData, activeUnits: (selected || []).map(s => s.value) })}
                                                    styles={{
                                                        control: (base) => ({ ...base, minHeight: '32px', borderRadius: '6px', borderColor: '#e5e7eb', fontSize: '12px' })
                                                    }}
                                                />
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                            
                            <div className={SECTION_CARD_CLASS}>
                                <div className={SECTION_HEADER_CLASS}>
                                    <div>
                                        <h2 className={SECTION_TITLE_CLASS}>Custom Charge Templates</h2>
                                        <p className={SECTION_DESC_CLASS}>Pre-define reusable extra charges like Shipping, Freight, or Packing.</p>
                                    </div>
                                    <Button type="button" variant="outline" size="sm" onClick={addCustomCharge} disabled={(formData.customCharges || []).length >= 5} className="h-7 text-[11px] border-gray-200" leftIcon={<Plus size={12} />}>
                                        Add Charge
                                    </Button>
                                </div>
                                <div className={SECTION_BODY_CLASS}>
                                    {(formData.customCharges || []).length === 0 ? (
                                        <div className="text-center py-6 text-[12px] text-gray-400 bg-gray-50/50 rounded-lg border border-gray-200 border-dashed">No custom charges configured.</div>
                                    ) : (
                                        <div className="space-y-3">
                                            {(formData.customCharges || []).map((charge) => (
                                                <div key={charge.id} className="grid grid-cols-12 gap-3 items-center bg-gray-50/50 p-3 rounded-lg border border-gray-200 text-[12px]">
                                                    <div className="col-span-12 md:col-span-5">
                                                        <label className={LABEL_CLASS}>Charge Name</label>
                                                        <input value={charge.name} onChange={e => updateCustomCharge(charge.id, { name: e.target.value })} className={INPUT_CLASS} placeholder="e.g. Delivery Charge" />
                                                    </div>
                                                    <div className="col-span-6 md:col-span-3">
                                                        <label className={LABEL_CLASS}>Default Rate (₹)</label>
                                                        <input type="number" value={charge.amount} onChange={e => updateCustomCharge(charge.id, { amount: e.target.value })} className={INPUT_CLASS} placeholder="0" />
                                                    </div>
                                                    <div className="col-span-6 md:col-span-4 flex items-center justify-between gap-3 h-8 pt-4">
                                                        <label className="flex items-center gap-1.5 cursor-pointer">
                                                            <input type="checkbox" checked={charge.enabled} onChange={e => updateCustomCharge(charge.id, { enabled: e.target.checked })} className="h-3.5 w-3.5 rounded border-gray-300 text-teal-600 focus:ring-teal-600" />
                                                            <span className="text-[12px] text-gray-700">Active</span>
                                                        </label>
                                                        <button type="button" onClick={() => removeCustomCharge(charge.id)} className="text-[11px] text-red-600 hover:text-red-700 font-medium">Remove</button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 5. Printing Configuration */}
                    {activeTab === 'printing' && (
                        <div className={SECTION_CARD_CLASS}>
                            <div className={SECTION_HEADER_CLASS}>
                                <div>
                                    <h2 className={SECTION_TITLE_CLASS}>Print Paper &amp; Formatting</h2>
                                    <p className={SECTION_DESC_CLASS}>Configure invoice output formats and legal jurisdiction declarations.</p>
                                </div>
                            </div>
                            <div className={SECTION_BODY_CLASS}>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className={LABEL_CLASS}>Default Output Format</label>
                                        <select value={formData.paperSize || 'thermal'} onChange={e => setFormData({ ...formData, paperSize: e.target.value as any })} className={SELECT_CLASS}>
                                            <option value="thermal">Thermal POS (3" Roll)</option>
                                            <option value="a4">Full Sheet Standard A4</option>
                                            <option value="a5">Compact Sheet A5</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Legal Jurisdiction Clause</label>
                                        <input value={(formData as any).jurisdictionCity || ''} onChange={e => setFormData({ ...formData, jurisdictionCity: e.target.value } as any)} className={INPUT_CLASS} placeholder="Subject to [City] jurisdiction" />
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4 pt-4 border-t border-[var(--card-border)]">
                                    <label className="flex items-start gap-3 p-3 rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] hover:border-teal-200 hover:bg-teal-50/30 transition-all cursor-pointer">
                                        <div className="flex items-center h-5">
                                            <input type="checkbox" checked={!!formData.printDuplicateCopy} onChange={e => setFormData({ ...formData, printDuplicateCopy: e.target.checked })} className="h-4 w-4 rounded border-gray-300 text-teal-600 focus:ring-teal-600 cursor-pointer" />
                                        </div>
                                        <div>
                                            <div className="text-sm font-semibold text-[var(--text-primary)] cursor-pointer">Duplicate Copy</div>
                                            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Include 'DUPLICATE FOR TRANSPORTER' copy when printing.</p>
                                        </div>
                                    </label>
                                    <label className="flex items-start gap-3 p-3 rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] hover:border-teal-200 hover:bg-teal-50/30 transition-all cursor-pointer">
                                        <div className="flex items-center h-5">
                                            <input type="checkbox" checked={!!formData.printTriplicateCopy} onChange={e => setFormData({ ...formData, printTriplicateCopy: e.target.checked })} className="h-4 w-4 rounded border-gray-300 text-teal-600 focus:ring-teal-600 cursor-pointer" />
                                        </div>
                                        <div>
                                            <div className="text-sm font-semibold text-[var(--text-primary)] cursor-pointer">Triplicate Copy</div>
                                            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Include 'TRIPLICATE FOR SUPPLIER' copy when printing.</p>
                                        </div>
                                    </label>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 6. Inventory Rules */}
                    {activeTab === 'inventory' && (
                        <div className={SECTION_CARD_CLASS}>
                            <div className={SECTION_HEADER_CLASS}>
                                <div>
                                    <h2 className={SECTION_TITLE_CLASS}>Inventory Intelligence Rules</h2>
                                    <p className={SECTION_DESC_CLASS}>Stock valuation models and minimum replenishment threshold defaults.</p>
                                </div>
                            </div>
                            <div className={SECTION_BODY_CLASS}>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className={LABEL_CLASS}>Global Low Stock Threshold</label>
                                        <div className="relative">
                                            <input type="number" value={formData.lowStockThreshold || ''} onChange={e => setFormData({ ...formData, lowStockThreshold: e.target.value })} className={INPUT_CLASS} placeholder="10" />
                                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-gray-400">Units</span>
                                        </div>
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Costing Valuation Method</label>
                                        <select value={formData.inventoryCostingMethod || 'MOVING_AVERAGE'} onChange={e => setFormData({ ...formData, inventoryCostingMethod: e.target.value as any })} className={SELECT_CLASS}>
                                            <option value="MOVING_AVERAGE">Moving Average Costing</option>
                                            <option value="STANDARD_COST">Standard Fixed Cost</option>
                                            <option value="FIFO">First In First Out (FIFO)</option>
                                        </select>
                                    </div>
                                    
                                    <div className="md:col-span-2 flex items-center justify-between p-3.5 rounded-lg border border-gray-200 bg-gray-50/50">
                                        <div>
                                            <p className="text-[12px] font-semibold text-gray-900">Allow Negative Inventory Sales</p>
                                            <p className="text-[11px] text-gray-500">Permit billing transactions even if recorded inventory level is zero or negative.</p>
                                        </div>
                                        <input type="checkbox" checked={!!formData.allowNegativeStock} onChange={e => setFormData({ ...formData, allowNegativeStock: !formData.allowNegativeStock })} className="h-4 w-4 rounded border-gray-300 text-teal-600 focus:ring-teal-600" />
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 7. Users & Permissions */}
                    {activeTab === 'users' && (
                        <div className="space-y-6">
                            <TenantAccountsManager tenantBankDetails={{
                                name: String(formData.name || '').trim() || undefined,
                                phone: String(formData.phone || '').trim() || undefined,
                                email: String(formData.email || '').trim() || undefined,
                                gstin: String(formData.gstin || '').trim() || undefined,
                                upiId: normalizedUpiId || undefined,
                                upiPayeeName: normalizedUpiPayeeName || undefined,
                                bankAccountName: normalizedBankDetails.bankAccountName || undefined,
                                bankAccountNumber: normalizedBankDetails.bankAccountNumber || undefined,
                                bankIFSC: normalizedBankDetails.bankIFSC || undefined,
                                bankName: normalizedBankDetails.bankName || undefined,
                                bankBranch: normalizedBankDetails.bankBranch || undefined,
                                defaultTaxMode: formData.defaultTaxMode,
                            }} />
                        </div>
                    )}

                    {/* 8. Transmission & Notifications */}
                    {activeTab === 'notifications' && (
                        <div className="space-y-6">
                            <div className={SECTION_CARD_CLASS}>
                                <div className={SECTION_HEADER_CLASS}>
                                    <div>
                                        <h2 className={SECTION_TITLE_CLASS}>Document Transmission Gateway</h2>
                                        <p className={SECTION_DESC_CLASS}>Configure Email and WhatsApp delivery providers for sharing invoices.</p>
                                    </div>
                                </div>
                                <div className="p-5">
                                    <TenantMessagingConfigManager />
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 9. Plan & Usage */}
                    {activeTab === 'subscription' && (
                        <div className={SECTION_CARD_CLASS}>
                            <div className={SECTION_HEADER_CLASS}>
                                <div>
                                    <h2 className={SECTION_TITLE_CLASS}>Subscription &amp; Cloud Capacity</h2>
                                    <p className={SECTION_DESC_CLASS}>Review your active plan, tenant limits, and resource consumption.</p>
                                </div>
                            </div>
                            <div className={SECTION_BODY_CLASS}>
                                <div className="flex items-center justify-between p-4 rounded-lg bg-gray-50/70 border border-gray-200">
                                    <div>
                                        <p className="text-[14px] font-semibold text-gray-900">{selectedPlanName || 'Enterprise Subscription'}</p>
                                        <p className="text-[12px] text-gray-500 mt-0.5">Status: {paymentStatusLabel} • Valid Until {expiryDate?.toLocaleDateString('en-IN') || 'Active'}</p>
                                    </div>
                                    <span className={`px-2.5 py-1 text-[11px] font-semibold rounded-md ${currentPlanStatus === 'TRIAL' ? 'bg-amber-100 text-amber-800' : 'bg-teal-100 text-teal-800'}`}>
                                        {currentPlanStatus}
                                    </span>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                    {[
                                        { label: 'Team Seats (Users)', count: usage.users || 0, limit: limits?.userLimit || '-' },
                                        { label: 'Branch Outlets', count: usage.branches || 0, limit: limits?.branchLimit || '-' },
                                        { label: 'Monthly Invoices', count: usage.invoices || 0, limit: limits?.invoiceLimit || '-' }
                                    ].map((metric, i) => (
                                        <div key={i} className="p-3.5 rounded-lg border border-gray-200 bg-white">
                                            <p className="text-[11px] font-medium text-gray-500">{metric.label}</p>
                                            <div className="mt-1 text-[18px] font-semibold text-gray-900 font-sans tabular-nums">
                                                {metric.count} <span className="text-[12px] text-gray-400 font-normal">/ {metric.limit}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                <div className="pt-2">
                                    <Button onClick={() => router.push('/portal/subscription')} variant="outline" size="sm" className="h-8 text-[12px] border-gray-300">
                                        Manage Subscription Tier
                                    </Button>
                                </div>
                            </div>
                        </div>
                    )}
                </main>
            </div>

            {/* Sticky Save Dock */}
            {isShopTab && (
                <div className={`fixed bottom-6 right-6 w-[calc(100%-3rem)] bg-white border border-gray-200 rounded-lg p-3.5 transition-all duration-300 z-50 shadow-xl flex items-center justify-between ${hasShopLevelChanges ? 'translate-y-0 opacity-100' : 'translate-y-12 opacity-0 pointer-events-none'}`}>
                    <div className="flex items-center gap-3">
                        {saveError ? (
                            <p className="text-[12px] font-medium text-red-600 flex items-center gap-1.5"><AlertCircle className="w-4 h-4" /> {saveError}</p>
                        ) : saved ? (
                            <p className="text-[12px] font-medium text-teal-600 flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" /> Saved successfully</p>
                        ) : (
                            <p className="text-[12px] font-medium text-gray-700 hidden sm:block">You have unsaved changes</p>
                        )}
                    </div>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" onClick={handleResetShopSettings} disabled={saving} className="h-8 text-[12px] border-gray-200">
                            Discard
                        </Button>
                        <Button variant="fresh" size="sm" onClick={handleSave} disabled={saving} className="h-8 text-[12px] !bg-teal-600 hover:!bg-teal-700 text-white font-medium shadow-sm">
                            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null} {saving ? 'Saving...' : 'Save Changes'}
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
}
