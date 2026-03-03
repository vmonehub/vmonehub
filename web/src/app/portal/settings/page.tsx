'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { useShop } from '@/context/ShopContext';
import { useState, useEffect, useMemo, Suspense } from 'react';
import { useSystemState } from '@/context/SystemStateContext';
import { ErrorState } from '@/components/system-states/ErrorState';
import { TenantAccountsManager } from '@/components/portal/settings/TenantAccountsManager';
import { TenantMessagingConfigManager } from '@/components/portal/settings/TenantMessagingConfigManager';
import type { CustomCharge } from '@/context/ShopContext';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
    buildGstRateOptions,
    normalizeGstRate,
    normalizeGstRates,
    resolveDefaultGstRate
} from '@/utils/gstRates';
import Select from 'react-select';

interface UQCItem {
    code: string;
    description: string;
    type?: string;
}

const INPUT_CLASS =
    'w-full border rounded-lg px-3 py-2.5 text-sm outline-none focus:border-emerald-500';

const INPUT_STYLE = {
    backgroundColor: 'var(--glass-bg)',
    borderColor: 'var(--glass-border)',
    color: 'var(--text-primary)'
} as const;

const SECTION_LIST = [
    {
        id: 'business-profile',
        title: 'Business Profile',
        description: 'Shop name, contact details and address.',
        scope: 'Shop Settings'
    },
    {
        id: 'invoice-config',
        title: 'Invoice & GST',
        description: 'GST mode, print format and GST defaults.',
        scope: 'Shop Settings'
    },
    {
        id: 'inventory-config',
        title: 'Inventory Rules',
        description: 'Common stock alert level.',
        scope: 'Shop Settings'
    },
    {
        id: 'custom-charges',
        title: 'Custom Charges',
        description: 'Reusable billing charge templates.',
        scope: 'Shop Settings'
    },
    {
        id: 'subscription-plan',
        title: 'Plan & Subscription',
        description: 'Current plan status, limits and renewal actions.',
        scope: 'Portal'
    },
    {
        id: 'sharing-config',
        title: 'Invoice Sharing',
        description: 'Email/WhatsApp channel credentials.',
        scope: 'Module Save'
    },
    {
        id: 'team-branch',
        title: 'Team & Branches',
        description: 'Manage users, branches and limits.',
        scope: 'Module Save'
    }
] as const;

type SettingsTabId = (typeof SECTION_LIST)[number]['id'];
const SHOP_LEVEL_TAB_IDS: SettingsTabId[] = [
    'business-profile',
    'invoice-config',
    'inventory-config',
    'custom-charges',
];
const ACTIVE_UNITS_SELECT_INSTANCE_ID = 'active-units-select';

function isValidTabId(value: string | null): value is SettingsTabId {
    return SECTION_LIST.some(section => section.id === value);
}

function isEmailConflictError(message: string): boolean {
    const normalized = message.toLowerCase();
    return (
        normalized.includes('email')
        && (
            normalized.includes('already in use')
            || normalized.includes('already mapped')
            || normalized.includes('already registered')
        )
    );
}

export default function SettingsPage() {
    return (
        <Suspense fallback={<div className="p-8 text-center text-gray-500">Loading settings...</div>}>
            <SettingsContent />
        </Suspense>
    );
}

