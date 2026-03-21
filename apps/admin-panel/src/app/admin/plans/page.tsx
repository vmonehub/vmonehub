'use client';

import { useEffect, useMemo, useState } from 'react';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';

type PlanCode = 'TRIAL' | 'STARTER' | 'STANDARD' | 'PREMIUM' | 'ENTERPRISE';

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

type Product = {
    code: string;
    label: string;
    isDefault?: boolean;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
const DEFAULT_PRODUCT_CODE = 'VMBILLX';
const DEFAULT_PRODUCTS: Product[] = [
    { code: 'VMBILLX', label: 'VM BillX', isDefault: true },
    { code: 'ERPX', label: 'ERPX', isDefault: false },
];

const normalizeProductCode = (value: unknown, fallback = DEFAULT_PRODUCT_CODE) => {
    const normalized = String(value || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_]/g, '');
    return normalized || fallback;
};

const normalizeProductLabel = (value: unknown, productCode: string) => {
    const label = String(value || '').trim();
    if (label) return label;
    const fallback = DEFAULT_PRODUCTS.find((row) => row.code === productCode)?.label;
    return fallback || productCode;
};

const PLAN_ORDER: Record<string, number> = {
    TRIAL: 0,
    STARTER: 1,
    STANDARD: 2,
    PREMIUM: 3,
    ENTERPRISE: 4,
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
    if (name.includes('ENTERPRISE')) return 'ENTERPRISE';
    return name || 'UNKNOWN';
};

const getDefaultConfig = (code: PlanCode, productCodeInput?: string) => {
    const productCode = normalizeProductCode(productCodeInput);
    const productLabel = normalizeProductLabel('', productCode);
    const productSettings = {
        options: {
            requireGstinForPaidPlans: true,
            allowOfflinePayments: true,
        },
        salesCommission: {
            activationMultiplier: 1,
            activationFlatBonus: 0,
            renewalMultiplier: 1,
            renewalFlatBonus: 0,
        },
    };

    if (code === 'TRIAL') {
        return {
            code,
            productCode,
            productLabel,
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
            businessAccounts: {
                includedBusinesses: 1,
                additionalBusinessBillingEnabled: false,
                additionalBusinessYearlyPrice: 0,
            },
            productSettings,
        };
    }
    if (code === 'STARTER') {
        return {
            code,
            productCode,
            productLabel,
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
            businessAccounts: {
                includedBusinesses: 1,
                additionalBusinessBillingEnabled: false,
                additionalBusinessYearlyPrice: 0,
            },
            productSettings,
        };
    }

    if (code === 'STANDARD') {
        return {
            code,
            productCode,
            productLabel,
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
            businessAccounts: {
                includedBusinesses: 1,
                additionalBusinessBillingEnabled: false,
                additionalBusinessYearlyPrice: 0,
            },
            productSettings,
        };
    }

    return {
        code,
        productCode,
        productLabel,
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
        businessAccounts: {
            includedBusinesses: 2,
            additionalBusinessBillingEnabled: false,
            additionalBusinessYearlyPrice: 0,
        },
        productSettings,
    };
};

