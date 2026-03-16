'use client';

import { useEffect, useMemo, useState } from 'react';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';

type PlanCode = 'TRIAL' | 'STARTER' | 'STANDARD' | 'PREMIUM';

type Plan = {
    id: string;
    name: string;
    description?: string;
    isActive?: boolean;
    config?: any;
    userLimit?: number;
    branchLimit?: number;
    invoiceLimit?: number;
    yearlyPrice?: number;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

const PLAN_ORDER: Record<string, number> = {
    TRIAL: 0,
    STARTER: 1,
    STANDARD: 2,
    PREMIUM: 3,
};

const MODULE_ROWS = [
    { key: 'contacts', label: 'Contacts', supportsBulk: true },
    { key: 'inventory', label: 'Inventory', supportsBulk: true },
    { key: 'purchases', label: 'Purchases', supportsBulk: false },
    { key: 'expenses', label: 'Expenses', supportsBulk: false },
    { key: 'reports', label: 'Reports', supportsBulk: false },
    { key: 'billing', label: 'Billing', supportsBulk: false },
];

const DEFAULT_TERMS = [
    { years: 1, discountPercent: 0 },
    { years: 2, discountPercent: 10 },
    { years: 3, discountPercent: 18 },
];

const UNLIMITED_LIMIT = 999999;

const LIMIT_FIELDS = [
    { key: 'users', label: 'User Limit', min: 1 },
    { key: 'branches', label: 'Branch Limit', min: 1 },
    { key: 'invoicesPerYear', label: 'Invoices / Year', min: 1 },
    { key: 'products', label: 'Products Limit', min: 0 },
    { key: 'customers', label: 'Customers Limit', min: 0 },
    { key: 'suppliers', label: 'Suppliers Limit', min: 0 },
    { key: 'importRows', label: 'Import Rows Limit', min: 0 },
    { key: 'exportRows', label: 'Export Rows Limit', min: 0 },
] as const;

const getUnlimitedKey = (key: string) => `${key}Unlimited`;
const isLimitUnlimited = (limits: any, key: string) =>
    Boolean(limits?.[getUnlimitedKey(key)]) || toNumber(limits?.[key], 0) >= UNLIMITED_LIMIT;
const displayLimit = (limits: any, key: string) =>
    isLimitUnlimited(limits, key) ? 'Unlimited' : toNumber(limits?.[key], 0);

const toNumber = (value: unknown, fallback = 0) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
};

const sanitizeWholeNumberInput = (value: string) => {
    const digits = String(value || '').replace(/[^\d]/g, '');
    if (!digits) return '';
    return String(Number(digits));
};

const finalizeWholeNumber = (
    value: unknown,
    options?: { min?: number; max?: number; fallback?: number },
) => {
    const min = options?.min ?? 0;
    const fallback = options?.fallback ?? min;
    const max = options?.max;
    const parsed = Number(value);
    let next = Number.isFinite(parsed) ? Math.floor(parsed) : fallback;
    if (next < min) next = min;
    if (typeof max === 'number' && next > max) next = max;
    return next;
};

const normalizeCode = (plan: Plan): string => {
    const fromConfig = String(plan?.config?.code || '').trim().toUpperCase();
    if (fromConfig) return fromConfig;
    const name = String(plan?.name || '').trim().toUpperCase();
    if (name.includes('TRIAL')) return 'TRIAL';
    if (name.includes('STARTER')) return 'STARTER';
    if (name.includes('STANDARD')) return 'STANDARD';
    if (name.includes('PREMIUM')) return 'PREMIUM';
    return name || 'UNKNOWN';
};

