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
import { Store, Receipt, Printer, CreditCard, Building2, Users, Bell, Shield, Zap, Search, Loader2, CheckCircle2, AlertCircle, Plus } from 'lucide-react';
import Select from 'react-select';

interface UQCItem {
    code: string;
    description: string;
    type?: string;
}

const INPUT_CLASS = 'w-full h-9 rounded-md border border-gray-300 bg-white px-3 text-[13px] text-gray-900 placeholder-gray-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/12 disabled:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed transition-all';
const TEXTAREA_CLASS = 'w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-[13px] text-gray-900 placeholder-gray-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/12 transition-all';
const SELECT_CLASS = 'w-full h-9 rounded-md border border-gray-300 bg-white px-3 text-[13px] text-gray-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/12 transition-all';
const LABEL_CLASS = 'block mb-1.5 text-[12px] font-medium text-gray-700';
const HELPER_CLASS = 'block mt-1 text-[12px] text-gray-500';
const SECTION_CARD_CLASS = 'bg-white rounded-lg border border-gray-200';
const SECTION_HEADER_CLASS = 'px-6 py-5 border-b border-gray-100 bg-white rounded-t-lg';
const SECTION_TITLE_CLASS = 'text-[15px] font-semibold text-gray-900';
const SECTION_DESC_CLASS = 'text-[13px] text-gray-500 mt-1';
const SECTION_BODY_CLASS = 'p-6 space-y-6';

const SECTION_LIST = [
    { id: 'business', title: 'Business Profile', icon: Store, scope: 'Shop Settings' },
    { id: 'gst', title: 'GST & Tax', icon: Building2, scope: 'Shop Settings' },
    { id: 'invoice', title: 'Billing & Invoice', icon: Receipt, scope: 'Shop Settings' },
    { id: 'printing', title: 'Printing', icon: Printer, scope: 'Shop Settings' },
    { id: 'payments', title: 'Payments', icon: CreditCard, scope: 'Shop Settings' },
    { id: 'inventory', title: 'Inventory', icon: Search, scope: 'Shop Settings' },
    { id: 'users', title: 'Users & Permissions', icon: Users, scope: 'Module' },
    { id: 'notifications', title: 'Notifications', icon: Bell, scope: 'Module' },
    { id: 'subscription', title: 'Plan & Usage', icon: Zap, scope: 'Portal' }
] as const;

type SettingsTabId = (typeof SECTION_LIST)[number]['id'];
const SHOP_LEVEL_TAB_IDS: SettingsTabId[] = ['business', 'gst', 'invoice', 'printing', 'payments', 'inventory'];
const ACTIVE_UNITS_SELECT_INSTANCE_ID = 'active-units-select';
const BUSINESS_PROFILE_IMAGE_MAX_SIZE_BYTES = 2 * 1024 * 1024;

function isValidTabId(value: string | null): value is SettingsTabId {
    return SECTION_LIST.some(section => section.id === value);
}

function isEmailConflictError(message: string): boolean {
    const normalized = message.toLowerCase();
    return normalized.includes('email') && (normalized.includes('already in use') || normalized.includes('already mapped') || normalized.includes('already registered'));
}