const normalizeConfig = (plan: Plan | null) => {
    if (!plan) return null;
    const code = normalizeCode(plan) as PlanCode;
    const isKnownCode = (['TRIAL', 'STARTER', 'STANDARD', 'PREMIUM', 'ENTERPRISE'] as PlanCode[]).includes(code);
    const config = plan.config || {};
    const productCode = normalizeProductCode(config?.productCode, DEFAULT_PRODUCT_CODE);
    const productLabel = normalizeProductLabel(config?.productLabel, productCode);
    const defaults = getDefaultConfig(isKnownCode ? code : 'STARTER', productCode);
    const rawLimits = config?.limits || {};
    const rawBusinessAccounts = config?.businessAccounts || {};
    const rawProductSettings = config?.productSettings || {};
    const rawSalesCommission = rawProductSettings?.salesCommission || rawProductSettings?.commission || {};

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
        productCode,
        productLabel,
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
        businessAccounts: {
            includedBusinesses: Math.max(
                1,
                Math.floor(
                    toNumber(
                        rawBusinessAccounts?.includedBusinesses,
                        defaults.businessAccounts.includedBusinesses,
                    ),
                ),
            ),
            additionalBusinessBillingEnabled: Boolean(
                rawBusinessAccounts?.additionalBusinessBillingEnabled,
            ),
            additionalBusinessYearlyPrice: Math.max(
                0,
                toNumber(
                    rawBusinessAccounts?.additionalBusinessYearlyPrice,
                    defaults.businessAccounts.additionalBusinessYearlyPrice,
                ),
            ),
        },
        productSettings: {
            options: {
                ...(defaults.productSettings?.options || {}),
                ...(rawProductSettings?.options || {}),
            },
            salesCommission: {
                activationMultiplier: Math.max(
                    0,
                    toNumber(
                        rawSalesCommission?.activationMultiplier,
                        defaults.productSettings?.salesCommission?.activationMultiplier || 1,
                    ),
                ),
                activationFlatBonus: Math.max(
                    0,
                    toNumber(
                        rawSalesCommission?.activationFlatBonus,
                        defaults.productSettings?.salesCommission?.activationFlatBonus || 0,
                    ),
                ),
                renewalMultiplier: Math.max(
                    0,
                    toNumber(
                        rawSalesCommission?.renewalMultiplier,
                        defaults.productSettings?.salesCommission?.renewalMultiplier || 1,
                    ),
                ),
                renewalFlatBonus: Math.max(
                    0,
                    toNumber(
                        rawSalesCommission?.renewalFlatBonus,
                        defaults.productSettings?.salesCommission?.renewalFlatBonus || 0,
                    ),
                ),
            },
        },
    };
};