const getDefaultConfig = (code: PlanCode) => {
    if (code === 'TRIAL') {
        return {
            code,
            modules: {
                contacts: { basic: true, advanced: false, bulk: false },
                inventory: { basic: true, advanced: false, bulk: false },
                purchases: { basic: true, advanced: false },
                expenses: { basic: true, advanced: false },
                reports: { basic: true, advanced: false },
                billing: { basic: true, advanced: false },
                einvoice: { enabled: false, advanced: false, monthlyLimit: 0 },
                eway: { enabled: false, advanced: false, monthlyLimit: 0 },
            },
            limits: {
                users: 1,
                branches: 1,
                invoicesPerYear: 100,
                products: 500,
                customers: 500,
                suppliers: 500,
                importRows: 0,
                exportRows: 0,
            },
            pricing: {
                yearlyBasePrice: 0,
                currency: 'INR',
                monthlyEnabled: false,
                terms: [...DEFAULT_TERMS],
            },
        };
    }
    if (code === 'STARTER') {
        return {
            code,
            modules: {
                contacts: { basic: true, advanced: false, bulk: false },
                inventory: { basic: true, advanced: false, bulk: false },
                purchases: { basic: true, advanced: false },
                expenses: { basic: true, advanced: false },
                reports: { basic: true, advanced: false },
                billing: { basic: true, advanced: false },
                einvoice: { enabled: false, advanced: false, monthlyLimit: 0 },
                eway: { enabled: false, advanced: false, monthlyLimit: 0 },
            },
            limits: {
                users: 2,
                branches: 1,
                invoicesPerYear: 1200,
                products: 1000,
                customers: 1000,
                suppliers: 1000,
                importRows: 0,
                exportRows: 1000,
            },
            pricing: {
                yearlyBasePrice: 4999,
                currency: 'INR',
                monthlyEnabled: false,
                terms: [...DEFAULT_TERMS],
            },
        };
    }

    if (code === 'STANDARD') {
        return {
            code,
            modules: {
                contacts: { basic: true, advanced: true, bulk: true },
                inventory: { basic: true, advanced: true, bulk: true },
                purchases: { basic: true, advanced: true },
                expenses: { basic: true, advanced: true },
                reports: { basic: true, advanced: true },
                billing: { basic: true, advanced: true },
                einvoice: { enabled: true, advanced: false, monthlyLimit: 100 },
                eway: { enabled: true, advanced: false, monthlyLimit: 150 },
            },
            limits: {
                users: 5,
                branches: 2,
                invoicesPerYear: 6000,
                products: 10000,
                customers: 10000,
                suppliers: 10000,
                importRows: 5000,
                exportRows: 5000,
            },
            pricing: {
                yearlyBasePrice: 9999,
                currency: 'INR',
                monthlyEnabled: false,
                terms: [...DEFAULT_TERMS],
            },
        };
    }

    return {
        code,
        modules: {
            contacts: { basic: true, advanced: true, bulk: true },
            inventory: { basic: true, advanced: true, bulk: true },
            purchases: { basic: true, advanced: true },
            expenses: { basic: true, advanced: true },
            reports: { basic: true, advanced: true },
            billing: { basic: true, advanced: true },
            einvoice: { enabled: true, advanced: true, monthlyLimit: 2000 },
            eway: { enabled: true, advanced: true, monthlyLimit: 2500 },
        },
        limits: {
            users: 15,
            branches: 5,
            invoicesPerYear: 25000,
            products: 50000,
            customers: 50000,
            suppliers: 50000,
            importRows: 20000,
            exportRows: 20000,
        },
        pricing: {
            yearlyBasePrice: 19999,
            currency: 'INR',
            monthlyEnabled: false,
            terms: [...DEFAULT_TERMS],
        },
    };
};