export default function SettingsPage() {
    return (
        <Suspense fallback={<div className="p-8 text-center text-[13px] text-gray-500 flex items-center justify-center gap-2"><Loader2 className="animate-spin w-4 h-4" /> Loading workspace...</div>}>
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
    const [planPanelLoading, setPlanPanelLoading] = useState(false);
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
                setPlanPanelLoading(true);
                const token = getTokenFromStorage();
                const tenantId = getAuthTenantIdFromStorage();
                if (!token || !tenantId) return;
                const [tenantRes, limitRes] = await Promise.all([
                    fetch(`${API_URL}/tenants/${tenantId}`, { headers: { Authorization: `Bearer ${token}` } }),
                    fetch(`${API_URL}/subscriptions/${tenantId}/limits`, { headers: { Authorization: `Bearer ${token}` } }),
                ]);
                if (isMounted && tenantRes.ok) setTenantDetails(await tenantRes.json());
                if (isMounted && limitRes.ok) setLimits(await limitRes.json());
            } catch {} finally {
                if (isMounted) setPlanPanelLoading(false);
            }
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
        const tabFromUrl = searchParams.get('tab');
        if (isValidTabId(tabFromUrl)) setActiveTab(tabFromUrl);
        else setActiveTab('business');
    }, [searchParams]);

    if (state === 'ERROR') {
        return <div className="flex items-center justify-center h-full min-h-[400px]"><ErrorState onRetry={() => { resetState(); fetchShopDetails(); }} /></div>;
    }

    return (
        <div className="max-w-[1100px] mx-auto py-8 px-4 sm:px-6">
            <div className="mb-8">
                <h1 className="text-[20px] font-semibold text-gray-900">Settings</h1>
                <p className="text-[13px] text-gray-500 mt-1">Manage your business, billing, and application preferences.</p>
            </div>

            <div className="flex flex-col gap-6 relative">
                {/* Horizontal Navigation */}
                <div className="w-full overflow-x-auto hide-scrollbar border-b border-gray-200 pb-px">
                    <nav className="flex space-x-6 min-w-max px-2">
                        {SECTION_LIST.map(section => {
                            const isActive = activeTab === section.id;
                            const Icon = section.icon;
                            return (
                                <button
                                    key={section.id}
                                    onClick={() => setTab(section.id)}
                                    className={`flex items-center gap-2 py-3 text-[13px] font-medium transition-colors border-b-2 ${
                                        isActive 
                                            ? 'border-blue-600 text-blue-600' 
                                            : 'border-transparent text-gray-500 hover:text-gray-900 hover:border-gray-300'
                                    }`}
                                >
                                    <Icon className={`w-4 h-4 ${isActive ? 'text-blue-600' : 'text-gray-400'}`} />
                                    {section.title}
                                </button>
                            );
                        })}
                    </nav>
                </div>

                {/* Main Content */}
                <div className="w-full pb-24 space-y-6">
                    {/* 1. Business Profile */}
                    {activeTab === 'business' && (
                        <div className="space-y-6">
                            <div className={SECTION_CARD_CLASS}>
                                <div className={SECTION_HEADER_CLASS}>
                                    <h2 className={SECTION_TITLE_CLASS}>Business Information</h2>
                                    <p className={SECTION_DESC_CLASS}>Basic contact and legal identity of your shop.</p>
                                </div>
                                <div className={SECTION_BODY_CLASS}>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div>
                                            <label className={LABEL_CLASS}>Legal Business Name</label>
                                            <input value={formData.name || ''} onChange={e => setFormData({ ...formData, name: e.target.value })} className={INPUT_CLASS} placeholder="Acme Corp" />
                                        </div>
                                        <div>
                                            <label className={LABEL_CLASS}>Primary Phone</label>
                                            <input value={formData.phone || ''} onChange={e => setFormData({ ...formData, phone: e.target.value })} className={INPUT_CLASS} placeholder="+91 9999999999" />
                                        </div>
                                        {canManageShop && (
                                            <div className="md:col-span-2">
                                                <label className={LABEL_CLASS}>Communication Email</label>
                                                <input type="email" value={formData.email || ''} onChange={e => setFormData({ ...formData, email: e.target.value })} className={`${INPUT_CLASS} ${emailFieldError ? 'border-red-500 focus:border-red-500' : ''}`} placeholder="contact@example.com" />
                                                {emailFieldError && <p className="mt-1 text-[12px] text-red-600">{emailFieldError}</p>}
                                            </div>
                                        )}
                                        <div className="md:col-span-2">
                                            <label className={LABEL_CLASS}>Operational Address</label>
                                            <textarea rows={3} value={formData.address || ''} onChange={e => setFormData({ ...formData, address: e.target.value })} className={TEXTAREA_CLASS} placeholder="123 Business Park" />
                                        </div>
                                        <div>
                                            <label className={LABEL_CLASS}>City</label>
                                            <input value={formData.city || ''} onChange={e => setFormData({ ...formData, city: e.target.value })} className={INPUT_CLASS} placeholder="City Name" />
                                        </div>
                                        <div>
                                            <label className={LABEL_CLASS}>State</label>
                                            <input value={formData.state || ''} onChange={e => setFormData({ ...formData, state: e.target.value })} className={INPUT_CLASS} placeholder="State Name" />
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
                                    <h2 className={SECTION_TITLE_CLASS}>Brand Identity</h2>
                                    <p className={SECTION_DESC_CLASS}>Logo and custom white-label configurations.</p>
                                </div>
                                <div className={SECTION_BODY_CLASS}>
                                    <div className="flex items-start gap-6">
                                        <div className="w-[80px] h-[80px] rounded border border-gray-200 bg-gray-50 flex items-center justify-center shrink-0 overflow-hidden">
                                            {profileImageUrl ? (
                                                <img src={profileImageUrl} alt="Logo" className="w-full h-full object-contain" />
                                            ) : (
                                                <Store className="w-8 h-8 text-gray-300" />
                                            )}
                                        </div>
                                        <div>
                                            <input ref={businessImageInputRef} type="file" accept="image/*" className="hidden" onChange={handleBusinessImageSelected} />
                                            <div className="flex gap-3">
                                                <button type="button" onClick={() => businessImageInputRef.current?.click()} className="h-[32px] px-3 bg-white border border-gray-300 rounded text-[13px] font-medium text-gray-700 hover:bg-gray-50 transition-colors">
                                                    {profileImageUrl ? 'Change Logo' : 'Upload Logo'}
                                                </button>
                                                {profileImageUrl && (
                                                    <button type="button" onClick={clearBusinessImage} className="h-[32px] px-3 bg-white border border-red-200 rounded text-[13px] font-medium text-red-600 hover:bg-red-50 transition-colors">
                                                        Remove
                                                    </button>
                                                )}
                                            </div>
                                            <p className={HELPER_CLASS}>Recommended size: 256x256px. Max 2MB.</p>
                                            {businessImageError && <p className="mt-1 text-[12px] text-red-600">{businessImageError}</p>}
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-gray-100">
                                        <div>
                                            <label className={LABEL_CLASS}>Brand Color (Hex)</label>
                                            <div className="flex gap-3">
                                                <div className="w-[36px] h-[36px] rounded border border-gray-200 shrink-0" style={{ backgroundColor: formData.brandColor || '#2563eb' }} />
                                                <input value={formData.brandColor || ''} onChange={e => setFormData({ ...formData, brandColor: e.target.value })} className={INPUT_CLASS} placeholder="#2563EB" />
                                            </div>
                                        </div>
                                        <div>
                                            <label className={LABEL_CLASS}>Custom Domain</label>
                                            <input value={formData.customDomain || ''} onChange={e => setFormData({ ...formData, customDomain: e.target.value })} className={INPUT_CLASS} placeholder="app.yourbrand.com" />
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
                                    <h2 className={SECTION_TITLE_CLASS}>GST Configuration</h2>
                                    <p className={SECTION_DESC_CLASS}>Manage your tax jurisdiction and primary GSTIN.</p>
                                </div>
                                <div className={SECTION_BODY_CLASS}>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="md:col-span-2">
                                            <label className={LABEL_CLASS}>Primary Fiscal Protocol</label>
                                            <select value={defaultTaxMode} onChange={e => setFormData({ ...formData, defaultTaxMode: e.target.value as any })} className={SELECT_CLASS}>
                                                <option value="GST">GST Compliance Active</option>
                                                <option value="NON_GST">Standard Billing Only (No GST)</option>
                                            </select>
                                        </div>
                                        {defaultTaxMode === 'GST' && (
                                            <>
                                                <div className="md:col-span-2 bg-blue-50 border border-blue-100 rounded-lg p-4 mb-2">
                                                    <label className="block text-[13px] font-semibold text-blue-800 mb-2">Auto-Fill from GSTIN</label>
                                                    <div className="flex gap-3 max-w-md">
                                                        <input value={gstinInput} onChange={e => { setGstinInput(e.target.value.toUpperCase()); setGstinFetchError(''); }} maxLength={15} className={INPUT_CLASS} placeholder="Enter 15-character GSTIN" />
                                                        <button type="button" onClick={handleFetchFromGstin} disabled={gstinFetching || gstinInput.length !== 15} className="h-9 px-4 bg-blue-600 text-white rounded text-[13px] font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 whitespace-nowrap">
                                                            {gstinFetching ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Fetch
                                                        </button>
                                                    </div>
                                                    {gstinFetchError && <p className="mt-2 text-[12px] text-red-600">{gstinFetchError}</p>}
                                                </div>
                                                <div>
                                                    <label className={LABEL_CLASS}>Registered GSTIN</label>
                                                    <input value={formData.gstin || ''} onChange={e => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })} className={`${INPUT_CLASS} font-mono`} placeholder="15-character GSTIN" />
                                                </div>
                                                <div>
                                                    <label className={LABEL_CLASS}>Default Tax Calculation</label>
                                                    <select value={formData.gstMode || 'exclusive'} onChange={e => setFormData({ ...formData, gstMode: e.target.value as 'exclusive'|'inclusive' })} className={SELECT_CLASS}>
                                                        <option value="exclusive">Exclusive (Price + Tax)</option>
                                                        <option value="inclusive">Inclusive (Price contains Tax)</option>
                                                    </select>
                                                </div>
                                            </>
                                        )}
                                        <div className="md:col-span-2 flex items-center justify-between p-4 rounded-lg border border-gray-200">
                                            <div>
                                                <p className="text-[13px] font-medium text-gray-900">Dynamic Tax Vector</p>
                                                <p className="text-[12px] text-gray-500">Allow runtime toggling between GST and Non-GST during invoice creation.</p>
                                            </div>
                                            <input type="checkbox" checked={!!formData.isRuntimeTaxModeEnabled} onChange={e => setFormData({ ...formData, isRuntimeTaxModeEnabled: e.target.checked })} className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-600" />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 3. Billing & Invoice */}
                    {activeTab === 'invoice' && (
                        <div className="space-y-6">
                            <div className={SECTION_CARD_CLASS}>
                                <div className={SECTION_HEADER_CLASS}>
                                    <h2 className={SECTION_TITLE_CLASS}>Billing Preferences</h2>
                                    <p className={SECTION_DESC_CLASS}>Configure invoice creation workflows and active units.</p>
                                </div>
                                <div className={SECTION_BODY_CLASS}>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div>
                                            <label className={LABEL_CLASS}>Billing Interface Mode</label>
                                            <select value={formData.billingMode || 'onepage'} onChange={e => setFormData({ ...formData, billingMode: e.target.value as any })} className={SELECT_CLASS}>
                                                <option value="onepage">One-Page Mode (Fast)</option>
                                                <option value="wizard">Wizard Mode (Step-by-step)</option>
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
                                                        control: (base) => ({ ...base, minHeight: '36px', borderRadius: '6px', borderColor: '#d1d5db', fontSize: '13px' })
                                                    }}
                                                />
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                            
                            <div className={SECTION_CARD_CLASS}>
                                <div className={SECTION_HEADER_CLASS}>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h2 className={SECTION_TITLE_CLASS}>Custom Charge Templates</h2>
                                            <p className={SECTION_DESC_CLASS}>Pre-define reusable extra charges like Shipping or Packing.</p>
                                        </div>
                                        <button onClick={addCustomCharge} disabled={(formData.customCharges || []).length >= 5} className="h-8 px-3 bg-white border border-gray-300 text-gray-700 text-[12px] font-medium rounded hover:bg-gray-50 flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed">
                                            <Plus className="w-3 h-3" /> Add Template
                                        </button>
                                    </div>
                                </div>
                                <div className={SECTION_BODY_CLASS}>
                                    {(formData.customCharges || []).length === 0 ? (
                                        <div className="text-center py-6 text-[13px] text-gray-500 bg-gray-50 rounded border border-gray-100 border-dashed">No custom charges defined.</div>
                                    ) : (
                                        <div className="space-y-4">
                                            {(formData.customCharges || []).map((charge, idx) => (
                                                <div key={charge.id} className="grid grid-cols-12 gap-4 items-end bg-gray-50 p-4 rounded-lg border border-gray-200">
                                                    <div className="col-span-12 md:col-span-5">
                                                        <label className={LABEL_CLASS}>Charge Name</label>
                                                        <input value={charge.name} onChange={e => updateCustomCharge(charge.id, { name: e.target.value })} className={INPUT_CLASS} placeholder="e.g. Delivery Charge" />
                                                    </div>
                                                    <div className="col-span-6 md:col-span-3">
                                                        <label className={LABEL_CLASS}>Default Amount (₹)</label>
                                                        <input type="number" value={charge.amount} onChange={e => updateCustomCharge(charge.id, { amount: e.target.value })} className={INPUT_CLASS} placeholder="0" />
                                                    </div>
                                                    <div className="col-span-6 md:col-span-4 flex items-center justify-between gap-4 h-[36px]">
                                                        <label className="flex items-center gap-2 cursor-pointer">
                                                            <input type="checkbox" checked={charge.enabled} onChange={e => updateCustomCharge(charge.id, { enabled: e.target.checked })} className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-600" />
                                                            <span className="text-[13px] text-gray-700">Active</span>
                                                        </label>
                                                        <button onClick={() => removeCustomCharge(charge.id)} className="text-[13px] text-red-600 hover:text-red-700 font-medium">Remove</button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 4. Printing */}
                    {activeTab === 'printing' && (
                        <div className={SECTION_CARD_CLASS}>
                            <div className={SECTION_HEADER_CLASS}>
                                <h2 className={SECTION_TITLE_CLASS}>Printing Options</h2>
                                <p className={SECTION_DESC_CLASS}>Configure invoice output formats and print aesthetics.</p>
                            </div>
                            <div className={SECTION_BODY_CLASS}>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <label className={LABEL_CLASS}>Default Paper Size</label>
                                        <select value={formData.paperSize || 'thermal'} onChange={e => setFormData({ ...formData, paperSize: e.target.value as any })} className={SELECT_CLASS}>
                                            <option value="thermal">Thermal POS (3")</option>
                                            <option value="a4">Standard A4</option>
                                            <option value="a5">Compact A5</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Legal Jurisdiction String</label>
                                        <input value={(formData as any).jurisdictionCity || ''} onChange={e => setFormData({ ...formData, jurisdictionCity: e.target.value } as any)} className={INPUT_CLASS} placeholder="Subject to [City] jurisdiction" />
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 5. Payments */}
                    {activeTab === 'payments' && (
                        <div className="space-y-6">
                            {canManageShop ? (
                                <div className={SECTION_CARD_CLASS}>
                                    <div className={SECTION_HEADER_CLASS}>
                                        <h2 className={SECTION_TITLE_CLASS}>Settlement Configuration</h2>
                                        <p className={SECTION_DESC_CLASS}>Manage UPI and Bank Details to receive payments.</p>
                                    </div>
                                    <div className={SECTION_BODY_CLASS}>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                            <div>
                                                <label className={LABEL_CLASS}>UPI ID (VPA)</label>
                                                <input value={normalizedUpiId} onChange={e => setFormData({ ...formData, paymentProfile: { ...(formData.paymentProfile || {}), upiId: e.target.value.trim().toLowerCase() } as any })} className={INPUT_CLASS} placeholder="business@bank" />
                                            </div>
                                            <div>
                                                <label className={LABEL_CLASS}>UPI Payee Name</label>
                                                <input value={normalizedUpiPayeeName} onChange={e => setFormData({ ...formData, paymentProfile: { ...(formData.paymentProfile || {}), upiPayeeName: e.target.value } as any })} className={INPUT_CLASS} placeholder="Legal Name" />
                                            </div>
                                            
                                            <div className="md:col-span-2 flex items-center justify-between p-4 rounded-lg border border-gray-200 bg-gray-50">
                                                <div>
                                                    <p className="text-[13px] font-medium text-gray-900">Show QR on Invoices</p>
                                                    <p className="text-[12px] text-gray-500">{normalizedUpiId ? 'Active for invoices below ₹1,00,000.' : 'Setup a valid UPI ID to activate.'}</p>
                                                </div>
                                                <input type="checkbox" checked={isInvoiceQrEnabled} onChange={() => setFormData({ ...formData, paymentProfile: { ...(formData.paymentProfile || {}), upiQrEnabled: !isInvoiceQrEnabled } as any })} className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-600" />
                                            </div>

                                            <div className="md:col-span-2 mt-2">
                                                <h3 className="text-[14px] font-semibold text-gray-900 border-b border-gray-100 pb-2 mb-4">Bank Account Details</h3>
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                    <div>
                                                        <label className={LABEL_CLASS}>Account Holder Name</label>
                                                        <input value={normalizedBankDetails.bankAccountName} onChange={e => setFormData({ ...formData, bankDetails: { ...formData.bankDetails, bankAccountName: e.target.value } as any, paymentProfile: { ...(formData.paymentProfile || {}), bankDetails: { ...(formData.paymentProfile?.bankDetails || {}), bankAccountName: e.target.value } } as any })} className={INPUT_CLASS} placeholder="Name" />
                                                    </div>
                                                    <div>
                                                        <label className={LABEL_CLASS}>Bank Name</label>
                                                        <input value={normalizedBankDetails.bankName} onChange={e => setFormData({ ...formData, bankDetails: { ...formData.bankDetails, bankName: e.target.value } as any, paymentProfile: { ...(formData.paymentProfile || {}), bankDetails: { ...(formData.paymentProfile?.bankDetails || {}), bankName: e.target.value } } as any })} className={INPUT_CLASS} placeholder="HDFC, SBI, etc." />
                                                    </div>
                                                    <div>
                                                        <label className={LABEL_CLASS}>Account Number</label>
                                                        <input value={normalizedBankDetails.bankAccountNumber} onChange={e => setFormData({ ...formData, bankDetails: { ...formData.bankDetails, accountNumber: e.target.value } as any, paymentProfile: { ...(formData.paymentProfile || {}), bankDetails: { ...(formData.paymentProfile?.bankDetails || {}), bankAccountNumber: e.target.value } } as any })} className={INPUT_CLASS} placeholder="A/C Number" />
                                                    </div>
                                                    <div>
                                                        <label className={LABEL_CLASS}>IFSC Code</label>
                                                        <input value={normalizedBankDetails.bankIFSC} onChange={e => setFormData({ ...formData, bankDetails: { ...formData.bankDetails, ifscCode: e.target.value.toUpperCase() } as any, paymentProfile: { ...(formData.paymentProfile || {}), bankDetails: { ...(formData.paymentProfile?.bankDetails || {}), bankIFSC: e.target.value.toUpperCase() } } as any })} className={INPUT_CLASS} placeholder="IFSC" />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="p-8 text-center border border-gray-200 border-dashed rounded-lg">
                                    <p className="text-[13px] text-gray-500">You do not have permission to manage financial settlement data.</p>
                                </div>
                            )}
                        </div>
                    )}

                    {/* 6. Inventory */}
                    {activeTab === 'inventory' && (
                        <div className={SECTION_CARD_CLASS}>
                            <div className={SECTION_HEADER_CLASS}>
                                <h2 className={SECTION_TITLE_CLASS}>Inventory Intelligence</h2>
                                <p className={SECTION_DESC_CLASS}>Configure stock alerts and valuation rules.</p>
                            </div>
                            <div className={SECTION_BODY_CLASS}>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <label className={LABEL_CLASS}>Low Stock Threshold</label>
                                        <div className="relative">
                                            <input type="number" value={formData.lowStockThreshold || ''} onChange={e => setFormData({ ...formData, lowStockThreshold: e.target.value })} className={INPUT_CLASS} placeholder="10" />
                                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-gray-500">Units</span>
                                        </div>
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Costing Method</label>
                                        <select value={formData.inventoryCostingMethod || 'MOVING_AVERAGE'} onChange={e => setFormData({ ...formData, inventoryCostingMethod: e.target.value as any })} className={SELECT_CLASS}>
                                            <option value="MOVING_AVERAGE">Moving Average (Recommended)</option>
                                            <option value="STANDARD_COST">Standard Cost</option>
                                            <option value="FIFO">FIFO Protocol</option>
                                            <option value="FEFO">FEFO Protocol</option>
                                        </select>
                                    </div>
                                    
                                    <div className="md:col-span-2 flex items-center justify-between p-4 rounded-lg border border-gray-200">
                                        <div>
                                            <p className="text-[13px] font-medium text-gray-900">Allow Negative Stock</p>
                                            <p className="text-[12px] text-gray-500">Permit billing even if item stock is zero or less.</p>
                                        </div>
                                        <input type="checkbox" checked={!!formData.allowNegativeStock} onChange={e => setFormData({ ...formData, allowNegativeStock: !formData.allowNegativeStock })} className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-600" />
                                    </div>
                                    
                                    <div className="md:col-span-2 flex items-center justify-between p-4 rounded-lg border border-gray-200">
                                        <div>
                                            <p className="text-[13px] font-medium text-gray-900">Enable Decimal Quantities</p>
                                            <p className="text-[12px] text-gray-500">Support item quantities in fractions (e.g. 1.5 KG).</p>
                                        </div>
                                        <input type="checkbox" checked={!!formData.allowDecimalQty} onChange={e => setFormData({ ...formData, allowDecimalQty: !formData.allowDecimalQty })} className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-600" />
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 7. Users & Permissions */}
                    {activeTab === 'users' && (
                        <div className="space-y-6">
                            <div className={SECTION_CARD_CLASS}>
                                <div className={SECTION_HEADER_CLASS}>
                                    <h2 className={SECTION_TITLE_CLASS}>Your Identity</h2>
                                    <p className={SECTION_DESC_CLASS}>Your active user profile.</p>
                                </div>
                                <div className={SECTION_BODY_CLASS}>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div>
                                            <label className={LABEL_CLASS}>Name</label>
                                            <input type="text" value={String(getAuthClaimsFromStorage()?.name || 'Authorized User')} readOnly className={INPUT_CLASS} disabled />
                                        </div>
                                        <div>
                                            <label className={LABEL_CLASS}>System Role</label>
                                            <input type="text" value={authRole.replace('_', ' ')} readOnly className={INPUT_CLASS} disabled />
                                        </div>
                                        <div>
                                            <label className={LABEL_CLASS}>Email Address</label>
                                            <input type="text" value={getAuthClaimsFromStorage()?.username || ''} readOnly className={INPUT_CLASS} disabled />
                                        </div>
                                        <div>
                                            <label className={LABEL_CLASS}>Phone Number</label>
                                            <input type="text" value={getAuthClaimsFromStorage()?.phone || 'Not Provided'} readOnly className={INPUT_CLASS} disabled />
                                        </div>
                                    </div>
                                    <div className="mt-4 p-4 rounded-lg bg-blue-50 border border-blue-100">
                                        <p className="text-[12px] text-blue-800">Your personal credentials are synchronized with the central identity provider. Contact your administrator to change them.</p>
                                    </div>
                                </div>
                            </div>
                            
                            <div className={SECTION_CARD_CLASS}>
                                <div className={SECTION_HEADER_CLASS}>
                                    <h2 className={SECTION_TITLE_CLASS}>Team Management</h2>
                                    <p className={SECTION_DESC_CLASS}>Manage tenant segments and access control.</p>
                                </div>
                                <div className="p-0 sm:p-6">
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
                            </div>
                        </div>
                    )}

                    {/* 8. Notifications */}
                    {activeTab === 'notifications' && (
                        <div className={SECTION_CARD_CLASS}>
                            <div className={SECTION_HEADER_CLASS}>
                                <h2 className={SECTION_TITLE_CLASS}>Document Transmission</h2>
                                <p className={SECTION_DESC_CLASS}>Email and WhatsApp configuration for sharing invoices.</p>
                            </div>
                            <div className="p-0 sm:p-6">
                                <TenantMessagingConfigManager />
                            </div>
                        </div>
                    )}

                    {/* 9. Subscription & Plan */}
                    {activeTab === 'subscription' && (
                        <div className={SECTION_CARD_CLASS}>
                            <div className={SECTION_HEADER_CLASS}>
                                <h2 className={SECTION_TITLE_CLASS}>Infrastructure Plan</h2>
                                <p className={SECTION_DESC_CLASS}>Review your active plan, usage quotas, and validity.</p>
                            </div>
                            <div className={SECTION_BODY_CLASS}>
                                <div className="flex items-center justify-between p-4 rounded-lg bg-gray-50 border border-gray-200">
                                    <div>
                                        <p className="text-[14px] font-semibold text-gray-900">{selectedPlanName || 'Standard Plan'}</p>
                                        <p className="text-[13px] text-gray-500 mt-0.5">Status: {paymentStatusLabel} • Valid Until {expiryDate?.toLocaleDateString('en-IN') || 'N/A'}</p>
                                    </div>
                                    <span className={`px-3 py-1 text-[12px] font-medium rounded-full ${currentPlanStatus === 'TRIAL' ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-800'}`}>
                                        {currentPlanStatus}
                                    </span>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                    {[
                                        { label: 'Cloud Capacity (Users)', count: usage.users || 0, limit: limits?.userLimit || '-' },
                                        { label: 'Elastic Segments (Branches)', count: usage.branches || 0, limit: limits?.branchLimit || '-' },
                                        { label: 'Persistence Load (Invoices)', count: usage.invoices || 0, limit: limits?.invoiceLimit || '-' }
                                    ].map((metric, i) => (
                                        <div key={i} className="p-4 rounded-lg border border-gray-200">
                                            <p className="text-[12px] font-medium text-gray-500">{metric.label}</p>
                                            <div className="mt-2 text-[20px] font-semibold text-gray-900">
                                                {metric.count} <span className="text-[14px] text-gray-400 font-normal">/ {metric.limit}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                <div className="pt-6 border-t border-gray-100">
                                    <Button onClick={() => router.push('/portal/subscription')} className="h-9 px-4 bg-gray-900 text-white rounded text-[13px] font-medium hover:bg-gray-800">
                                        Manage Subscription
                                    </Button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Sticky Footer for Saves (Only for Shop tabs) */}
            {isShopTab && (
                <div className={`fixed bottom-6 right-6 w-[calc(100%-3rem)] max-w-[600px] bg-white border border-gray-200 rounded-lg p-4 transition-all duration-300 z-50 shadow-2xl flex items-center justify-between ${hasShopLevelChanges ? 'translate-y-0 opacity-100' : 'translate-y-12 opacity-0 pointer-events-none'}`}>
                    <div className="flex items-center gap-4">
                        {saveError ? (
                            <p className="text-[13px] font-medium text-red-600 flex items-center gap-2"><AlertCircle className="w-4 h-4" /> {saveError}</p>
                        ) : saved ? (
                            <p className="text-[13px] font-medium text-green-600 flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> Saved successfully</p>
                        ) : (
                            <p className="text-[13px] font-medium text-gray-700 hidden sm:block">You have unsaved changes</p>
                        )}
                    </div>
                    <div className="flex items-center gap-3">
                        <button onClick={handleResetShopSettings} disabled={saving} className="h-9 px-4 bg-white border border-gray-300 text-gray-700 text-[13px] font-medium rounded-md hover:bg-gray-50 disabled:opacity-50">
                            Discard
                        </button>
                        <button onClick={handleSave} disabled={saving} className="h-9 px-6 bg-blue-600 text-white text-[13px] font-medium rounded-md hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2">
                            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null} {saving ? 'Saving...' : 'Save Changes'}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