export default function AdminPlansPage() {
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [products, setProducts] = useState<Product[]>(DEFAULT_PRODUCTS);
    const [selectedProductCode, setSelectedProductCode] = useState(DEFAULT_PRODUCT_CODE);
    const [plans, setPlans] = useState<Plan[]>([]);
    const [selectedPlanId, setSelectedPlanId] = useState('');
    const [message, setMessage] = useState('');

    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;

    const selectedPlan = useMemo(
        () => plans.find((plan) => plan.id === selectedPlanId) || null,
        [plans, selectedPlanId],
    );

    const [editor, setEditor] = useState<any>(null);

    const loadProducts = async () => {
        try {
            const res = await fetch(`${API_URL}/plans/products`, {
                headers: token ? { Authorization: `Bearer ${token}` } : {},
            });
            if (!res.ok) throw new Error('Failed to fetch products');
            const payload = await res.json();
            const list = (Array.isArray(payload) ? payload : [])
                .map((row: any) => {
                    const code = normalizeProductCode(row?.code);
                    return {
                        code,
                        label: normalizeProductLabel(row?.label, code),
                        isDefault: Boolean(row?.isDefault),
                    } as Product;
                })
                .filter((row: Product) => Boolean(row.code));
            const resolvedProducts = list.length ? list : [...DEFAULT_PRODUCTS];
            setProducts(resolvedProducts);
            setSelectedProductCode((prev) => {
                if (resolvedProducts.some((row) => row.code === prev)) {
                    return prev;
                }
                return (
                    resolvedProducts.find((row) => row.isDefault)?.code ||
                    resolvedProducts[0]?.code ||
                    DEFAULT_PRODUCT_CODE
                );
            });
        } catch {
            setProducts([...DEFAULT_PRODUCTS]);
            setSelectedProductCode((prev) => prev || DEFAULT_PRODUCT_CODE);
        }
    };

    const loadPlans = async (productCodeInput?: string) => {
        const targetProductCode = normalizeProductCode(
            productCodeInput || selectedProductCode,
        );
        try {
            setLoading(true);
            setMessage('');
            const res = await fetch(
                `${API_URL}/plans?productCode=${encodeURIComponent(targetProductCode)}`,
                {
                headers: token ? { Authorization: `Bearer ${token}` } : {},
                },
            );
            if (!res.ok) throw new Error('Failed to fetch plans');
            const payload = await res.json();
            const corePlans = (Array.isArray(payload) ? payload : [])
                .filter((plan: Plan) => ['TRIAL', 'STARTER', 'STANDARD', 'PREMIUM', 'ENTERPRISE'].includes(normalizeCode(plan)))
                .sort((a: Plan, b: Plan) => (PLAN_ORDER[normalizeCode(a)] ?? 99) - (PLAN_ORDER[normalizeCode(b)] ?? 99));
            setPlans(corePlans);
            const firstPlanId = corePlans[0]?.id || '';
            setSelectedPlanId((prev) => (corePlans.some((plan: Plan) => plan.id === prev) ? prev : firstPlanId));
        } catch (error: any) {
            setMessage(error?.message || 'Failed to load plans');
            setPlans([]);
            setSelectedPlanId('');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void loadProducts();
    }, []);

    useEffect(() => {
        if (!selectedProductCode) return;
        void loadPlans(selectedProductCode);
    }, [selectedProductCode]);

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

    const updateBusinessAccounts = (key: string, value: any) => {
        setEditor((prev: any) => ({
            ...prev,
            businessAccounts: {
                ...prev.businessAccounts,
                [key]: value,
            },
        }));
    };

    const updateBusinessAccountsNumber = (key: string, value: string) => {
        setEditor((prev: any) => ({
            ...prev,
            businessAccounts: {
                ...prev.businessAccounts,
                [key]: sanitizeWholeNumberInput(value),
            },
        }));
    };

    const normalizeBusinessAccountsNumber = (key: string, min = 0, max?: number) => {
        setEditor((prev: any) => ({
            ...prev,
            businessAccounts: {
                ...prev.businessAccounts,
                [key]: finalizeWholeNumber(prev?.businessAccounts?.[key], { min, max, fallback: min }),
            },
        }));
    };

    const updateProductMeta = (key: 'productCode' | 'productLabel', value: string) => {
        setEditor((prev: any) => ({
            ...prev,
            [key]: key === 'productCode' ? normalizeProductCode(value) : value,
        }));
    };

    const updateProductOption = (optionKey: string, value: boolean) => {
        setEditor((prev: any) => ({
            ...prev,
            productSettings: {
                ...(prev?.productSettings || {}),
                options: {
                    ...(prev?.productSettings?.options || {}),
                    [optionKey]: value,
                },
            },
        }));
    };

    const updateSalesCommissionNumber = (key: string, value: string) => {
        setEditor((prev: any) => ({
            ...prev,
            productSettings: {
                ...(prev?.productSettings || {}),
                salesCommission: {
                    ...(prev?.productSettings?.salesCommission || {}),
                    [key]: sanitizeWholeNumberInput(value),
                },
            },
        }));
    };

    const normalizeSalesCommissionNumber = (key: string, min = 0, max?: number) => {
        setEditor((prev: any) => ({
            ...prev,
            productSettings: {
                ...(prev?.productSettings || {}),
                salesCommission: {
                    ...(prev?.productSettings?.salesCommission || {}),
                    [key]: finalizeWholeNumber(
                        prev?.productSettings?.salesCommission?.[key],
                        { min, max, fallback: min },
                    ),
                },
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
        const missing: PlanCode[] = (['STARTER', 'STANDARD', 'PREMIUM', 'ENTERPRISE'] as PlanCode[])
            .filter((code) => !existingCodes.has(code));
        if (!missing.length) {
            setMessage('All default plans already exist.');
            return;
        }

        try {
            setSaving(true);
            for (const code of missing) {
                const config = getDefaultConfig(code, selectedProductCode);
                const createRes = await fetch(`${API_URL}/plans`, {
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
                        productCode: selectedProductCode,
                        config,
                    }),
                });
                if (!createRes.ok) {
                    const payload = await createRes.text();
                    throw new Error(payload || `Failed to create ${code} plan`);
                }
            }
            setMessage(`Missing plans created for ${selectedProductCode}.`);
            await loadPlans(selectedProductCode);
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
            const nextConfig = {
                ...editor,
                productCode: normalizeProductCode(editor?.productCode || selectedProductCode),
                productLabel: normalizeProductLabel(
                    editor?.productLabel,
                    normalizeProductCode(editor?.productCode || selectedProductCode),
                ),
            };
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
                    productCode: nextConfig.productCode,
                    config: nextConfig,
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
            await loadPlans(selectedProductCode);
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
                        <p className="text-sm text-[var(--text-secondary)] mt-1">Plan editor: modules, limits, compliance quotas, yearly terms, and business account billing.</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <label className="text-sm text-[var(--text-secondary)]">
                            Product
                        </label>
                        <select
                            value={selectedProductCode}
                            onChange={(e) => setSelectedProductCode(normalizeProductCode(e.target.value))}
                            className="rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] px-3 py-2 text-sm"
                        >
                            {products.map((product) => (
                                <option key={product.code} value={product.code}>
                                    {product.label} ({product.code})
                                </option>
                            ))}
                        </select>
                        <Button variant="outline" onClick={createMissingPlans} disabled={saving || loading}>
                            Create Missing Plans
                        </Button>
                    </div>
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
                                        <div>Included businesses: {toNumber(config?.businessAccounts?.includedBusinesses, 1)}</div>
                                        <div>
                                            Extra business billing: {config?.businessAccounts?.additionalBusinessBillingEnabled
                                                ? `Enabled (₹${toNumber(config?.businessAccounts?.additionalBusinessYearlyPrice, 0).toLocaleString('en-IN')}/year)`
                                                : 'Disabled'}
                                        </div>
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

                                <GlassCard className="p-5">
                                    <h2 className="text-lg font-bold text-[var(--text-primary)]">Business Accounts Billing</h2>
                                    <p className="mt-1 text-sm text-[var(--text-secondary)]">
                                        Configure how many businesses are included in this plan and whether extra businesses should be charged.
                                    </p>
                                    <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <label className="text-sm">
                                            <span className="text-[var(--text-secondary)]">Included Businesses</span>
                                            <input
                                                type="text"
                                                inputMode="numeric"
                                                value={editor.businessAccounts?.includedBusinesses ?? ''}
                                                onChange={(e) => updateBusinessAccountsNumber('includedBusinesses', e.target.value)}
                                                onBlur={() => normalizeBusinessAccountsNumber('includedBusinesses', 1)}
                                                className="mt-1 w-full rounded-lg border border-[var(--card-border)] px-3 py-2 bg-[var(--card-bg)]"
                                            />
                                        </label>

                                        <label className="text-sm">
                                            <span className="text-[var(--text-secondary)]">Extra Business Price / Year</span>
                                            <input
                                                type="text"
                                                inputMode="numeric"
                                                disabled={!editor.businessAccounts?.additionalBusinessBillingEnabled}
                                                value={editor.businessAccounts?.additionalBusinessYearlyPrice ?? ''}
                                                onChange={(e) => updateBusinessAccountsNumber('additionalBusinessYearlyPrice', e.target.value)}
                                                onBlur={() => normalizeBusinessAccountsNumber('additionalBusinessYearlyPrice', 0)}
                                                className="mt-1 w-full rounded-lg border border-[var(--card-border)] px-3 py-2 bg-[var(--card-bg)] disabled:opacity-70 disabled:cursor-not-allowed"
                                            />
                                        </label>
                                    </div>
                                    <label className="mt-4 inline-flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                                        <input
                                            type="checkbox"
                                            checked={Boolean(editor.businessAccounts?.additionalBusinessBillingEnabled)}
                                            onChange={(e) => updateBusinessAccounts('additionalBusinessBillingEnabled', e.target.checked)}
                                        />
                                        Enable extra business billing
                                    </label>
                                </GlassCard>

                                <GlassCard className="p-5">
                                    <h2 className="text-lg font-bold text-[var(--text-primary)]">Product Settings & Sales Commission</h2>
                                    <p className="mt-1 text-sm text-[var(--text-secondary)]">
                                        Product-level options and commission tuning for this product&apos;s plans.
                                    </p>
                                    <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <label className="text-sm">
                                            <span className="text-[var(--text-secondary)]">Product Code</span>
                                            <input
                                                type="text"
                                                value={String(editor?.productCode || selectedProductCode)}
                                                onChange={(e) => updateProductMeta('productCode', e.target.value)}
                                                className="mt-1 w-full rounded-lg border border-[var(--card-border)] px-3 py-2 bg-[var(--card-bg)]"
                                            />
                                        </label>
                                        <label className="text-sm">
                                            <span className="text-[var(--text-secondary)]">Product Label</span>
                                            <input
                                                type="text"
                                                value={String(editor?.productLabel || '')}
                                                onChange={(e) => updateProductMeta('productLabel', e.target.value)}
                                                className="mt-1 w-full rounded-lg border border-[var(--card-border)] px-3 py-2 bg-[var(--card-bg)]"
                                            />
                                        </label>
                                    </div>

                                    <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                                        <label className="inline-flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                                            <input
                                                type="checkbox"
                                                checked={Boolean(editor?.productSettings?.options?.requireGstinForPaidPlans)}
                                                onChange={(e) => updateProductOption('requireGstinForPaidPlans', e.target.checked)}
                                            />
                                            Require GSTIN for paid plans
                                        </label>
                                        <label className="inline-flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                                            <input
                                                type="checkbox"
                                                checked={Boolean(editor?.productSettings?.options?.allowOfflinePayments)}
                                                onChange={(e) => updateProductOption('allowOfflinePayments', e.target.checked)}
                                            />
                                            Allow offline onboarding payment methods
                                        </label>
                                    </div>

                                    <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <label className="text-sm">
                                            <span className="text-[var(--text-secondary)]">Activation Multiplier</span>
                                            <input
                                                type="text"
                                                inputMode="numeric"
                                                value={editor?.productSettings?.salesCommission?.activationMultiplier ?? ''}
                                                onChange={(e) => updateSalesCommissionNumber('activationMultiplier', e.target.value)}
                                                onBlur={() => normalizeSalesCommissionNumber('activationMultiplier', 0)}
                                                className="mt-1 w-full rounded-lg border border-[var(--card-border)] px-3 py-2 bg-[var(--card-bg)]"
                                            />
                                        </label>
                                        <label className="text-sm">
                                            <span className="text-[var(--text-secondary)]">Activation Flat Bonus</span>
                                            <input
                                                type="text"
                                                inputMode="numeric"
                                                value={editor?.productSettings?.salesCommission?.activationFlatBonus ?? ''}
                                                onChange={(e) => updateSalesCommissionNumber('activationFlatBonus', e.target.value)}
                                                onBlur={() => normalizeSalesCommissionNumber('activationFlatBonus', 0)}
                                                className="mt-1 w-full rounded-lg border border-[var(--card-border)] px-3 py-2 bg-[var(--card-bg)]"
                                            />
                                        </label>
                                        <label className="text-sm">
                                            <span className="text-[var(--text-secondary)]">Renewal Multiplier</span>
                                            <input
                                                type="text"
                                                inputMode="numeric"
                                                value={editor?.productSettings?.salesCommission?.renewalMultiplier ?? ''}
                                                onChange={(e) => updateSalesCommissionNumber('renewalMultiplier', e.target.value)}
                                                onBlur={() => normalizeSalesCommissionNumber('renewalMultiplier', 0)}
                                                className="mt-1 w-full rounded-lg border border-[var(--card-border)] px-3 py-2 bg-[var(--card-bg)]"
                                            />
                                        </label>
                                        <label className="text-sm">
                                            <span className="text-[var(--text-secondary)]">Renewal Flat Bonus</span>
                                            <input
                                                type="text"
                                                inputMode="numeric"
                                                value={editor?.productSettings?.salesCommission?.renewalFlatBonus ?? ''}
                                                onChange={(e) => updateSalesCommissionNumber('renewalFlatBonus', e.target.value)}
                                                onBlur={() => normalizeSalesCommissionNumber('renewalFlatBonus', 0)}
                                                className="mt-1 w-full rounded-lg border border-[var(--card-border)] px-3 py-2 bg-[var(--card-bg)]"
                                            />
                                        </label>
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