function SettingsContent() {
    const { shopDetails, updateShopDetails, fetchShopDetails } = useShop();
    const { state, resetState } = useSystemState();
    const pathname = usePathname();
    const router = useRouter();
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
    const searchParams = useSearchParams();
    const [formData, setFormData] = useState(shopDetails);
    const [saved, setSaved] = useState(false);
    const [saveError, setSaveError] = useState('');
    const [activeTab, setActiveTab] = useState<SettingsTabId>('business-profile');
    const [tenantDetails, setTenantDetails] = useState<any>(null);
    const [uqcList, setUqcList] = useState<UQCItem[]>([]);
    const [limits, setLimits] = useState<{ userLimit: number; branchLimit: number; invoiceLimit: number } | null>(null);
    const [planPanelLoading, setPlanPanelLoading] = useState(false);
    const [activeUnitsMenuPortalTarget, setActiveUnitsMenuPortalTarget] = useState<HTMLElement | null>(null);

    // Sync with context on load
    useEffect(() => {
        setFormData(shopDetails);
    }, [shopDetails]);

    useEffect(() => {
        setActiveUnitsMenuPortalTarget(document.body);
    }, []);

    const [saving, setSaving] = useState(false);
    const gstRates = useMemo(
        () => normalizeGstRates(formData.gstRates),
        [formData.gstRates]
    );
    const defaultGstRate = resolveDefaultGstRate(gstRates, formData.defaultGstRate);
    const defaultGstRateSecondary = (() => {
        const parsed = normalizeGstRate(formData.defaultGstRateSecondary);
        if (parsed !== null && parsed !== defaultGstRate && gstRates.includes(parsed)) {
            return parsed;
        }
        return null;
    })();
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

    useEffect(() => {
        let isMounted = true;
        const fetchUqcList = async () => {
            try {
                const token = localStorage.getItem('token');
                const res = await fetch(`${API_URL}/master/uqc`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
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

    const profileCompletion = useMemo(() => {
        const checks = [
            formData.name,
            formData.phone,
            formData.email,
            formData.address,
            formData.stateCode,
            formData.city,
            formData.pincode,
            formData.gstin
        ];
        const completed = checks.filter(value => String(value || '').trim().length > 0).length;
        return Math.round((completed / checks.length) * 100);
    }, [
        formData.name,
        formData.phone,
        formData.email,
        formData.address,
        formData.stateCode,
        formData.city,
        formData.pincode,
        formData.gstin
    ]);
    const isShopTab = SHOP_LEVEL_TAB_IDS.includes(activeTab);
    const subscription = tenantDetails?.subscription;
    const subscriptionPlan = subscription?.plan;
    const selectedPlanName =
        subscriptionPlan?.name ||
        tenantDetails?.businessConfig?.selectedPlanName ||
        (tenantDetails?.isTrial ? 'Trial' : null);
    const requestedPlanName =
        tenantDetails?.businessConfig?.selectedPlanName &&
            tenantDetails?.businessConfig?.selectedPlanName !== subscriptionPlan?.name
            ? tenantDetails?.businessConfig?.selectedPlanName
            : null;
    const currentPlanStatus = tenantDetails?.isTrial
        ? 'TRIAL'
        : (subscription?.status || 'INACTIVE');
    const paymentStatusLabel = tenantDetails?.isTrial
        ? 'TRIAL_ACTIVE'
        : (subscription?.paymentStatus || 'PENDING');
    const expiryDate = subscription?.endDate
        ? new Date(subscription.endDate)
        : tenantDetails?.trialEndDate
            ? new Date(tenantDetails.trialEndDate)
            : null;
    const daysLeft = expiryDate
        ? Math.ceil((expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
        : null;
    const isPlanExpiringSoon = daysLeft !== null && daysLeft <= 30;
    const usage = tenantDetails?._count || {};

    useEffect(() => {
        let isMounted = true;
        const loadPlanSnapshot = async () => {
            try {
                setPlanPanelLoading(true);
                const token = localStorage.getItem('token');
                const user = JSON.parse(localStorage.getItem('user') || '{}');
                const tenantId = user?.tenantId;
                if (!token || !tenantId) return;

                const [tenantRes, limitRes] = await Promise.all([
                    fetch(`${API_URL}/tenants/${tenantId}`, {
                        headers: { Authorization: `Bearer ${token}` },
                    }),
                    fetch(`${API_URL}/subscriptions/${tenantId}/limits`, {
                        headers: { Authorization: `Bearer ${token}` },
                    }),
                ]);

                if (isMounted && tenantRes.ok) {
                    setTenantDetails(await tenantRes.json());
                }
                if (isMounted && limitRes.ok) {
                    setLimits(await limitRes.json());
                }
            } catch {
                // non-blocking: keep settings usable even if plan APIs fail
            } finally {
                if (isMounted) setPlanPanelLoading(false);
            }
        };
        loadPlanSnapshot();
        return () => {
            isMounted = false;
        };
    }, [API_URL]);

    const addCustomCharge = () => {
        const current = formData.customCharges || [];
        if (current.length >= 5) return;
        const nextIndex = current.length + 1;
        setFormData({
            ...formData,
            customCharges: [
                ...current,
                {
                    id: `custom-${Date.now()}-${nextIndex}`,
                    name: `Custom Charge ${nextIndex}`,
                    amount: '0',
                    gstRate: defaultGstRate,
                    enabled: true
                }
            ]
        });
    };

    const updateCustomCharge = (id: string, updates: Partial<CustomCharge>) => {
        setFormData({
            ...formData,
            customCharges: (formData.customCharges || []).map(charge =>
                charge.id === id ? { ...charge, ...updates } : charge
            )
        });
    };

    const removeCustomCharge = (id: string) => {
        setFormData({
            ...formData,
            customCharges: (formData.customCharges || []).filter(charge => charge.id !== id)
        });
    };

    const setDefaultGstRate = (rate: number) => {
        setFormData({
            ...formData,
            gstRates,
            defaultGstRate: resolveDefaultGstRate(gstRates, rate),
            defaultGstRateSecondary:
                formData.defaultGstRateSecondary === rate
                    ? null
                    : formData.defaultGstRateSecondary ?? null,
        });
    };

    const setDefaultGstRateSecondary = (rate: number | null) => {
        const normalizedSecondary =
            rate !== null && rate !== defaultGstRate && gstRates.includes(rate)
                ? rate
                : null;
        setFormData({
            ...formData,
            gstRates,
            defaultGstRateSecondary: normalizedSecondary,
        });
    };

    const setTab = (tabId: SettingsTabId) => {
        setActiveTab(tabId);
        const params = new URLSearchParams(searchParams.toString());
        params.set('tab', tabId);
        router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    };

    const handleSave = async () => {
        setSaveError('');
        setSaving(true);
        try {
            await updateShopDetails({
                ...formData,
                gstRates,
                defaultGstRate,
                defaultGstRateSecondary
            });
            setSaved(true);
            setTimeout(() => setSaved(false), 2000);
        } catch (error) {
            const message =
                error instanceof Error && error.message
                    ? error.message
                    : 'Unable to save shop settings right now. Please try again.';
            setSaveError(message);
            if (isEmailConflictError(message) && activeTab !== 'business-profile') {
                setTab('business-profile');
            }
        } finally {
            setSaving(false);
        }
    };

    const handleResetShopSettings = () => {
        setFormData(shopDetails);
        setSaveError('');
    };

    const emailFieldError = isEmailConflictError(saveError) ? saveError : '';

    useEffect(() => {
        const tabFromUrl = searchParams.get('tab');
        if (isValidTabId(tabFromUrl)) {
            setActiveTab(tabFromUrl);
            return;
        }
        setActiveTab('business-profile');
    }, [searchParams]);

    if (state === 'ERROR') {
        return (
            <div className="flex items-center justify-center h-full min-h-[400px]">
                <ErrorState onRetry={() => { resetState(); fetchShopDetails(); }} />
            </div>
        );
    }

    return (
        <div className="max-w-7xl mx-auto pb-8">
            <div
                className="rounded-2xl border p-5 md:p-6 admin-card-hover mb-4 md:mb-6"
                style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--card-bg)' }}
            >
                <div className="flex flex-col lg:flex-row justify-between lg:items-center gap-4">
                    <div>
                        <h1
                            className="text-responsive-2xl font-bold admin-section-title"
                            style={{ color: 'var(--primary)' }}
                        >
                            Tenant Settings
                        </h1>
                        <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
                            All settings are grouped by purpose. Edit only the section you need and save clearly.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <span
                            className="text-xs font-semibold px-3 py-1 rounded-full border"
                            style={{ borderColor: 'var(--glass-border)', color: 'var(--text-secondary)' }}
                        >
                            Profile Completion: {profileCompletion}%
                        </span>
                    </div>
                </div>
            </div>

            <div className="space-y-4">
                <GlassCard variant="fresh">
                    <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                                    Settings Tabs
                                </h2>
                                <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                                    Switch tabs to view one settings block at a time.
                                </p>
                            </div>
                            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                Selected: {SECTION_LIST.find(section => section.id === activeTab)?.title}
                            </p>
                        </div>

                        <div className="flex gap-2 overflow-x-auto pb-1">
                            {SECTION_LIST.map(section => {
                                const isActive = activeTab === section.id;
                                return (
                                    <button
                                        key={section.id}
                                        type="button"
                                        onClick={() => setTab(section.id)}
                                        className={`shrink-0 rounded-lg border px-3 py-2 text-left transition-colors ${isActive
                                            ? 'border-emerald-500 bg-emerald-50'
                                            : 'hover:border-emerald-400'
                                            }`}
                                        style={{
                                            borderColor: isActive ? '#10b981' : 'var(--glass-border)',
                                            backgroundColor: isActive ? '#ecfdf5' : 'var(--glass-bg)'
                                        }}
                                    >
                                        <p className={`text-sm font-semibold ${isActive ? 'text-emerald-700' : ''}`} style={{ color: isActive ? '#047857' : 'var(--text-primary)' }}>
                                            {section.title}
                                        </p>
                                        <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                            {section.description}
                                        </p>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </GlassCard>

                <div className="space-y-6">
                    <section id="business-profile" className={activeTab === 'business-profile' ? '' : 'hidden'}>
                        <div className="mb-3">
                            <h2 className="text-sm font-bold uppercase mb-1 ml-1" style={{ color: 'var(--text-muted)' }}>
                                Business Profile
                            </h2>
                            <p className="text-xs ml-1" style={{ color: 'var(--text-muted)' }}>
                                Basic identity and address used in invoices.
                            </p>
                        </div>
                        <GlassCard variant="fresh">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="text-sm font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                        Shop Name
                                    </label>
                                    <input
                                        value={formData.name || ''}
                                        onChange={e => setFormData({ ...formData, name: e.target.value })}
                                        className={INPUT_CLASS}
                                        style={INPUT_STYLE}
                                        placeholder="Enter business name"
                                    />
                                </div>
                                <div>
                                    <label className="text-sm font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                        Phone Number
                                    </label>
                                    <input
                                        value={formData.phone || ''}
                                        onChange={e => setFormData({ ...formData, phone: e.target.value })}
                                        className={INPUT_CLASS}
                                        style={INPUT_STYLE}
                                        placeholder="Enter phone number"
                                    />
                                </div>
                                <div className="col-span-2">
                                    <label className="text-sm font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                        Email Address
                                    </label>
                                    <input
                                        value={formData.email || ''}
                                        onChange={e => setFormData({ ...formData, email: e.target.value })}
                                        className={`${INPUT_CLASS} ${emailFieldError ? 'border-red-500 focus:border-red-500' : ''}`}
                                        style={INPUT_STYLE}
                                        placeholder="billing@business.com"
                                    />
                                    {emailFieldError && (
                                        <p className="mt-1 text-xs text-red-500">
                                            {emailFieldError}
                                        </p>
                                    )}
                                </div>
                                <div className="col-span-2">
                                    <label className="text-sm font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                        Address (Street)
                                    </label>
                                    <textarea
                                        value={formData.address || ''}
                                        onChange={e => setFormData({ ...formData, address: e.target.value })}
                                        className={`${INPUT_CLASS} h-20`}
                                        style={INPUT_STYLE}
                                        placeholder="Door no, street, landmark"
                                    />
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 col-span-2">
                                    <div>
                                        <label className="text-sm font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                            State
                                        </label>
                                        <input
                                            value={formData.state || ''}
                                            onChange={e => setFormData({ ...formData, state: e.target.value })}
                                            className={INPUT_CLASS}
                                            style={INPUT_STYLE}
                                            placeholder="Enter precise state"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-sm font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                            City
                                        </label>
                                        <input
                                            value={formData.city || ''}
                                            onChange={e => setFormData({ ...formData, city: e.target.value })}
                                            className={INPUT_CLASS}
                                            style={INPUT_STYLE}
                                            placeholder="Enter city"
                                        />
                                    </div>
                                    <div className="sm:col-span-2 md:col-span-1">
                                        <label className="text-sm font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                            Pincode
                                        </label>
                                        <input
                                            value={formData.pincode || ''}
                                            onChange={e => setFormData({ ...formData, pincode: e.target.value })}
                                            className={INPUT_CLASS}
                                            style={INPUT_STYLE}
                                            placeholder="6 digit pincode"
                                        />
                                    </div>
                                </div>
                            </div>
                        </GlassCard>

                        <div className="mt-8 mb-3">
                            <h2 className="text-sm font-bold uppercase mb-1 ml-1" style={{ color: 'var(--text-muted)' }}>
                                Bank Details
                            </h2>
                            <p className="text-xs ml-1" style={{ color: 'var(--text-muted)' }}>
                                Important for invoicing and payment collection.
                            </p>
                        </div>
                        <GlassCard variant="fresh">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="text-sm font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                        Bank Name
                                    </label>
                                    <input
                                        value={formData.bankDetails?.bankName || ''}
                                        onChange={e => setFormData({ ...formData, bankDetails: { ...formData.bankDetails, bankName: e.target.value } as any })}
                                        className={INPUT_CLASS}
                                        style={INPUT_STYLE}
                                        placeholder="e.g. State Bank of India"
                                    />
                                </div>
                                <div>
                                    <label className="text-sm font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                        Account Number
                                    </label>
                                    <input
                                        value={formData.bankDetails?.accountNumber || ''}
                                        onChange={e => setFormData({ ...formData, bankDetails: { ...formData.bankDetails, accountNumber: e.target.value } as any })}
                                        className={INPUT_CLASS}
                                        style={INPUT_STYLE}
                                        placeholder="Enter account number"
                                    />
                                </div>
                                <div>
                                    <label className="text-sm font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                        IFSC Code
                                    </label>
                                    <input
                                        value={formData.bankDetails?.ifscCode || ''}
                                        onChange={e => setFormData({ ...formData, bankDetails: { ...formData.bankDetails, ifscCode: e.target.value.toUpperCase() } as any })}
                                        className={INPUT_CLASS}
                                        style={INPUT_STYLE}
                                        placeholder="ABCD0123456"
                                    />
                                </div>
                                <div>
                                    <label className="text-sm font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                        Branch Name
                                    </label>
                                    <input
                                        value={formData.bankDetails?.branchName || ''}
                                        onChange={e => setFormData({ ...formData, bankDetails: { ...formData.bankDetails, branchName: e.target.value } as any })}
                                        className={INPUT_CLASS}
                                        style={INPUT_STYLE}
                                        placeholder="e.g. Main Branch"
                                    />
                                </div>
                            </div>
                        </GlassCard>
                    </section>

                    <section id="invoice-config" className={activeTab === 'invoice-config' ? '' : 'hidden'}>
                        <div className="mb-3">
                            <h2 className="text-sm font-bold uppercase mb-1 ml-1" style={{ color: 'var(--text-muted)' }}>
                                Invoice & GST
                            </h2>
                            <p className="text-xs ml-1" style={{ color: 'var(--text-muted)' }}>
                                Controls tax behavior and invoice output format.
                            </p>
                        </div>
                        <GlassCard variant="fresh">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="text-sm font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                        GSTIN
                                    </label>
                                    <input
                                        value={formData.gstin || ''}
                                        onChange={e => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
                                        className={INPUT_CLASS}
                                        style={INPUT_STYLE}
                                        placeholder="15 character GSTIN"
                                    />
                                </div>
                                <div>
                                    <label className="text-sm font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                        Print Format
                                    </label>
                                    <select
                                        value={formData.paperSize || 'thermal'}
                                        onChange={e => setFormData({ ...formData, paperSize: e.target.value as 'thermal' | 'a4' | 'a5' })}
                                        className={INPUT_CLASS}
                                        style={INPUT_STYLE}
                                    >
                                        <option value="thermal">Thermal (3 inch)</option>
                                        <option value="a4">A4 Invoice</option>
                                        <option value="a5">A5 Invoice</option>
                                    </select>
                                </div>
                            </div>
                            <div
                                className="col-span-2 rounded-lg border p-4 space-y-3"
                                style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg)' }}
                            >
                                <div>
                                    <label className="text-sm font-medium block mb-2" style={{ color: 'var(--text-secondary)' }}>
                                        GST Calculation Mode
                                    </label>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <button
                                            type="button"
                                            onClick={() => setFormData({ ...formData, gstMode: 'exclusive' })}
                                            className={`py-3 px-4 rounded-lg border-2 transition-all ${formData.gstMode === 'exclusive'
                                                ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                                                : 'border-gray-200 bg-white text-gray-600'
                                                }`}
                                        >
                                            <div className="font-bold text-sm">Exclusive</div>
                                            <div className="text-xs mt-1 opacity-75">Tax is added on top of unit price</div>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setFormData({ ...formData, gstMode: 'inclusive' })}
                                            className={`py-3 px-4 rounded-lg border-2 transition-all ${formData.gstMode === 'inclusive'
                                                ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                                                : 'border-gray-200 bg-white text-gray-600'
                                                }`}
                                        >
                                            <div className="font-bold text-sm">Inclusive</div>
                                            <div className="text-xs mt-1 opacity-75">Tax is already included in unit price</div>
                                        </button>
                                    </div>
                                    <p className="text-xs mt-2 text-gray-500">
                                        {formData.gstMode === 'exclusive'
                                            ? 'Example: base ₹100 + GST 18% = total ₹118'
                                            : 'Example: total ₹118 includes base ₹100 + GST ₹18'}
                                    </p>
                                </div>
                            </div>

                            <div
                                className="col-span-2 rounded-lg border p-4 space-y-3"
                                style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg)' }}
                            >
                                <div>
                                    <label className="text-sm font-medium block" style={{ color: 'var(--text-secondary)' }}>
                                        GST Rate Master (Admin Controlled)
                                    </label>
                                    <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                        You can only pick defaults from admin-maintained GST rates.
                                    </p>
                                </div>

                                <div className="flex flex-wrap gap-2">
                                    {gstRates.length > 0 ? (
                                        gstRates.map(rate => (
                                            <div
                                                key={rate}
                                                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border"
                                                style={{
                                                    borderColor: 'var(--glass-border)',
                                                    color: 'var(--text-primary)',
                                                    backgroundColor: 'var(--card-bg)'
                                                }}
                                            >
                                                <span>{rate}%</span>
                                            </div>
                                        ))
                                    ) : (
                                        <span className="text-xs text-amber-500">
                                            GST rates not available yet. Contact admin.
                                        </span>
                                    )}
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                            Primary Default GST Rate (Optional)
                                        </label>
                                        <select
                                            value={defaultGstRate}
                                            onChange={e => setDefaultGstRate(Number(e.target.value))}
                                            className="w-full border rounded px-3 py-2 text-sm outline-none"
                                            style={{
                                                backgroundColor: 'var(--card-bg)',
                                                borderColor: 'var(--glass-border)',
                                                color: 'var(--text-primary)'
                                            }}
                                            disabled={gstRates.length === 0}
                                        >
                                            {gstRates.map(rate => (
                                                <option key={rate} value={rate}>
                                                    {rate}%
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                            Secondary Default GST Rate (Optional)
                                        </label>
                                        <select
                                            value={defaultGstRateSecondary ?? ''}
                                            onChange={e => setDefaultGstRateSecondary(e.target.value === '' ? null : Number(e.target.value))}
                                            className="w-full border rounded px-3 py-2 text-sm outline-none"
                                            style={{
                                                backgroundColor: 'var(--card-bg)',
                                                borderColor: 'var(--glass-border)',
                                                color: 'var(--text-primary)'
                                            }}
                                            disabled={gstRates.length === 0}
                                        >
                                            <option value="">None</option>
                                            {gstRates
                                                .filter(rate => rate !== defaultGstRate)
                                                .map(rate => (
                                                    <option key={rate} value={rate}>
                                                        {rate}%
                                                    </option>
                                                ))}
                                        </select>
                                    </div>
                                </div>

                                <div
                                    className="col-span-2 rounded-lg border p-4 space-y-3"
                                    style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg)' }}
                                >
                                    <div>
                                        <label className="text-sm font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                            Active Units (UQC)
                                        </label>
                                        <p className="text-[11px] mb-3" style={{ color: 'var(--text-muted)' }}>
                                            Select the standard units your business uses for products/services. These will appear in billing dropdowns.
                                        </p>
                                        <Select
                                            isMulti
                                            name="activeUnits"
                                            instanceId={ACTIVE_UNITS_SELECT_INSTANCE_ID}
                                            inputId={`${ACTIVE_UNITS_SELECT_INSTANCE_ID}-input`}
                                            menuPlacement="top"
                                            menuPosition="fixed"
                                            menuPortalTarget={activeUnitsMenuPortalTarget ?? undefined}
                                            maxMenuHeight={220}
                                            options={uqcList.map(item => ({
                                                label: `${item.code} - ${item.description}`,
                                                value: item.code
                                            }))}
                                            value={(formData.activeUnits || []).map(code => ({
                                                label: uqcList.find(u => u.code === code)?.description
                                                    ? `${code} - ${uqcList.find(u => u.code === code)?.description}`
                                                    : code,
                                                value: code
                                            }))}
                                            onChange={(selected) => {
                                                const newUnits = selected.map(s => s.value);
                                                setFormData({
                                                    ...formData,
                                                    activeUnits: newUnits,
                                                    // Reset default unit if it's no longer in the active list
                                                    defaultUnit: formData.defaultUnit && newUnits.includes(formData.defaultUnit)
                                                        ? formData.defaultUnit
                                                        : (newUnits.length > 0 ? newUnits[0] : '')
                                                });
                                            }}
                                            className="react-select-container"
                                            classNamePrefix="react-select"
                                            placeholder="Search and select units..."
                                            styles={{
                                                control: (base) => ({
                                                    ...base,
                                                    backgroundColor: 'var(--card-bg)',
                                                    borderColor: 'var(--glass-border)',
                                                    color: 'var(--text-primary)',
                                                    minHeight: '42px'
                                                }),
                                                menu: (base) => ({
                                                    ...base,
                                                    backgroundColor: 'var(--card-bg)',
                                                    zIndex: 9999
                                                }),
                                                menuPortal: (base) => ({
                                                    ...base,
                                                    zIndex: 9999
                                                }),
                                                option: (base, state) => ({
                                                    ...base,
                                                    backgroundColor: state.isFocused ? 'var(--glass-bg)' : 'transparent',
                                                    color: 'var(--text-primary)',
                                                    cursor: 'pointer'
                                                }),
                                                multiValue: (base) => ({
                                                    ...base,
                                                    backgroundColor: 'var(--glass-bg)',
                                                    border: '1px solid var(--glass-border)',
                                                    borderRadius: '4px'
                                                }),
                                                multiValueLabel: (base) => ({
                                                    ...base,
                                                    color: 'var(--text-primary)'
                                                })
                                            }}
                                        />
                                    </div>

                                    {formData.activeUnits && formData.activeUnits.length > 0 && (
                                        <div className="mt-4">
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                Default Unit for New Items
                                            </label>
                                            <select
                                                value={formData.defaultUnit || ''}
                                                onChange={e => setFormData({ ...formData, defaultUnit: e.target.value })}
                                                className="w-full md:w-1/2 border rounded px-3 py-2 text-sm outline-none"
                                                style={{
                                                    backgroundColor: 'var(--card-bg)',
                                                    borderColor: 'var(--glass-border)',
                                                    color: 'var(--text-primary)'
                                                }}
                                            >
                                                {formData.activeUnits.map(unit => {
                                                    const desc = uqcList.find(u => u.code === unit)?.description;
                                                    return (
                                                        <option key={unit} value={unit}>
                                                            {unit} {desc ? `- ${desc}` : ''}
                                                        </option>
                                                    );
                                                })}
                                            </select>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </GlassCard>
                    </section>

                    <section id="inventory-config" className={activeTab === 'inventory-config' ? '' : 'hidden'}>
                        <div className="mb-3">
                            <h2 className="text-sm font-bold uppercase mb-1 ml-1" style={{ color: 'var(--text-muted)' }}>
                                Inventory Rules
                            </h2>
                            <p className="text-xs ml-1" style={{ color: 'var(--text-muted)' }}>
                                Set a common low stock threshold used as default for items.
                            </p>
                        </div>
                        <GlassCard variant="fresh">
                            <div className="space-y-5">
                                <div className="max-w-md">
                                    <label className="text-sm font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                        Common Low Stock Alert
                                    </label>
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="number"
                                            min="0"
                                            value={formData.lowStockThreshold || ''}
                                            onChange={e => setFormData({ ...formData, lowStockThreshold: e.target.value })}
                                            className={INPUT_CLASS}
                                            style={INPUT_STYLE}
                                            placeholder="10"
                                        />
                                        <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                                            Units
                                        </span>
                                    </div>
                                    <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                                        This applies when item-level threshold is not set.
                                    </p>
                                </div>
                                <div
                                    className="rounded-lg border p-4 max-w-2xl"
                                    style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg)' }}
                                >
                                    <div className="flex items-start justify-between gap-4">
                                        <div>
                                            <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                                                Block Negative Stock
                                            </p>
                                            <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                                                Invoices are always blocked when stock is insufficient. Turn this on only if tenant admin should be allowed to override with a mandatory reason.
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setFormData({
                                                    ...formData,
                                                    allowNegativeStock: !formData.allowNegativeStock
                                                })
                                            }
                                            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${formData.allowNegativeStock
                                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                }`}
                                        >
                                            {formData.allowNegativeStock ? 'Override Enabled' : 'Strict Block'}
                                        </button>
                                    </div>
                                </div>
                                <div
                                    className="rounded-lg border p-4 max-w-2xl"
                                    style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg)' }}
                                >
                                    <div className="flex items-start justify-between gap-4">
                                        <div>
                                            <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                                                Quantity Type
                                            </p>
                                            <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                                                Choose whether billing quantity can include decimals (e.g. KG/Ltr) or only whole numbers.
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setFormData({
                                                    ...formData,
                                                    allowDecimalQty: !formData.allowDecimalQty
                                                })
                                            }
                                            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${formData.allowDecimalQty
                                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                : 'bg-blue-50 text-blue-700 border-blue-200'
                                                }`}
                                        >
                                            {formData.allowDecimalQty ? 'Decimal Allowed' : 'Whole Numbers Only'}
                                        </button>
                                    </div>
                                </div>
                                <div className="max-w-md">
                                    <label className="text-sm font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                        Invoice Profit Costing Method
                                    </label>
                                    <select
                                        value={formData.inventoryCostingMethod || 'MOVING_AVERAGE'}
                                        onChange={e =>
                                            setFormData({
                                                ...formData,
                                                inventoryCostingMethod: (
                                                    ['MOVING_AVERAGE', 'STANDARD_COST', 'FIFO', 'FEFO', 'BATCH_LOT'].includes(e.target.value)
                                                        ? e.target.value
                                                        : 'MOVING_AVERAGE'
                                                ) as 'MOVING_AVERAGE' | 'STANDARD_COST' | 'FIFO' | 'FEFO' | 'BATCH_LOT',
                                            })
                                        }
                                        className="w-full border rounded px-3 py-2 text-sm outline-none"
                                        style={{
                                            backgroundColor: 'var(--card-bg)',
                                            borderColor: 'var(--glass-border)',
                                            color: 'var(--text-primary)'
                                        }}
                                    >
                                        <option value="MOVING_AVERAGE">Moving Average (recommended)</option>
                                        <option value="STANDARD_COST">Standard Cost</option>
                                        <option value="FIFO">FIFO (First In First Out)</option>
                                        <option value="FEFO">FEFO (First Expiry First Out)</option>
                                        <option value="BATCH_LOT">Batch / Lot Priority</option>
                                    </select>
                                    <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                                        FIFO/FEFO/Batch-Lot use purchase stock layers for costing. If stock layers are insufficient, system falls back to moving average/latest purchase cost.
                                    </p>
                                </div>
                            </div>
                        </GlassCard>
                    </section>

                    <section id="custom-charges" className={activeTab === 'custom-charges' ? '' : 'hidden'}>
                        <div className="mb-3">
                            <h2 className="text-sm font-bold uppercase mb-1 ml-1" style={{ color: 'var(--text-muted)' }}>
                                Custom Charges
                            </h2>
                            <p className="text-xs ml-1" style={{ color: 'var(--text-muted)' }}>
                                Add reusable charge templates shown during invoice billing.
                            </p>
                        </div>
                        <GlassCard variant="fresh">
                            <div className="space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                        Up to 5 templates can be created. Billing will allow selecting up to 3.
                                    </p>
                                    <Button
                                        variant="ghost"
                                        onClick={addCustomCharge}
                                        disabled={(formData.customCharges || []).length >= 5}
                                        className="text-xs px-3 py-2 border border-[var(--glass-border)]"
                                    >
                                        + Add Charge
                                    </Button>
                                </div>

                                {(formData.customCharges || []).length === 0 ? (
                                    <div
                                        className="text-xs py-4 text-center rounded-lg border border-dashed"
                                        style={{ color: 'var(--text-muted)', borderColor: 'var(--glass-border)' }}
                                    >
                                        No custom charges configured.
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {(formData.customCharges || []).map((charge, index) => (
                                            <div
                                                key={charge.id}
                                                className="rounded-lg border p-3"
                                                style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg)' }}
                                            >
                                                <div className="flex items-center justify-between mb-2">
                                                    <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                                                        Charge #{index + 1}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => removeCustomCharge(charge.id)}
                                                        className="text-xs font-bold text-red-500 hover:underline"
                                                    >
                                                        Delete
                                                    </button>
                                                </div>
                                                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                                                    <div className="md:col-span-4">
                                                        <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                            Name
                                                        </label>
                                                        <input
                                                            value={charge.name}
                                                            onChange={e => updateCustomCharge(charge.id, { name: e.target.value })}
                                                            className="w-full border rounded px-3 py-2 text-sm outline-none"
                                                            style={{
                                                                backgroundColor: 'var(--card-bg)',
                                                                borderColor: 'var(--glass-border)',
                                                                color: 'var(--text-primary)'
                                                            }}
                                                            placeholder={`Custom Charge ${index + 1}`}
                                                        />
                                                    </div>
                                                    <div className="md:col-span-2">
                                                        <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                            Amount
                                                        </label>
                                                        <input
                                                            type="number"
                                                            min="0"
                                                            step="0.01"
                                                            value={charge.amount}
                                                            onChange={e => updateCustomCharge(charge.id, { amount: e.target.value })}
                                                            className="w-full border rounded px-3 py-2 text-sm outline-none"
                                                            style={{
                                                                backgroundColor: 'var(--card-bg)',
                                                                borderColor: 'var(--glass-border)',
                                                                color: 'var(--text-primary)'
                                                            }}
                                                            placeholder="0.00"
                                                        />
                                                    </div>
                                                    <div className="md:col-span-2">
                                                        <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                            GST %
                                                        </label>
                                                        <select
                                                            value={charge.gstRate}
                                                            onChange={e => updateCustomCharge(charge.id, { gstRate: Number(e.target.value) })}
                                                            className="w-full border rounded px-3 py-2 text-sm outline-none"
                                                            style={{
                                                                backgroundColor: 'var(--card-bg)',
                                                                borderColor: 'var(--glass-border)',
                                                                color: 'var(--text-primary)'
                                                            }}
                                                        >
                                                            {buildGstRateOptions(gstRates, charge.gstRate).map(rate => (
                                                                <option key={rate} value={rate}>
                                                                    {rate}%
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                    <div className="md:col-span-4 flex items-end">
                                                        <label className="flex items-center gap-2 text-xs font-medium pb-2" style={{ color: 'var(--text-secondary)' }}>
                                                            <input
                                                                type="checkbox"
                                                                checked={charge.enabled}
                                                                onChange={e => updateCustomCharge(charge.id, { enabled: e.target.checked })}
                                                            />
                                                            Enabled for billing
                                                        </label>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </GlassCard>
                    </section>

                    <section id="subscription-plan" className={activeTab === 'subscription-plan' ? '' : 'hidden'}>
                        <div className="mb-3">
                            <h2 className="text-sm font-bold uppercase mb-1 ml-1" style={{ color: 'var(--text-muted)' }}>
                                Plan & Subscription
                            </h2>
                            <p className="text-xs ml-1" style={{ color: 'var(--text-muted)' }}>
                                Full plan snapshot moved from dashboard to keep dashboard focused on business KPIs.
                            </p>
                        </div>
                        <GlassCard variant="fresh">
                            {planPanelLoading ? (
                                <div className="py-8 text-center">
                                    <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                                        Loading subscription details...
                                    </p>
                                </div>
                            ) : !tenantDetails ? (
                                <div className="py-8 text-center">
                                    <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                                        Unable to load subscription details right now.
                                    </p>
                                    <Button
                                        variant="ghost"
                                        onClick={() => router.push('/portal/subscription')}
                                        className="mt-3 border border-[var(--glass-border)]"
                                    >
                                        Open Subscription
                                    </Button>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                                        <div>
                                            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                                                Current Plan
                                            </p>
                                            <h3 className="text-xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
                                                {selectedPlanName || 'No Plan'} • {currentPlanStatus}
                                            </h3>
                                            <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
                                                Payment: {paymentStatusLabel}
                                                {expiryDate ? ` • Expires ${expiryDate.toLocaleDateString('en-IN')}` : ''}
                                                {daysLeft !== null ? ` • ${daysLeft} day(s) left` : ''}
                                            </p>
                                            {requestedPlanName && (
                                                <p className="text-xs text-amber-600 mt-1">
                                                    Requested plan: {requestedPlanName} (not active yet)
                                                </p>
                                            )}
                                            {isPlanExpiringSoon && (
                                                <p className="text-xs text-rose-500 font-semibold mt-1">
                                                    Renewal due soon. Complete upgrade/renewal before expiry.
                                                </p>
                                            )}
                                        </div>
                                        <Button variant="secondary" onClick={() => router.push('/portal/subscription')}>
                                            Upgrade / Renew
                                        </Button>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                        <div className="rounded-lg border border-[var(--glass-border)] p-3">
                                            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Users</p>
                                            <p className="text-sm font-semibold mt-1" style={{ color: 'var(--text-primary)' }}>
                                                {usage.users || 0} / {limits?.userLimit ?? '-'}
                                            </p>
                                        </div>
                                        <div className="rounded-lg border border-[var(--glass-border)] p-3">
                                            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Branches</p>
                                            <p className="text-sm font-semibold mt-1" style={{ color: 'var(--text-primary)' }}>
                                                {usage.branches || 0} / {limits?.branchLimit ?? '-'}
                                            </p>
                                        </div>
                                        <div className="rounded-lg border border-[var(--glass-border)] p-3">
                                            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Invoices</p>
                                            <p className="text-sm font-semibold mt-1" style={{ color: 'var(--text-primary)' }}>
                                                {usage.invoices || 0} / {limits?.invoiceLimit ?? '-'}
                                            </p>
                                        </div>
                                    </div>

                                    <div
                                        className="rounded-lg border p-3 flex flex-col md:flex-row md:items-center md:justify-between gap-3"
                                        style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg)' }}
                                    >
                                        <div>
                                            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                                                Plan & Feature Details
                                            </p>
                                            <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                                                Full feature matrix and add-ons are available in the Subscription page.
                                            </p>
                                        </div>
                                        <Button variant="ghost" onClick={() => router.push('/portal/subscription')}>
                                            View Plan Features
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </GlassCard>
                    </section>

                    <section id="sharing-config" className={`${activeTab === 'sharing-config' ? '' : 'hidden'} space-y-2`}>
                        <div className="rounded-lg border px-3 py-2 text-xs" style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg)', color: 'var(--text-muted)' }}>
                            This module has its own save button: <span className="font-semibold">Save Sharing Config</span>.
                        </div>
                        <TenantMessagingConfigManager />
                    </section>

                    <section id="team-branch" className={`${activeTab === 'team-branch' ? '' : 'hidden'} space-y-2`}>
                        <div className="rounded-lg border px-3 py-2 text-xs" style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg)', color: 'var(--text-muted)' }}>
                            Branch and user actions are saved immediately from this module.
                        </div>
                        <TenantAccountsManager />
                    </section>
                </div>
            </div>

            <div className="mt-6">
                {isShopTab ? (
                    <GlassCard variant="fresh">
                        <div className="space-y-3">
                            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                Save changes for this tab using the actions below.
                            </p>
                            {saveError && !emailFieldError && (
                                <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-500">
                                    {saveError}
                                </div>
                            )}
                            {saved && (
                                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-600 font-bold animate-fade-in flex items-center gap-2">
                                    <span>✓</span> Saved successfully
                                </div>
                            )}
                            {hasShopLevelChanges && !saved && (
                                <div
                                    className="rounded-lg border px-3 py-2 text-xs"
                                    style={{
                                        borderColor: 'rgba(16,185,129,0.35)',
                                        backgroundColor: 'rgba(16,185,129,0.08)',
                                        color: 'var(--text-secondary)'
                                    }}
                                >
                                    You have unsaved changes in shop settings.
                                </div>
                            )}
                            <div className="flex flex-col sm:flex-row gap-2 sm:justify-end">
                                <Button
                                    variant="ghost"
                                    onClick={handleResetShopSettings}
                                    disabled={!hasShopLevelChanges || saving}
                                    className="border border-[var(--glass-border)]"
                                >
                                    Reset
                                </Button>
                                <Button
                                    variant="fresh"
                                    onClick={handleSave}
                                    disabled={saving || !hasShopLevelChanges}
                                    className={`${saving ? 'opacity-70 cursor-not-allowed' : ''} bg-emerald-600 hover:bg-emerald-700 text-white`}
                                >
                                    {saving ? 'Saving...' : 'Save'}
                                </Button>
                            </div>
                        </div>
                    </GlassCard>
                ) : (
                    <GlassCard variant="fresh">
                        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                            This tab has its own save/action buttons inside the section card.
                        </p>
                    </GlassCard>
                )}
            </div>
        </div >
    );
}