const normalizeConfig = (plan: Plan | null) => {
    if (!plan) return null;
    const code = normalizeCode(plan) as PlanCode;
    const isKnownCode = (['TRIAL', 'STARTER', 'STANDARD', 'PREMIUM'] as PlanCode[]).includes(code);
    const defaults = getDefaultConfig(isKnownCode ? code : 'STARTER');
    const config = plan.config || {};
    const rawLimits = config?.limits || {};

    const terms = Array.isArray(config?.pricing?.terms)
        ? config.pricing.terms
            .map((row: any) => ({
                years: Math.max(1, Math.floor(toNumber(row?.years, 1))),
                discountPercent: Math.max(0, Math.min(100, toNumber(row?.discountPercent, 0))),
            }))
            .sort((a: any, b: any) => a.years - b.years)
        : defaults.pricing.terms;

    const usersRaw = toNumber(rawLimits?.users, toNumber(plan.userLimit, defaults.limits.users));
    const branchesRaw = toNumber(rawLimits?.branches, toNumber(plan.branchLimit, defaults.limits.branches));
    const invoicesRaw = toNumber(rawLimits?.invoicesPerYear, toNumber(plan.invoiceLimit, defaults.limits.invoicesPerYear));
    const productsRaw = toNumber(rawLimits?.products, defaults.limits.products);
    const customersRaw = toNumber(rawLimits?.customers, defaults.limits.customers);
    const suppliersRaw = toNumber(rawLimits?.suppliers, defaults.limits.suppliers);
    const importRowsRaw = toNumber(rawLimits?.importRows, defaults.limits.importRows);
    const exportRowsRaw = toNumber(rawLimits?.exportRows, defaults.limits.exportRows);

    const usersUnlimited = Boolean(rawLimits?.usersUnlimited) || usersRaw >= UNLIMITED_LIMIT;
    const branchesUnlimited = Boolean(rawLimits?.branchesUnlimited) || branchesRaw >= UNLIMITED_LIMIT;
    const invoicesUnlimited = Boolean(rawLimits?.invoicesPerYearUnlimited) || invoicesRaw >= UNLIMITED_LIMIT;
    const productsUnlimited = Boolean(rawLimits?.productsUnlimited) || productsRaw >= UNLIMITED_LIMIT;
    const customersUnlimited = Boolean(rawLimits?.customersUnlimited) || customersRaw >= UNLIMITED_LIMIT;
    const suppliersUnlimited = Boolean(rawLimits?.suppliersUnlimited) || suppliersRaw >= UNLIMITED_LIMIT;
    const importRowsUnlimited = Boolean(rawLimits?.importRowsUnlimited) || importRowsRaw >= UNLIMITED_LIMIT;
    const exportRowsUnlimited = Boolean(rawLimits?.exportRowsUnlimited) || exportRowsRaw >= UNLIMITED_LIMIT;

    return {
        code,
        modules: {
            ...defaults.modules,
            ...(config.modules || {}),
            einvoice: {
                ...defaults.modules.einvoice,
                ...(config.modules?.einvoice || {}),
            },
            eway: {
                ...defaults.modules.eway,
                ...(config.modules?.eway || {}),
            },
        },
        limits: {
            ...defaults.limits,
            users: usersUnlimited ? UNLIMITED_LIMIT : usersRaw,
            usersUnlimited,
            branches: branchesUnlimited ? UNLIMITED_LIMIT : branchesRaw,
            branchesUnlimited,
            invoicesPerYear: invoicesUnlimited ? UNLIMITED_LIMIT : invoicesRaw,
            invoicesPerYearUnlimited: invoicesUnlimited,
            products: productsUnlimited ? UNLIMITED_LIMIT : productsRaw,
            productsUnlimited,
            customers: customersUnlimited ? UNLIMITED_LIMIT : customersRaw,
            customersUnlimited,
            suppliers: suppliersUnlimited ? UNLIMITED_LIMIT : suppliersRaw,
            suppliersUnlimited,
            importRows: importRowsUnlimited ? UNLIMITED_LIMIT : importRowsRaw,
            importRowsUnlimited,
            exportRows: exportRowsUnlimited ? UNLIMITED_LIMIT : exportRowsRaw,
            exportRowsUnlimited,
        },
        pricing: {
            yearlyBasePrice: toNumber(config?.pricing?.yearlyBasePrice, toNumber(plan.yearlyPrice, defaults.pricing.yearlyBasePrice)),
            currency: String(config?.pricing?.currency || 'INR').toUpperCase(),
            monthlyEnabled: false,
            terms: terms.length ? terms : [...DEFAULT_TERMS],
        },
    };
};

export default function AdminPlansPage() {
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [plans, setPlans] = useState<Plan[]>([]);
    const [selectedPlanId, setSelectedPlanId] = useState('');
    const [message, setMessage] = useState('');

    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;

    const selectedPlan = useMemo(
        () => plans.find((plan) => plan.id === selectedPlanId) || null,
        [plans, selectedPlanId],
    );

    const [editor, setEditor] = useState<any>(null);

    const loadPlans = async () => {
        try {
            setLoading(true);
            setMessage('');
            const res = await fetch(`${API_URL}/plans`, {
                headers: token ? { Authorization: `Bearer ${token}` } : {},
            });
            if (!res.ok) throw new Error('Failed to fetch plans');
            const payload = await res.json();
            const corePlans = (Array.isArray(payload) ? payload : [])
                .filter((plan: Plan) => ['TRIAL', 'STARTER', 'STANDARD', 'PREMIUM'].includes(normalizeCode(plan)))
                .sort((a: Plan, b: Plan) => (PLAN_ORDER[normalizeCode(a)] ?? 99) - (PLAN_ORDER[normalizeCode(b)] ?? 99));
            setPlans(corePlans);
            const firstPlanId = corePlans[0]?.id || '';
            setSelectedPlanId((prev) => (corePlans.some((plan: Plan) => plan.id === prev) ? prev : firstPlanId));
        } catch (error: any) {
            setMessage(error?.message || 'Failed to load plans');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void loadPlans();
    }, []);

    useEffect(() => {
        setEditor(normalizeConfig(selectedPlan));
    }, [selectedPlan]);

    const updateModule = (moduleKey: string, field: string, value: boolean | number) => {
        setEditor((prev: any) => {
            const nextModule = {
                ...(prev?.modules?.[moduleKey] || {}),
                [field]: value,
            };

            if (field === 'advanced' && value === true) {
                nextModule.basic = true;
                if (moduleKey === 'contacts' || moduleKey === 'inventory') {
                    nextModule.bulk = true;
                }
                if (moduleKey === 'einvoice' || moduleKey === 'eway') {
                    nextModule.enabled = true;
                }
            }

            if (field === 'basic' && value === false) {
                nextModule.advanced = false;
                if (moduleKey === 'contacts' || moduleKey === 'inventory') {
                    nextModule.bulk = false;
                }
            }

            if (field === 'bulk' && value === true) {
                nextModule.basic = true;
            }

            if (field === 'enabled' && value === false && (moduleKey === 'einvoice' || moduleKey === 'eway')) {
                nextModule.advanced = false;
            }

            return {
                ...prev,
                modules: {
                    ...prev.modules,
                    [moduleKey]: nextModule,
                },
            };
        });
    };

    const updateLimit = (key: string, value: string) => {
        setEditor((prev: any) => ({
            ...prev,
            limits: {
                ...prev.limits,
                [key]: sanitizeWholeNumberInput(value),
            },
        }));
    };

    const getLimitMin = (key: string) =>
        LIMIT_FIELDS.find((field) => field.key === key)?.min ?? 0;

    const normalizeLimit = (key: string, min = 0, max?: number) => {
        setEditor((prev: any) => {
            if (isLimitUnlimited(prev?.limits, key)) {
                return prev;
            }
            return {
                ...prev,
                limits: {
                    ...prev.limits,
                    [key]: finalizeWholeNumber(prev?.limits?.[key], { min, max, fallback: min }),
                },
            };
        });
    };

    const toggleLimitUnlimited = (key: string, checked: boolean) => {
        const min = getLimitMin(key);
        setEditor((prev: any) => {
            const nextLimits = {
                ...prev.limits,
                [getUnlimitedKey(key)]: checked,
            };

            if (checked) {
                nextLimits[key] = UNLIMITED_LIMIT;
            } else {
                const currentValue = finalizeWholeNumber(prev?.limits?.[key], { min, fallback: min });
                nextLimits[key] = currentValue >= UNLIMITED_LIMIT ? min : currentValue;
            }

            return {
                ...prev,
                limits: nextLimits,
            };
        });
    };

    const updatePricing = (key: string, value: any) => {
        setEditor((prev: any) => ({
            ...prev,
            pricing: {
                ...prev.pricing,
                [key]: value,
            },
        }));
    };

    const updatePricingNumber = (key: string, value: string) => {
        setEditor((prev: any) => ({
            ...prev,
            pricing: {
                ...prev.pricing,
                [key]: sanitizeWholeNumberInput(value),
            },
        }));
    };

    const normalizePricingNumber = (key: string, min = 0, max?: number) => {
        setEditor((prev: any) => ({
            ...prev,
            pricing: {
                ...prev.pricing,
                [key]: finalizeWholeNumber(prev?.pricing?.[key], { min, max, fallback: min }),
            },
        }));
    };

    const updateModuleNumber = (moduleKey: string, field: string, value: string) => {
        setEditor((prev: any) => ({
            ...prev,
            modules: {
                ...prev.modules,
                [moduleKey]: {
                    ...(prev.modules?.[moduleKey] || {}),
                    [field]: sanitizeWholeNumberInput(value),
                },
            },
        }));
    };

    const normalizeModuleNumber = (moduleKey: string, field: string, min = 0, max?: number) => {
        setEditor((prev: any) => ({
            ...prev,
            modules: {
                ...prev.modules,
                [moduleKey]: {
                    ...(prev.modules?.[moduleKey] || {}),
                    [field]: finalizeWholeNumber(prev?.modules?.[moduleKey]?.[field], { min, max, fallback: min }),
                },
            },
        }));
    };

    const createMissingPlans = async () => {
        const existingCodes = new Set(plans.map((plan) => normalizeCode(plan)));
        const missing: PlanCode[] = (['STARTER', 'STANDARD', 'PREMIUM'] as PlanCode[])
            .filter((code) => !existingCodes.has(code));
        if (!missing.length) {
            setMessage('All 3 plans already exist.');
            return;
        }

        try {
            setSaving(true);
            for (const code of missing) {
                const config = getDefaultConfig(code);
                await fetch(`${API_URL}/plans`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        ...(token ? { Authorization: `Bearer ${token}` } : {}),
                    },
                    body: JSON.stringify({
                        name: code.charAt(0) + code.slice(1).toLowerCase(),
                        description: `${code.charAt(0) + code.slice(1).toLowerCase()} yearly subscription plan`,
                        yearlyPrice: config.pricing.yearlyBasePrice,
                        userLimit: config.limits.users,
                        branchLimit: config.limits.branches,
                        invoiceLimit: config.limits.invoicesPerYear,
                        config,
                    }),
                });
            }
            setMessage('Missing plans created.');
            await loadPlans();
        } catch (error: any) {
            setMessage(error?.message || 'Failed to create missing plans');
        } finally {
            setSaving(false);
        }
    };

    const savePlan = async () => {
        if (!selectedPlan || !editor) return;
        try {
            setSaving(true);
            setMessage('');
            const res = await fetch(`${API_URL}/plans/${selectedPlan.id}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                },
                body: JSON.stringify({
                    name: selectedPlan.name,
                    description: selectedPlan.description,
                    isActive: selectedPlan.isActive ?? true,
                    config: editor,
                    yearlyPrice: toNumber(editor?.pricing?.yearlyBasePrice, toNumber(selectedPlan.yearlyPrice, 0)),
                    userLimit: isLimitUnlimited(editor?.limits, 'users')
                        ? UNLIMITED_LIMIT
                        : toNumber(editor?.limits?.users, toNumber(selectedPlan.userLimit, 1)),
                    branchLimit: isLimitUnlimited(editor?.limits, 'branches')
                        ? UNLIMITED_LIMIT
                        : toNumber(editor?.limits?.branches, toNumber(selectedPlan.branchLimit, 1)),
                    invoiceLimit: isLimitUnlimited(editor?.limits, 'invoicesPerYear')
                        ? UNLIMITED_LIMIT
                        : toNumber(editor?.limits?.invoicesPerYear, toNumber(selectedPlan.invoiceLimit, 1200)),
                }),
            });
            if (!res.ok) {
                const payload = await res.text();
                throw new Error(payload || 'Failed to save plan');
            }
            setMessage('Plan updated successfully.');
            await loadPlans();
        } catch (error: any) {
            setMessage(error?.message || 'Failed to save plan');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="space-y-6">
            <GlassCard className="p-5 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-black text-[var(--text-primary)]">Plans & Pricing</h1>
                        <p className="text-sm text-[var(--text-secondary)] mt-1">Compact 3-plan editor: modules, limits, compliance quotas, and yearly terms.</p>
                    </div>
                    <Button variant="outline" onClick={createMissingPlans} disabled={saving || loading}>
                        Create Missing Plans
                    </Button>
                </div>
                {message && <p className="text-sm mt-3 text-[var(--text-secondary)]">{message}</p>}
            </GlassCard>

            {loading ? (
                <div className="text-sm text-[var(--text-secondary)]">Loading plans...</div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-4 space-y-3">
                        {plans.map((plan) => {
                            const code = normalizeCode(plan);
                            const config = normalizeConfig(plan);
                            const isSelected = plan.id === selectedPlanId;
                            return (
                                <GlassCard
                                    key={plan.id}
                                    className={`relative p-4 border cursor-pointer transition-all duration-200 ${isSelected ? 'ring-2 ring-[var(--primary)] border-[var(--primary)] bg-[var(--primary)]/5 shadow-lg transform scale-[1.02] z-10' : 'border-[var(--card-border)] hover:border-[var(--primary)]/40 hover:bg-[var(--bg-secondary)]'}`}
                                    onClick={() => setSelectedPlanId(plan.id)}
                                >
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <h3 className={`text-lg font-bold ${isSelected ? 'text-[var(--primary)]' : 'text-[var(--text-primary)]'}`}>{code}</h3>
                                            {isSelected && (
                                                <span className="flex h-2 w-2 relative">
                                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--primary)] opacity-75"></span>
                                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-[var(--primary)]"></span>
                                                </span>
                                            )}
                                        </div>
                                        <span className={`text-xs font-bold ${isSelected ? 'text-[var(--primary)]' : 'text-[var(--text-secondary)]'}`}>₹{toNumber(config?.pricing?.yearlyBasePrice, 0).toLocaleString('en-IN')}/yr</span>
                                    </div>
                                    <div className="mt-2 text-xs text-[var(--text-secondary)] space-y-1">
                                        <div>Users: {displayLimit(config?.limits, 'users')}</div>
                                        <div>Branches: {displayLimit(config?.limits, 'branches')}</div>
                                        <div>Invoices/year: {displayLimit(config?.limits, 'invoicesPerYear')}</div>
                                        <div>eInvoice: {config?.modules?.einvoice?.enabled ? toNumber(config?.modules?.einvoice?.monthlyLimit, 0) : 'Disabled'}</div>
                                        <div>eWay: {config?.modules?.eway?.enabled ? toNumber(config?.modules?.eway?.monthlyLimit, 0) : 'Disabled'}</div>
                                    </div>
                                </GlassCard>
                            );
                        })}
                    </div>

                    <div className="lg:col-span-8 space-y-5">
                        {!editor || !selectedPlan ? (
                            <GlassCard className="p-6">Select a plan to edit.</GlassCard>
                        ) : (
                            <>
                                <GlassCard className="p-5">
                                    <h2 className="text-lg font-bold text-[var(--text-primary)]">Modules & Features</h2>
                                    <div className="mt-4 space-y-3">
                                        {MODULE_ROWS.map((row) => (
                                            <div
                                                key={row.key}
                                                className={`grid gap-3 items-center rounded-lg border border-[var(--card-border)] p-3 ${row.supportsBulk ? 'grid-cols-4' : 'grid-cols-3'}`}
                                            >
                                                <div className="text-sm font-semibold text-[var(--text-primary)]">{row.label}</div>
                                                <label className="text-xs text-[var(--text-secondary)] inline-flex items-center gap-2">
                                                    <input
                                                        type="checkbox"
                                                        checked={Boolean(editor.modules?.[row.key]?.basic)}
                                                        onChange={(e) => updateModule(row.key, 'basic', e.target.checked)}
                                                    />
                                                    Basic
                                                </label>
                                                <label className="text-xs text-[var(--text-secondary)] inline-flex items-center gap-2">
                                                    <input
                                                        type="checkbox"
                                                        checked={Boolean(editor.modules?.[row.key]?.advanced)}
                                                        onChange={(e) => updateModule(row.key, 'advanced', e.target.checked)}
                                                    />
                                                    Advanced
                                                </label>
                                                {row.supportsBulk ? (
                                                    <label className="text-xs text-[var(--text-secondary)] inline-flex items-center gap-2">
                                                        <input
                                                            type="checkbox"
                                                            checked={Boolean(editor.modules?.[row.key]?.bulk)}
                                                            onChange={(e) => updateModule(row.key, 'bulk', e.target.checked)}
                                                        />
                                                        Bulk Import
                                                    </label>
                                                ) : null}
                                            </div>
                                        ))}
                                    </div>
                                </GlassCard>

                                <GlassCard className="p-5">
                                    <h2 className="text-lg font-bold text-[var(--text-primary)]">Limits</h2>
                                    <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                                        {LIMIT_FIELDS.map((field) => {
                                            const unlimited = isLimitUnlimited(editor?.limits, field.key);
                                            return (
                                                <div key={field.key} className="text-sm">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="text-[var(--text-secondary)]">{field.label}</span>
                                                        <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                                                            <input
                                                                type="checkbox"
                                                                checked={unlimited}
                                                                onChange={(e) => toggleLimitUnlimited(field.key, e.target.checked)}
                                                            />
                                                            Unlimited
                                                        </label>
                                                    </div>
                                                    <input
                                                        type="text"
                                                        inputMode="numeric"
                                                        disabled={unlimited}
                                                        value={unlimited ? '' : (editor?.limits?.[field.key] ?? '')}
                                                        placeholder={unlimited ? 'Unlimited' : 'Enter limit'}
                                                        onChange={(e) => updateLimit(field.key, e.target.value)}
                                                        onBlur={() => normalizeLimit(field.key, field.min)}
                                                        className="mt-1 w-full rounded-lg border border-[var(--card-border)] px-3 py-2 bg-[var(--card-bg)] disabled:opacity-70 disabled:cursor-not-allowed"
                                                    />
                                                </div>
                                            );
                                        })}
                                    </div>
                                </GlassCard>

                                <GlassCard className="p-5">
                                    <h2 className="text-lg font-bold text-[var(--text-primary)]">Compliance Quotas</h2>
                                    <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="rounded-lg border border-[var(--card-border)] p-4">
                                            <label className="inline-flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                                                <input
                                                    type="checkbox"
                                                    checked={Boolean(editor.modules?.einvoice?.enabled)}
                                                    onChange={(e) => updateModule('einvoice', 'enabled', e.target.checked)}
                                                />
                                                eInvoice Enabled
                                            </label>
                                            <label className="mt-3 inline-flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                                                <input
                                                    type="checkbox"
                                                    checked={Boolean(editor.modules?.einvoice?.advanced)}
                                                    onChange={(e) => updateModule('einvoice', 'advanced', e.target.checked)}
                                                />
                                                Advanced eInvoice
                                            </label>
                                            <label className="block mt-3 text-sm text-[var(--text-secondary)]">
                                                Monthly Limit
                                                <input
                                                    type="text"
                                                    inputMode="numeric"
                                                    value={editor.modules?.einvoice?.monthlyLimit ?? ''}
                                                    onChange={(e) => updateModuleNumber('einvoice', 'monthlyLimit', e.target.value)}
                                                    onBlur={() => normalizeModuleNumber('einvoice', 'monthlyLimit', 0)}
                                                    className="mt-1 w-full rounded-lg border border-[var(--card-border)] px-3 py-2 bg-[var(--card-bg)]"
                                                />
                                            </label>
                                        </div>

                                        <div className="rounded-lg border border-[var(--card-border)] p-4">
                                            <label className="inline-flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                                                <input
                                                    type="checkbox"
                                                    checked={Boolean(editor.modules?.eway?.enabled)}
                                                    onChange={(e) => updateModule('eway', 'enabled', e.target.checked)}
                                                />
                                                eWay Enabled
                                            </label>
                                            <label className="mt-3 inline-flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                                                <input
                                                    type="checkbox"
                                                    checked={Boolean(editor.modules?.eway?.advanced)}
                                                    onChange={(e) => updateModule('eway', 'advanced', e.target.checked)}
                                                />
                                                Advanced eWay
                                            </label>
                                            <label className="block mt-3 text-sm text-[var(--text-secondary)]">
                                                Monthly Limit
                                                <input
                                                    type="text"
                                                    inputMode="numeric"
                                                    value={editor.modules?.eway?.monthlyLimit ?? ''}
                                                    onChange={(e) => updateModuleNumber('eway', 'monthlyLimit', e.target.value)}
                                                    onBlur={() => normalizeModuleNumber('eway', 'monthlyLimit', 0)}
                                                    className="mt-1 w-full rounded-lg border border-[var(--card-border)] px-3 py-2 bg-[var(--card-bg)]"
                                                />
                                            </label>
                                        </div>
                                    </div>
                                </GlassCard>

                                <GlassCard className="p-5">
                                    <h2 className="text-lg font-bold text-[var(--text-primary)]">Pricing Configuration (Yearly Only)</h2>
                                    <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                                        <label className="text-sm">
                                            <span className="text-[var(--text-secondary)]">Base Yearly Price</span>
                                            <input
                                                type="text"
                                                inputMode="numeric"
                                                value={editor.pricing?.yearlyBasePrice ?? ''}
                                                onChange={(e) => updatePricingNumber('yearlyBasePrice', e.target.value)}
                                                onBlur={() => normalizePricingNumber('yearlyBasePrice', 0)}
                                                className="mt-1 w-full rounded-lg border border-[var(--card-border)] px-3 py-2 bg-[var(--card-bg)]"
                                            />
                                        </label>
                                        <label className="text-sm">
                                            <span className="text-[var(--text-secondary)]">Currency</span>
                                            <input
                                                type="text"
                                                value={String(editor.pricing?.currency || 'INR')}
                                                onChange={(e) => updatePricing('currency', e.target.value.toUpperCase())}
                                                className="mt-1 w-full rounded-lg border border-[var(--card-border)] px-3 py-2 bg-[var(--card-bg)]"
                                            />
                                        </label>
                                    </div>

                                    <div className="mt-4 space-y-2">
                                        {(editor.pricing?.terms || DEFAULT_TERMS).map((term: any, index: number) => (
                                            <div key={`${term.years}-${index}`} className="grid grid-cols-2 gap-3">
                                                <label className="text-sm">
                                                    <span className="text-[var(--text-secondary)]">Term (Years)</span>
                                                    <input
                                                        type="text"
                                                        inputMode="numeric"
                                                        value={term.years ?? ''}
                                                        onChange={(e) => {
                                                            const updated = [...(editor.pricing?.terms || DEFAULT_TERMS)];
                                                            updated[index] = {
                                                                ...updated[index],
                                                                years: sanitizeWholeNumberInput(e.target.value),
                                                            };
                                                            updatePricing('terms', updated);
                                                        }}
                                                        onBlur={() => {
                                                            const updated = [...(editor.pricing?.terms || DEFAULT_TERMS)];
                                                            updated[index] = {
                                                                ...updated[index],
                                                                years: finalizeWholeNumber(updated[index]?.years, { min: 1, fallback: 1 }),
                                                            };
                                                            updatePricing('terms', updated);
                                                        }}
                                                        className="mt-1 w-full rounded-lg border border-[var(--card-border)] px-3 py-2 bg-[var(--card-bg)]"
                                                    />
                                                </label>
                                                <label className="text-sm">
                                                    <span className="text-[var(--text-secondary)]">Discount (%)</span>
                                                    <input
                                                        type="text"
                                                        inputMode="numeric"
                                                        value={term.discountPercent ?? ''}
                                                        onChange={(e) => {
                                                            const updated = [...(editor.pricing?.terms || DEFAULT_TERMS)];
                                                            updated[index] = {
                                                                ...updated[index],
                                                                discountPercent: sanitizeWholeNumberInput(e.target.value),
                                                            };
                                                            updatePricing('terms', updated);
                                                        }}
                                                        onBlur={() => {
                                                            const updated = [...(editor.pricing?.terms || DEFAULT_TERMS)];
                                                            updated[index] = {
                                                                ...updated[index],
                                                                discountPercent: finalizeWholeNumber(updated[index]?.discountPercent, { min: 0, max: 100, fallback: 0 }),
                                                            };
                                                            updatePricing('terms', updated);
                                                        }}
                                                        className="mt-1 w-full rounded-lg border border-[var(--card-border)] px-3 py-2 bg-[var(--card-bg)]"
                                                    />
                                                </label>
                                            </div>
                                        ))}
                                    </div>
                                </GlassCard>

                                <div className="flex justify-end">
                                    <Button variant="cosmos" onClick={savePlan} disabled={saving}>
                                        {saving ? 'Saving...' : 'Save Plan Configuration'}
                                    </Button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
