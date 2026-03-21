'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import AddressForm from '@/components/forms/AddressForm';
import QRCode from 'qrcode';
import {
    normalizeStateCode,
    resolveStateCodeFromStateName,
} from '@/utils/gstState';

interface OnboardingWizardProps {
    salesId?: string | null;
    mode?: 'sales' | 'admin' | 'self';
    onSuccessRedirect?: string;
}

type TenantUserRole = 'TENANT_ADMIN' | 'TENANT_USER';

type BranchDraft = {
    id: string;
    name: string;
    code: string;
    address: string;
    phone: string;
    email: string;
    gstin: string;
};

type UserDraft = {
    id: string;
    email: string;
    password: string;
    phone: string;
    role: TenantUserRole;
    branchTarget: string;
};

type PaymentFlowMode = 'GATEWAY' | 'CASH' | 'VMBILLX_QR';
type OnboardingPaymentSource = 'SELF' | 'SALES' | 'ADMIN';
type ProductRow = { code: string; label: string; isDefault?: boolean };

declare global {
    interface Window {
        Razorpay?: any;
    }
}

const MAIN_BRANCH_CODE = 'MAIN';
const DEFAULT_PRODUCT_CODE = 'VMBILLX';
const DEFAULT_PRODUCTS: ProductRow[] = [
    { code: 'VMBILLX', label: 'VM BillX', isDefault: true },
    { code: 'ERPX', label: 'ERPX' },
];

const createDraftId = () =>
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const sanitizeBranchCode = (value: string) =>
    String(value || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 12);

const normalizePhone = (value: string) => {
    const cleaned = String(value || '').replace(/[^\d]/g, '');
    if (!cleaned) return '';
    if (cleaned.length === 12 && cleaned.startsWith('91')) {
        return cleaned.slice(2);
    }
    return cleaned;
};

const parseUpiIdFromQrData = (qrData: string | undefined) => {
    if (!qrData) return '';
    try {
        const query = qrData.split('?')[1] || '';
        const params = new URLSearchParams(query);
        return params.get('pa') || '';
    } catch {
        return '';
    }
};

const branchCodeBaseFromName = (name: string) => {
    const cleaned = sanitizeBranchCode(name);
    if (cleaned.length >= 3) return cleaned.slice(0, 6);
    return (cleaned || 'BRANCH').slice(0, 6);
};

const resolveUniqueBranchCode = (
    preferredCode: string,
    branchName: string,
    usedCodes: Set<string>,
) => {
    let base = sanitizeBranchCode(preferredCode);
    if (!base) {
        base = branchCodeBaseFromName(branchName);
    }
    if (!base) {
        base = 'BRANCH';
    }

    if (!usedCodes.has(base)) {
        return base;
    }

    for (let i = 2; i <= 999; i += 1) {
        const suffix = String(i);
        const head = base.slice(0, Math.max(1, 12 - suffix.length));
        const candidate = `${head}${suffix}`;
        if (!usedCodes.has(candidate)) {
            return candidate;
        }
    }

    return '';
};

const normalizeProductCode = (value: unknown, fallback = DEFAULT_PRODUCT_CODE) =>
    String(value || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_]/g, '') || fallback;

export default function OnboardingWizard({ salesId, mode, onSuccessRedirect }: OnboardingWizardProps) {
    const router = useRouter();
    const isSelfRegistration = mode ? mode === 'self' : !salesId;
    const onboardingPaymentSource: OnboardingPaymentSource = mode === 'admin'
        ? 'ADMIN'
        : mode === 'sales' || Boolean(salesId)
            ? 'SALES'
            : 'SELF';
    const [currentStep, setCurrentStep] = useState(1);
    const [products, setProducts] = useState<ProductRow[]>(DEFAULT_PRODUCTS);
    const [plans, setPlans] = useState<any[]>([]);
    const [addOns, setAddOns] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [quotation, setQuotation] = useState<any>(null);
    const [paymentRequest, setPaymentRequest] = useState<any>(null);
    const [paymentMode, setPaymentMode] = useState<PaymentFlowMode>('GATEWAY');
    const [gatewayBusy, setGatewayBusy] = useState(false);
    const [onboardingStatusMessage, setOnboardingStatusMessage] = useState<string>('');
    const [stepError, setStepError] = useState('');
    const [actorRole, setActorRole] = useState<string>('');
    const [initialBranches, setInitialBranches] = useState<BranchDraft[]>([]);
    const [initialUsers, setInitialUsers] = useState<UserDraft[]>([]);
    const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
    const getAuthHeaders = (withJson = false) => {
        const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
        return {
            ...(withJson ? { 'Content-Type': 'application/json' } : {}),
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        };
    };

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
        locality: '',
        gstin: '',
        businessType: 'RETAIL',

        // Step 2: Plan Selection
        productCode: DEFAULT_PRODUCT_CODE,
        planId: 'trial-plan-id',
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
        const storedUser = typeof window !== 'undefined' ? localStorage.getItem('user') : null;
        if (storedUser) {
            try {
                const parsed = JSON.parse(storedUser);
                if (parsed?.role) {
                    setActorRole(String(parsed.role));
                }
            } catch {
                setActorRole('');
            }
        }

        fetch(`${API_URL}/auth/onboarding-flags`)
            .then(async (res) => {
                if (!res.ok) return null;
                return res.json();
            })
            .then((flags) => {
                if (!flags) return;
                if (isSelfRegistration && flags.allowTenantSignup === false) {
                    setOnboardingStatusMessage('Tenant signup is currently disabled by admin. Please contact support.');
                    return;
                }
                if (!isSelfRegistration && flags.allowSalesOnboarding === false) {
                    setOnboardingStatusMessage('Sales onboarding is currently disabled by admin. Please contact super admin.');
                }
            })
            .catch(() => {
                setOnboardingStatusMessage('');
            });

        fetch(`${API_URL}/plans/products`)
            .then(res => res.json())
            .then(data => {
                if (!Array.isArray(data)) {
                    setProducts(DEFAULT_PRODUCTS);
                    return;
                }
                const nextProducts = data
                    .map((row: any) => {
                        const code = normalizeProductCode(row?.code);
                        return {
                            code,
                            label: String(row?.label || code),
                            isDefault: Boolean(row?.isDefault),
                        } as ProductRow;
                    })
                    .filter((row: ProductRow) => Boolean(row.code));
                const resolvedProducts = nextProducts.length ? nextProducts : DEFAULT_PRODUCTS;
                setProducts(resolvedProducts);
                setFormData((prev) => {
                    const existing = normalizeProductCode(prev.productCode || DEFAULT_PRODUCT_CODE);
                    const nextCode = resolvedProducts.some((row) => row.code === existing)
                        ? existing
                        : (resolvedProducts.find((row) => row.isDefault)?.code || resolvedProducts[0]?.code || DEFAULT_PRODUCT_CODE);
                    return {
                        ...prev,
                        productCode: nextCode,
                    };
                });
            })
            .catch(() => setProducts(DEFAULT_PRODUCTS));

    }, [API_URL, isSelfRegistration]);

    useEffect(() => {
        const selectedProductCode = normalizeProductCode(formData.productCode || DEFAULT_PRODUCT_CODE);
        fetch(`${API_URL}/plans?productCode=${encodeURIComponent(selectedProductCode)}`)
            .then(res => res.json())
            .then(data => {
                if (!Array.isArray(data)) {
                    console.error('Expected array for plans, got:', data);
                    setPlans([]);
                    return;
                }

                const trialPlan = {
                    id: 'trial-plan-id',
                    name: 'Trial',
                    description: '7-Day Full Access Pass',
                    pricing: [{ region: 'RURAL', price: 0 }, { region: 'SEMI_URBAN', price: 0 }, { region: 'URBAN', price: 0 }],
                    config: {
                        code: 'TRIAL',
                        productCode: selectedProductCode,
                        features: ['7_day_access', 'all_features_enabled', 'no_credit_card'],
                        limits: { users: 10, branches: 5, invoices: 100 },
                    }
                };

                const order = ['Trial', 'Starter', 'Standard', 'Professional', 'Premium', 'Enterprise'];
                const filteredData = data.filter((p: any) => order.includes(String(p?.name || '')));
                const hasBackendTrial = filteredData.some((p: any) => String(p.name).toLowerCase() === 'trial');
                const sorted = [...(hasBackendTrial ? [] : [trialPlan]), ...filteredData].sort((a, b) => {
                    return order.indexOf(a.name) - order.indexOf(b.name);
                });

                setPlans(sorted);
                setFormData((prev) => {
                    const currentPlanStillValid = sorted.some((p: any) => p.id === prev.planId);
                    if (currentPlanStillValid) return prev;
                    const defaultPlan =
                        sorted.find((p: any) => String(p?.name || '').toLowerCase() === 'trial')
                        || sorted[0];
                    return {
                        ...prev,
                        planId: defaultPlan?.id || '',
                    };
                });
            })
            .catch(err => console.error('Failed to fetch plans:', err));
    }, [API_URL, formData.productCode]);

    const isOnboardingBlocked = Boolean(onboardingStatusMessage);
    const isTrialPlan = (planId: string) => {
        if (!planId) return false;
        if (planId === 'trial-plan-id') return true;
        const matched = plans.find((plan) => plan.id === planId);
        return String(matched?.name || '').toLowerCase() === 'trial';
    };
    const normalizePaymentStatus = (status: unknown) =>
        String(status || '').toUpperCase();
    const isPaymentCompletedStatus = (status: unknown) => {
        const normalized = normalizePaymentStatus(status);
        return normalized === 'PAID' || normalized === 'VERIFIED';
    };

    const handleChange = (field: string, value: any) => {
        setFormData(prev => ({ ...prev, [field]: value }));
        setStepError('');

        // Clear GST error when user changes GSTIN or state
        if (field === 'gstin' || field === 'stateCode' || field === 'state' || field === 'pincode') {
            setGstError('');
        }
    };
    // GST Validation
    useEffect(() => {
        const normalizedGstin = String(formData.gstin || '').trim().toUpperCase();
        const expectedStateCode =
            normalizeStateCode(formData.stateCode) ||
            resolveStateCodeFromStateName(formData.state);

        if (normalizedGstin.length === 15 && expectedStateCode) {
            const stateCodeFromGst = normalizedGstin.substring(0, 2);
            if (stateCodeFromGst !== expectedStateCode) {
                setGstError(
                    `GSTIN State Code (${stateCodeFromGst}) does not match Address/Pincode State Code (${expectedStateCode})`,
                );
            } else {
                setGstError('');
            }
        } else {
            setGstError('');
        }
    }, [formData.gstin, formData.stateCode, formData.state]);

    const getPlanYearlyPrice = (plan: any) => Number(plan?.yearlyPrice ?? 0);
    const getAddonMonthlyPrice = (addon: any) => Number(addon?.priceMonthly ?? addon?.monthlyPrice ?? 0);
    const getAddonYearlyPrice = (addon: any) => Number(addon?.priceYearly ?? addon?.yearlyPrice ?? addon?.price ?? 0);

    useEffect(() => {
        // Compact plan model: add-ons are deprecated in onboarding.
        setAddOns([]);
        if (formData.addOnIds.length > 0) {
            setFormData((prev) => ({ ...prev, addOnIds: [] }));
        }
        setQuotation(null);
        setPaymentRequest(null);
    }, [formData.planId, formData.productCode]);

    const generateQuotation = async () => {
        if (isTrialPlan(formData.planId)) {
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
                headers: getAuthHeaders(true),
                body: JSON.stringify({
                    planId: formData.planId,
                    productCode: formData.productCode,
                    addOnIds: effectiveAddOnIds,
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
                        pincode: formData.pincode,
                        gstin: formData.gstin
                    }
                })
            });

            if (res.ok) {
                const data = await res.json();
                setQuotation(data);
            } else {
                const raw = await res.text();
                let err: any = {};
                try {
                    err = raw ? JSON.parse(raw) : {};
                } catch {
                    err = {};
                }
                setQuotation({ error: true, message: err?.message || 'Failed to generate quotation' });
            }
        } catch (e) {
            setQuotation({ error: true, message: 'Network error' });
        } finally {
            setLoading(false);
        }
    };

    const createPaymentRequest = async (): Promise<any | null> => {
        if (!quotation?.quotationNumber || !quotation?.pricing) {
            setStepError('Quotation is missing. Please regenerate and continue.');
            return null;
        }

        const sameQuotationPayment =
            paymentRequest?.quotationNumber &&
            quotation?.quotationNumber &&
            paymentRequest.quotationNumber === quotation.quotationNumber;
        if (sameQuotationPayment) {
            const existingStatus = normalizePaymentStatus(paymentRequest?.status);
            if (
                existingStatus === 'PENDING' ||
                existingStatus === 'PAID' ||
                existingStatus === 'VERIFIED'
            ) {
                return paymentRequest;
            }
        }

        setLoading(true);
        try {
            const res = await fetch(`${API_URL}/sales/payment/create`, {
                method: 'POST',
                headers: getAuthHeaders(true),
                body: JSON.stringify({
                    quotationNumber: quotation.quotationNumber,
                    businessName: formData.businessName,
                    contactEmail: formData.email,
                    contactPhone: formData.phone,
                    amount: Number(quotation.pricing.subtotal || 0),
                    gstAmount: Number(quotation.pricing.gst || 0),
                    totalAmount: Number(quotation.pricing.total || 0),
                    salesId: mode === 'sales' ? salesId : null,
                    metadata: {
                        type: 'TENANT_ONBOARDING',
                        onboardingSource: onboardingPaymentSource,
                        createdByRole: actorRole || undefined,
                        planId: formData.planId,
                        productCode: formData.productCode,
                        addOnIds: effectiveAddOnIds,
                        region: formData.region,
                        gstin: formData.gstin
                            ? String(formData.gstin).trim().toUpperCase()
                            : undefined,
                    },
                }),
            });

            if (!res.ok) {
                const raw = await res.text();
                let message = 'Failed to create payment request';
                try {
                    const parsed = raw ? JSON.parse(raw) : null;
                    if (parsed?.message) message = Array.isArray(parsed.message) ? parsed.message.join(', ') : parsed.message;
                } catch {
                    if (raw) message = raw;
                }
                setStepError(message);
                return null;
            }

            const created = await res.json();
            setPaymentRequest(created);
            return created;
        } catch (err) {
            setStepError('Network error while creating payment request');
            return null;
        } finally {
            setLoading(false);
        }
    };

    const parseApiErrorMessage = async (res: Response, fallback: string) => {
        const raw = await res.text();
        if (!raw) return fallback;
        try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed?.message)) {
                return parsed.message.join(', ');
            }
            if (typeof parsed?.message === 'string') {
                return parsed.message;
            }
            if (typeof parsed?.error === 'string') {
                return parsed.error;
            }
        } catch {
            return raw || fallback;
        }
        return fallback;
    };

    const loadRazorpayScript = async () => {
        if (typeof window === 'undefined') return false;
        if (window.Razorpay) return true;

        return new Promise<boolean>((resolve) => {
            const script = document.createElement('script');
            script.src = 'https://checkout.razorpay.com/v1/checkout.js';
            script.async = true;
            script.onload = () => resolve(true);
            script.onerror = () => resolve(false);
            document.body.appendChild(script);
        });
    };

    const markPaymentFailed = async (reason: string, code?: string) => {
        if (!paymentRequest?.id) return;
        try {
            const res = await fetch(`${API_URL}/sales/payment/${paymentRequest.id}/mark-failed`, {
                method: 'POST',
                headers: getAuthHeaders(true),
                body: JSON.stringify({
                    reason,
                    code: code || 'PAYMENT_FAILED',
                    source: 'RAZORPAY',
                }),
            });
            if (res.ok) {
                const updated = await res.json();
                setPaymentRequest(updated);
            }
        } catch {
            // Best effort; do not block UI on failure mark.
        }
    };

    const checkGstinOnboardingStatus = async (): Promise<string | null> => {
        if (!formData.hasGST) return null;
        const gstin = String(formData.gstin || '').trim().toUpperCase();
        if (!gstin || gstin.length !== 15) return null;

        try {
            const res = await fetch(
                `${API_URL}/sales/onboarding/gstin-status/${encodeURIComponent(gstin)}`,
                {
                    headers: getAuthHeaders(),
                },
            );
            if (!res.ok) {
                return null;
            }
            const payload = await res.json();
            const state = String(payload?.state || '').toUpperCase();
            if (state === 'ALREADY_ACTIVE' || state === 'ACTIVATION_PENDING') {
                return payload?.message || 'GSTIN cannot be used for new onboarding.';
            }
            return null;
        } catch {
            return null;
        }
    };

    const [validationErrors, setValidationErrors] = useState<any>({});

    const validateEmail = (email: string) => {
        const value = email.trim().toLowerCase();
        if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(value)) return false;
        if (value.includes('..')) return false;
        const [local, domain] = value.split('@');
        if (!local || !domain) return false;
        if (local.startsWith('.') || local.endsWith('.')) return false;
        if (domain.startsWith('.') || domain.endsWith('.')) return false;
        if (domain.includes('..')) return false;
        return true;
    };
    const validateContactPerson = (name: string) => {
        const value = name.trim();
        if (!value) return false;
        if (value.includes('@')) return false;
        // Accept common name characters and spacing; reject email-like/special formats.
        return /^[A-Za-z][A-Za-z .'-]{1,99}$/.test(value);
    };
    const validatePhone = (phone: string) => /^[6-9]\d{9}$/.test(phone);
    const validateGSTIN = (gstin: string) => /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstin);

    // An add-on is included only when all of its feature keys are already enabled in the selected plan.
    // No hardcoded plan-name behavior (e.g., Enterprise) so optional add-ons remain selectable.
    function isAddOnIncluded(plan: any, addon: any) {
        if (!plan || !addon) return false;
        const addonFeatures = Array.isArray(addon.features) ? addon.features : [];
        const addonFeatureKeys = addonFeatures
            .map((f: any) => String(f?.featureKey || '').trim())
            .filter(Boolean);

        // Count/resource add-ons (no feature keys) should stay optional.
        if (addonFeatureKeys.length === 0) return false;

        const planFeatures = Array.isArray(plan.features) ? plan.features : [];
        const enabledPlanKeys = new Set(
            planFeatures
                .filter((f: any) => f?.isEnabled !== false)
                .map((f: any) => String(f?.featureKey || '').trim())
                .filter(Boolean)
        );

        return addonFeatureKeys.every((key: string) => enabledPlanKeys.has(key));
    }

    const emailPatternInvalid = Boolean(formData.email) && !validateEmail(formData.email);
    const contactPersonInvalid = Boolean(formData.contactPerson) && !validateContactPerson(formData.contactPerson);
    const selectedPlan = plans.find((p) => p.id === formData.planId);
    const isTrialPlanSelected = isTrialPlan(formData.planId);
    const paymentStatus = normalizePaymentStatus(paymentRequest?.status);
    const isPaymentPending = paymentStatus === 'PENDING';
    const isPaymentCompleted = isPaymentCompletedStatus(paymentRequest?.status);
    const isPaymentFailed = paymentStatus === 'FAILED';
    const paymentStatusLabel = isPaymentCompleted
        ? paymentStatus === 'VERIFIED'
            ? '✅ Verified'
            : '✅ Paid'
        : paymentStatus === 'FAILED'
            ? '❌ Failed'
            : paymentStatus === 'PENDING'
                ? '⏳ Pending Payment'
                : paymentStatus
                    ? `ℹ ${paymentStatus}`
                    : '⏳ Pending Payment';
    const paymentStatusClass = isPaymentCompleted
        ? 'text-emerald-400'
        : paymentStatus === 'FAILED'
            ? 'text-rose-400'
            : paymentStatus === 'PENDING'
                ? 'text-yellow-400'
                : 'text-[var(--text-secondary)]';
    const effectiveAddOnIds: string[] = [];

    const selectedAddOns = addOns.filter((addon) => effectiveAddOnIds.includes(addon.id));
    const scalePackBoost = selectedAddOns.reduce((total, addon) => {
        const isCount = String(addon?.type || '').toUpperCase() === 'COUNT';
        const isScalePack = /scale\s*pack/i.test(String(addon?.name || ''));
        return isCount && isScalePack ? total + 1 : total;
    }, 0);
    const toLimit = (value: unknown, fallback: number) => {
        const parsed = Number(value);
        if (Number.isFinite(parsed) && parsed > 0) return parsed;
        return fallback;
    };

    const baseUserLimit = isTrialPlanSelected
        ? 50
        : toLimit(selectedPlan?.userLimit ?? selectedPlan?.config?.limits?.users, 1);
    const baseBranchLimit = isTrialPlanSelected
        ? 20
        : toLimit(selectedPlan?.branchLimit ?? selectedPlan?.config?.limits?.branches, 1);
    const totalUserLimit = baseUserLimit + scalePackBoost;
    const totalBranchLimit = baseBranchLimit + scalePackBoost;
    const isUserLimitUnlimited = totalUserLimit >= 999999;
    const isBranchLimitUnlimited = totalBranchLimit >= 999999;
    const additionalUserLimit = isUserLimitUnlimited
        ? Number.POSITIVE_INFINITY
        : Math.max(totalUserLimit - 1, 0);
    const additionalBranchLimit = isBranchLimitUnlimited
        ? Number.POSITIVE_INFINITY
        : Math.max(totalBranchLimit - 1, 0);
    const additionalUserLimitLabel = Number.isFinite(additionalUserLimit)
        ? String(additionalUserLimit)
        : 'Unlimited';
    const additionalBranchLimitLabel = Number.isFinite(additionalBranchLimit)
        ? String(additionalBranchLimit)
        : 'Unlimited';
    const userProvisionLimitReached =
        Number.isFinite(additionalUserLimit) &&
        initialUsers.length >= additionalUserLimit;
    const branchProvisionLimitReached =
        Number.isFinite(additionalBranchLimit) &&
        initialBranches.length >= additionalBranchLimit;
    const canUseOfflinePayment = onboardingPaymentSource !== 'SELF';
    const vmBillxUpiId = parseUpiIdFromQrData(paymentRequest?.qrCodeData);
    const canCreateAdditionalTenantAdmins =
        actorRole === 'SUPER_ADMIN' || actorRole === 'SALES_EXECUTIVE';

    useEffect(() => {
        if (!canUseOfflinePayment && paymentMode !== 'GATEWAY') {
            setPaymentMode('GATEWAY');
            return;
        }
        if (canUseOfflinePayment && paymentMode === 'GATEWAY') {
            setPaymentMode('VMBILLX_QR');
        }
    }, [canUseOfflinePayment, paymentMode]);

    useEffect(() => {
        const method = String(paymentRequest?.paymentMethod || '')
            .trim()
            .toUpperCase();
        if (method === 'CASH' && canUseOfflinePayment) {
            setPaymentMode('CASH');
            return;
        }
        if (
            (method === 'UPI_QR' || method === 'UPI' || method === 'QR' || method === 'UPI/QR') &&
            canUseOfflinePayment
        ) {
            setPaymentMode('VMBILLX_QR');
            return;
        }
        if (method) {
            setPaymentMode('GATEWAY');
        }
    }, [paymentRequest?.paymentMethod, canUseOfflinePayment]);

    useEffect(() => {
        if (
            paymentMode !== 'VMBILLX_QR' ||
            !paymentRequest?.qrCodeData ||
            !qrCanvasRef.current
        ) {
            return;
        }

        void QRCode.toCanvas(qrCanvasRef.current, paymentRequest.qrCodeData, {
            width: 220,
            margin: 1,
            color: {
                dark: '#0f172a',
                light: '#ffffff',
            },
        }).catch(() => {
            // Keep UI usable even if QR render fails.
        });
    }, [paymentMode, paymentRequest?.qrCodeData]);

    const updateBranchDraft = (
        branchId: string,
        field: keyof Omit<BranchDraft, 'id'>,
        value: string,
    ) => {
        setStepError('');
        setInitialBranches((prev) =>
            prev.map((branch) =>
                branch.id === branchId
                    ? {
                        ...branch,
                        [field]:
                            field === 'code'
                                ? sanitizeBranchCode(value)
                                : value,
                    }
                    : branch,
            ),
        );
    };

    const addBranchDraft = () => {
        setStepError('');
        if (
            Number.isFinite(additionalBranchLimit) &&
            initialBranches.length >= additionalBranchLimit
        ) {
            setStepError(
                `Selected plan allows only ${additionalBranchLimit} additional branch(es) beyond main branch.`,
            );
            return;
        }
        setInitialBranches((prev) => [
            ...prev,
            {
                id: createDraftId(),
                name: '',
                code: '',
                address: '',
                phone: '',
                email: '',
                gstin: '',
            },
        ]);
    };

    const removeBranchDraft = (branchId: string) => {
        setStepError('');
        setInitialBranches((prev) =>
            prev.filter((branch) => branch.id !== branchId),
        );
        setInitialUsers((prev) =>
            prev.map((user) =>
                user.branchTarget === branchId
                    ? { ...user, branchTarget: MAIN_BRANCH_CODE }
                    : user,
            ),
        );
    };

    const updateUserDraft = (
        userId: string,
        field: keyof Omit<UserDraft, 'id'>,
        value: string,
    ) => {
        setStepError('');
        setInitialUsers((prev) =>
            prev.map((user) =>
                user.id === userId
                    ? { ...user, [field]: value }
                    : user,
            ),
        );
    };

    const addUserDraft = () => {
        setStepError('');
        if (
            Number.isFinite(additionalUserLimit) &&
            initialUsers.length >= additionalUserLimit
        ) {
            setStepError(
                `Selected plan allows only ${additionalUserLimit} additional user(s) beyond tenant admin.`,
            );
            return;
        }
        setInitialUsers((prev) => [
            ...prev,
            {
                id: createDraftId(),
                email: '',
                password: '',
                phone: '',
                role: 'TENANT_USER',
                branchTarget: MAIN_BRANCH_CODE,
            },
        ]);
    };

    const removeUserDraft = (userId: string) => {
        setStepError('');
        setInitialUsers((prev) => prev.filter((user) => user.id !== userId));
    };

    const branchTargetOptions = [
        { value: MAIN_BRANCH_CODE, label: 'Main Branch (MAIN)' },
        ...initialBranches.map((branch) => {
            const previewCode =
                sanitizeBranchCode(branch.code) ||
                branchCodeBaseFromName(branch.name) ||
                'AUTO';
            const labelName = String(branch.name || '').trim() || 'New Branch';
            return {
                value: branch.id,
                label: `${labelName} (${previewCode})`,
            };
        }),
    ];

    const buildProvisioningPayload = () => {
        if (
            Number.isFinite(additionalBranchLimit) &&
            initialBranches.length > additionalBranchLimit
        ) {
            throw new Error(
                `Additional branch limit exceeded. Allowed: ${additionalBranchLimit}.`,
            );
        }

        if (
            Number.isFinite(additionalUserLimit) &&
            initialUsers.length > additionalUserLimit
        ) {
            throw new Error(
                `Additional user limit exceeded. Allowed: ${additionalUserLimit}.`,
            );
        }

        const usedCodes = new Set<string>([MAIN_BRANCH_CODE]);
        const usedNames = new Set<string>();
        const branchCodeById = new Map<string, string>();
        const branchPayload: Array<{
            name: string;
            code?: string;
            address?: string;
            phone?: string;
            email?: string;
            gstin?: string;
        }> = [];

        for (let index = 0; index < initialBranches.length; index += 1) {
            const branch = initialBranches[index];
            const name = String(branch.name || '').trim().replace(/\s+/g, ' ');
            if (!name) {
                throw new Error(`Branch ${index + 1}: name is required.`);
            }

            const normalizedName = name.toLowerCase();
            if (usedNames.has(normalizedName)) {
                throw new Error(`Duplicate branch name: '${name}'.`);
            }
            usedNames.add(normalizedName);

            const code = resolveUniqueBranchCode(branch.code, name, usedCodes);
            if (!code) {
                throw new Error(`Branch '${name}': unable to assign unique code.`);
            }
            usedCodes.add(code);
            branchCodeById.set(branch.id, code);

            const email = String(branch.email || '').trim().toLowerCase();
            if (email && !validateEmail(email)) {
                throw new Error(`Branch '${name}': invalid email address.`);
            }

            const normalizedPhone = normalizePhone(branch.phone);

            branchPayload.push({
                name,
                code,
                address: String(branch.address || '').trim() || undefined,
                phone: normalizedPhone || undefined,
                email: email || undefined,
                gstin: String(branch.gstin || '').trim().toUpperCase() || undefined,
            });
        }

        const seenEmails = new Set<string>();
        const adminEmail = String(formData.email || '').trim().toLowerCase();
        if (adminEmail) {
            seenEmails.add(adminEmail);
        }

        const userPayload: Array<{
            email: string;
            password: string;
            phone?: string;
            role: TenantUserRole;
            branchCode?: string;
        }> = [];

        for (let index = 0; index < initialUsers.length; index += 1) {
            const user = initialUsers[index];
            const email = String(user.email || '').trim().toLowerCase();
            const password = String(user.password || '').trim();

            if (!email) {
                throw new Error(`Additional user ${index + 1}: email is required.`);
            }
            if (!validateEmail(email)) {
                throw new Error(
                    `Additional user ${index + 1}: invalid email address.`,
                );
            }
            if (seenEmails.has(email)) {
                throw new Error(
                    `Duplicate user email found: '${email}'. Use unique emails.`,
                );
            }
            seenEmails.add(email);

            if (!password || password.length < 6) {
                throw new Error(
                    `Additional user ${index + 1}: password must be at least 6 characters.`,
                );
            }

            const role: TenantUserRole =
                user.role === 'TENANT_ADMIN' ? 'TENANT_ADMIN' : 'TENANT_USER';
            if (role === 'TENANT_ADMIN' && !canCreateAdditionalTenantAdmins) {
                throw new Error(
                    `Additional user ${index + 1}: only super admin or sales executive can create tenant admins.`,
                );
            }

            let branchCode = MAIN_BRANCH_CODE;
            if (user.branchTarget && user.branchTarget !== MAIN_BRANCH_CODE) {
                const mapped = branchCodeById.get(user.branchTarget);
                if (!mapped) {
                    throw new Error(
                        `Additional user ${index + 1}: selected branch is invalid.`,
                    );
                }
                branchCode = mapped;
            }

            userPayload.push({
                email,
                password,
                phone: normalizePhone(user.phone) || undefined,
                role,
                branchCode,
            });
        }

        return {
            initialBranches: branchPayload,
            initialUsers: userPayload,
        };
    };

    const handleNext = async () => {
        if (isOnboardingBlocked) return;
        setStepError('');

        if (currentStep === 1) {
            const errors: any = {};
            if (!formData.businessName) errors.businessName = 'Business Name is required';
            if (!formData.contactPerson) errors.contactPerson = 'Contact Person is required';
            else if (!validateContactPerson(formData.contactPerson)) errors.contactPerson = 'Enter a valid person name (not an email)';

            if (!formData.email) errors.email = 'Email is required';
            else if (!validateEmail(formData.email)) errors.email = 'Invalid email format';

            if (!formData.phone) errors.phone = 'Phone is required';
            else if (!validatePhone(formData.phone)) errors.phone = 'Invalid phone number (10 digits)';

            if (!formData.state) errors.state = 'State is required';

            if (formData.hasGST) {
                if (!formData.gstin) errors.gstin = 'GSTIN is required';
                else if (!validateGSTIN(formData.gstin)) errors.gstin = 'Invalid GSTIN format';
            }
            if (gstError) errors.gstin = gstError;

            if (formData.hasGST && !errors.gstin) {
                const gstStatusError = await checkGstinOnboardingStatus();
                if (gstStatusError) errors.gstin = gstStatusError;
            }

            // Address Validation
            if (!formData.pincode) errors.pincode = 'Pincode is required';
            if (!formData.city) errors.city = 'City is required';
            if (!formData.street) errors.street = 'Street is required';
            if (!formData.locality) errors.locality = 'Locality is required';


            if (Object.keys(errors).length > 0) {
                setValidationErrors(errors);
                setStepError('Please correct the highlighted fields before continuing.');
                // Clear errors automatically after 3 seconds or handle on change
                setTimeout(() => setValidationErrors({}), 5000);
                return;
            }

            if (isSelfRegistration) {
                await generateQuotation();
                setCurrentStep(4);
                return;
            }
        }

        if (currentStep === 2) {
            if (!formData.planId) {
                setStepError('Please select a plan to continue.');
                return;
            }
            await generateQuotation();
            setCurrentStep(4);
            return;
        }

        if (currentStep === 3) {
            await generateQuotation();
        }

        if (currentStep === 4) {
            if (isTrialPlanSelected) {
                setCurrentStep(6);
                return;
            }
            const sameQuotationPayment =
                paymentRequest?.quotationNumber &&
                quotation?.quotationNumber &&
                paymentRequest.quotationNumber === quotation.quotationNumber;

            if (sameQuotationPayment) {
                if (isPaymentCompletedStatus(paymentRequest?.status)) {
                    setCurrentStep(6);
                    return;
                }
                if (normalizePaymentStatus(paymentRequest?.status) === 'PENDING') {
                    setCurrentStep(5);
                    return;
                }
            }

            const createdPayment = await createPaymentRequest();
            if (!createdPayment) {
                return;
            }
            if (isPaymentCompletedStatus(createdPayment?.status)) {
                setCurrentStep(6);
                return;
            }
            setCurrentStep(5);
            return;
        }

        setCurrentStep(prev => prev + 1);
    };

    const handleBack = () => {
        if (isSelfRegistration && currentStep === 4) {
            setCurrentStep(1);
            return;
        }
        if (currentStep === 4) {
            setCurrentStep(2);
            return;
        }
        if (currentStep === 6 && isTrialPlanSelected) {
            setCurrentStep(4);
            return;
        }
        if (!isTrialPlanSelected && isPaymentCompleted) {
            if (currentStep === 6) {
                setCurrentStep(5);
                return;
            }
            if (currentStep === 5) {
                setStepError('Payment already marked as paid. Plan and pricing steps are locked.');
                return;
            }
        }
        setCurrentStep(prev => Math.max(1, prev - 1));
    };

    const handleSubmit = async (autoTriggeredByGateway = false): Promise<boolean> => {
        if (isOnboardingBlocked) {
            setStepError(onboardingStatusMessage);
            return false;
        }

        if (!formData.locality) {
            setStepError('Locality is required');
            return false;
        }

        if (!formData.password || formData.password.length < 6) {
            setStepError('Password must be at least 6 characters');
            return false;
        }

        let provisioningPayload: {
            initialBranches: Array<{
                name: string;
                code?: string;
                address?: string;
                phone?: string;
                email?: string;
                gstin?: string;
            }>;
            initialUsers: Array<{
                email: string;
                password: string;
                phone?: string;
                role: TenantUserRole;
                branchCode?: string;
            }>;
        };

        try {
            provisioningPayload = buildProvisioningPayload();
        } catch (error: any) {
            setStepError(
                error?.message || 'Please fix branch/user provisioning inputs.',
            );
            return false;
        }

        setLoading(true);
        try {
            const isTrial = isTrialPlanSelected;
            const storedUser = typeof window !== 'undefined' ? localStorage.getItem('user') : null;
            const adminId = mode === 'admin' && storedUser ? JSON.parse(storedUser).id : null;
            const registerTenantUrl = isSelfRegistration
                ? `${API_URL}/sales-public/register-tenant`
                : `${API_URL}/sales/register-tenant`;
            const res = await fetch(registerTenantUrl, {
                method: 'POST',
                headers: getAuthHeaders(true),
                body: JSON.stringify({
                    salesId: mode === 'admin' ? null : salesId,
                    createdById: adminId,
                    name: formData.businessName,
                    contactPerson: formData.contactPerson,
                    businessType: formData.businessType,
                    phone: formData.phone,
                    productCode: formData.productCode,
                    planId: isTrial ? null : formData.planId,
                    isTrial: isTrial,
                    email: formData.email,
                    password: formData.password,
                    region: formData.region,
                    paymentRequestId: paymentRequest?.id || undefined,
                    quotationNumber: paymentRequest?.quotationNumber || quotation?.quotationNumber || undefined,
                    addOnIds: effectiveAddOnIds,
                    street: formData.street,
                    locality: formData.locality,
                    city: formData.city,
                    state: formData.state,
                    stateCode: formData.stateCode,
                    pincode: formData.pincode,
                    gstin: formData.gstin,
                    initialBranches: provisioningPayload.initialBranches,
                    initialUsers: provisioningPayload.initialUsers,
                })
            });

            if (res.ok) {
                alert(isTrial ? 'Trial Activated Successfully!' : 'Tenant Onboarded Successfully!');
                router.push(onSuccessRedirect || (isSelfRegistration ? '/auth/login' : '/sales/dashboard'));
                return true;
            } else {
                const message = await parseApiErrorMessage(
                    res,
                    'Failed to onboard tenant',
                );
                if (autoTriggeredByGateway) {
                    setStepError(
                        message ||
                        'Tenant activation failed because of the payment failure.',
                    );
                } else {
                    alert('Error: ' + message);
                }
                return false;
            }
        } catch (error) {
            if (autoTriggeredByGateway) {
                setStepError('Tenant activation failed because of the payment failure.');
            } else {
                alert('Network error');
            }
            return false;
        } finally {
            setLoading(false);
        }
    };

    const handleManualMarkAsPaid = async (method: 'CASH' | 'UPI_QR') => {
        if (!paymentRequest?.id) {
            setStepError('Payment request is missing. Please regenerate quotation.');
            return;
        }

        setStepError('');
        setLoading(true);
        try {
            const res = await fetch(`${API_URL}/sales/payment/${paymentRequest.id}/mark-paid`, {
                method: 'POST',
                headers: getAuthHeaders(true),
                body: JSON.stringify({
                    paymentMethod: method,
                    transactionId: `${method}-${Date.now()}`,
                }),
            });

            if (!res.ok) {
                const message = await parseApiErrorMessage(
                    res,
                    'Failed to mark payment as paid',
                );
                setStepError(message);
                return;
            }

            const updated = await res.json();
            setPaymentRequest(updated);
            setCurrentStep(6);
        } catch {
            setStepError(
                method === 'CASH'
                    ? 'Failed to update cash payment status'
                    : 'Failed to update VM BillX QR payment status',
            );
        } finally {
            setLoading(false);
        }
    };

    const handleCashMarkAsPaid = async () => {
        await handleManualMarkAsPaid('CASH');
    };

    const handleQrMarkAsPaid = async () => {
        await handleManualMarkAsPaid('UPI_QR');
    };

    const handleGatewayPayment = async () => {
        if (!paymentRequest?.id) {
            setStepError('Payment request is missing. Please regenerate quotation.');
            return;
        }
        if (!formData.password || formData.password.length < 6) {
            setStepError(
                'Set tenant admin password (minimum 6 characters) before online payment to activate immediately.',
            );
            return;
        }

        setStepError('');
        setGatewayBusy(true);

        try {
            const hasSdk = await loadRazorpayScript();
            if (!hasSdk || !window.Razorpay) {
                setStepError('Payment gateway SDK failed to load.');
                await markPaymentFailed(
                    'Payment gateway SDK failed to load',
                    'GATEWAY_SDK_LOAD_FAILED',
                );
                setGatewayBusy(false);
                return;
            }

            const orderRes = await fetch(
                `${API_URL}/sales/payment/${paymentRequest.id}/gateway/order`,
                {
                    method: 'POST',
                    headers: getAuthHeaders(true),
                },
            );

            if (!orderRes.ok) {
                const message = await parseApiErrorMessage(
                    orderRes,
                    'Failed to initialize payment gateway',
                );
                setStepError(message);
                await markPaymentFailed(message, 'GATEWAY_ORDER_FAILED');
                setGatewayBusy(false);
                return;
            }

            const orderPayload = await orderRes.json();
            if (orderPayload?.alreadyCompleted) {
                setPaymentRequest((prev: any) => ({
                    ...(prev || {}),
                    status: orderPayload?.status || 'VERIFIED',
                }));
                const activated = await handleSubmit(true);
                if (!activated) {
                    setStepError('Tenant activation failed because of the payment failure.');
                }
                setGatewayBusy(false);
                return;
            }

            const razorpay = new window.Razorpay({
                key: orderPayload.keyId,
                amount: orderPayload.amount,
                currency: orderPayload.currency || 'INR',
                name: orderPayload.businessName || 'VMark Ledger',
                description: orderPayload.description || 'Tenant subscription payment',
                order_id: orderPayload.orderId,
                prefill: {
                    name: formData.businessName,
                    email: formData.email,
                    contact: formData.phone,
                },
                theme: { color: '#2563eb' },
                modal: {
                    ondismiss: async () => {
                        await markPaymentFailed(
                            'Payment cancelled by user',
                            'GATEWAY_CANCELLED',
                        );
                        setStepError(
                            'Tenant activation failed because of the payment failure.',
                        );
                        setGatewayBusy(false);
                    },
                },
                handler: async (response: {
                    razorpay_order_id: string;
                    razorpay_payment_id: string;
                    razorpay_signature: string;
                }) => {
                    try {
                        const confirmRes = await fetch(
                            `${API_URL}/sales/payment/${paymentRequest.id}/gateway/confirm`,
                            {
                                method: 'POST',
                                headers: getAuthHeaders(true),
                                body: JSON.stringify({
                                    razorpayOrderId: response.razorpay_order_id,
                                    razorpayPaymentId: response.razorpay_payment_id,
                                    razorpaySignature: response.razorpay_signature,
                                }),
                            },
                        );

                        if (!confirmRes.ok) {
                            const message = await parseApiErrorMessage(
                                confirmRes,
                                'Tenant activation failed because of the payment failure.',
                            );
                            await markPaymentFailed(message, 'GATEWAY_CONFIRM_FAILED');
                            setStepError(
                                'Tenant activation failed because of the payment failure.',
                            );
                            return;
                        }

                        const updated = await confirmRes.json();
                        setPaymentRequest(updated);

                        const activated = await handleSubmit(true);
                        if (!activated) {
                            setStepError(
                                'Tenant activation failed because of the payment failure.',
                            );
                        }
                    } catch {
                        await markPaymentFailed(
                            'Tenant activation failed because of the payment failure.',
                            'GATEWAY_CONFIRM_EXCEPTION',
                        );
                        setStepError(
                            'Tenant activation failed because of the payment failure.',
                        );
                    } finally {
                        setGatewayBusy(false);
                    }
                },
            });

            razorpay.on('payment.failed', async () => {
                await markPaymentFailed(
                    'Tenant activation failed because of the payment failure.',
                    'GATEWAY_PAYMENT_FAILED',
                );
                setStepError(
                    'Tenant activation failed because of the payment failure.',
                );
                setGatewayBusy(false);
            });

            razorpay.open();
        } catch {
            await markPaymentFailed(
                'Tenant activation failed because of the payment failure.',
                'GATEWAY_RUNTIME_FAILED',
            );
            setStepError('Tenant activation failed because of the payment failure.');
            setGatewayBusy(false);
        }
    };

    return (
        <div className="max-w-4xl mx-auto p-4 md:p-8">
            <GlassCard variant="cosmos">
                {stepError && (
                    <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-500">
                        {stepError}
                    </div>
                )}
                {isOnboardingBlocked && (
                    <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-500">
                        {onboardingStatusMessage}
                    </div>
                )}
                {/* Step 1: Business Information */}
                {currentStep === 1 && (
                    <div className="space-y-6">
                        <h2 className="text-2xl font-bold text-[var(--text-primary)] mb-4">Business Information</h2>

                        {!isSelfRegistration && (
                            <div className="rounded-lg border border-[var(--border-primary)] bg-[var(--card-bg)] p-4">
                                <label className="text-sm text-[var(--text-secondary)] mb-2 block">
                                    Product
                                </label>
                                <select
                                    value={formData.productCode}
                                    onChange={(e) => handleChange('productCode', normalizeProductCode(e.target.value))}
                                    className="w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 py-2 text-sm text-[var(--text-primary)]"
                                >
                                    {products.map((product) => (
                                        <option key={product.code} value={product.code}>
                                            {product.label} ({product.code})
                                        </option>
                                    ))}
                                </select>
                                <p className="mt-2 text-xs text-[var(--text-secondary)]">
                                    Plan list is filtered by selected product.
                                </p>
                            </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="min-h-[92px]">
                                <Input
                                    label="Business Name *"
                                    value={formData.businessName}
                                    onChange={(e) => handleChange('businessName', e.target.value)}
                                    placeholder="e.g., Krishna Stores"
                                />
                                <div className="min-h-[16px]">
                                    {validationErrors.businessName && <p className="text-red-500 text-xs">{validationErrors.businessName}</p>}
                                </div>
                            </div>

                            <div className="min-h-[92px]">
                                <Input
                                    label="Contact Person *"
                                    value={formData.contactPerson}
                                    onChange={(e) => handleChange('contactPerson', e.target.value)}
                                    placeholder="Owner name"
                                />
                                <div className="min-h-[16px]">
                                    {validationErrors.contactPerson && <p className="text-red-500 text-xs">{validationErrors.contactPerson}</p>}
                                    {!validationErrors.contactPerson && contactPersonInvalid && (
                                        <p className="text-red-500 text-xs">Enter a valid person name (not an email)</p>
                                    )}
                                </div>
                            </div>

                            <div className="min-h-[92px]">
                                <Input
                                    label="Email *"
                                    type="email"
                                    value={formData.email}
                                    onChange={(e) => handleChange('email', e.target.value)}
                                    placeholder="email@example.com"
                                />
                                <div className="min-h-[16px] mt-1">
                                    {validationErrors.email && <p className="text-red-500 text-xs">{validationErrors.email}</p>}
                                    {!validationErrors.email && emailPatternInvalid && <p className="text-red-500 text-xs">Invalid email format</p>}
                                </div>
                            </div>

                            <div className="min-h-[92px]">
                                <Input
                                    label="Phone *"
                                    value={formData.phone}
                                    onChange={(e) => {
                                        const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                                        handleChange('phone', val);
                                    }}
                                    placeholder="+91 98765 43210"
                                />
                                <div className="min-h-[16px] mt-1">
                                    {validationErrors.phone && <p className="text-red-500 text-xs">{validationErrors.phone}</p>}
                                </div>
                            </div>

                            <Input
                                label="Login Password *"
                                type="password"
                                value={formData.password}
                                onChange={(e) => handleChange('password', e.target.value)}
                                placeholder="Create a strong password"
                            />

                            {/* GST ... */}


                            {/* GST Availability Question - FIRST */}
                            <div className="col-span-full bg-[var(--primary)]/10 p-4 rounded-lg border border-[var(--primary)]/30">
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
                                        className="w-5 h-5 mt-0.5 text-[var(--primary)] rounded focus:ring-[var(--primary)]"
                                    />
                                    <div className="flex-1">
                                        <span className="text-[var(--text-primary)] font-medium text-base">Does your business have GST registration?</span>
                                        <p className="text-sm text-[var(--text-secondary)] mt-1">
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
                                        locality: formData.locality,
                                        region: formData.region
                                    }}
                                    onChange={(field, value) => {
                                        handleChange(field, value);
                                    }}
                                    showGSTIN={formData.hasGST}
                                    gstin={formData.gstin}
                                    onGSTChange={(val) => handleChange('gstin', val)}
                                    gstError={gstError || validationErrors.gstin}
                                />
                                {(validationErrors.pincode || validationErrors.locality || validationErrors.city || validationErrors.state || validationErrors.street) && (
                                    <div className="mt-2 space-y-1">
                                        {validationErrors.pincode && <p className="text-red-500 text-xs">{validationErrors.pincode}</p>}
                                        {validationErrors.locality && <p className="text-red-500 text-xs">{validationErrors.locality}</p>}
                                        {validationErrors.city && <p className="text-red-500 text-xs">{validationErrors.city}</p>}
                                        {validationErrors.state && <p className="text-red-500 text-xs">{validationErrors.state}</p>}
                                        {validationErrors.street && <p className="text-red-500 text-xs">{validationErrors.street}</p>}
                                    </div>
                                )}
                                <div className="mt-2 space-y-1">
                                    {!formData.locality && <p className="text-red-500 text-xs">Locality is required</p>}
                                    {!formData.street && <p className="text-red-500 text-xs">Street is required</p>}
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm text-[var(--text-secondary)]">Industry Type</label>
                                <select
                                    value={formData.businessType}
                                    onChange={(e) => handleChange('businessType', e.target.value)}
                                    className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2.5 text-[var(--text-primary)] focus:ring-2 focus:ring-[var(--primary)] outline-none transition-all"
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
                                    isOnboardingBlocked ||
                                    !formData.businessName ||
                                    !formData.contactPerson ||
                                    contactPersonInvalid ||
                                    !formData.email ||
                                    emailPatternInvalid ||
                                    !formData.phone ||
                                    !formData.password ||
                                    // Pincode and valid address required
                                    (!formData.pincode || !formData.locality || !formData.city || !formData.state || !formData.street) ||
                                    (formData.hasGST && (!formData.gstin || !!gstError))
                                }
                            >
                                {isSelfRegistration ? 'Next: Preview Activation →' : 'Next: Select Plan →'}
                            </Button>
                        </div>
                    </div>
                )
                }

                {/* Step 2: Plan Selection */}
                {
                    currentStep === 2 && (
                        <div className="space-y-6">
                            <h2 className="text-2xl font-bold text-[var(--text-primary)] mb-4">Choose Your Plan</h2>

                            {!isSelfRegistration && (
                                <div className="rounded-lg border border-[var(--border-primary)] bg-[var(--card-bg)] p-4">
                                    <label className="text-sm text-[var(--text-secondary)] mb-2 block">
                                        Product
                                    </label>
                                    <select
                                        value={formData.productCode}
                                        onChange={(e) => handleChange('productCode', normalizeProductCode(e.target.value))}
                                        className="w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 py-2 text-sm text-[var(--text-primary)]"
                                    >
                                        {products.map((product) => (
                                            <option key={product.code} value={product.code}>
                                                {product.label} ({product.code})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {/* Plan Cards */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {plans.map(plan => {
                                    const yearlyPrice = getPlanYearlyPrice(plan);
                                    const isStarter = plan.name.toLowerCase() === 'starter';
                                    const isTrial = String(plan?.name || '').toLowerCase() === 'trial';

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
                                                    {isTrial && <span className="text-[10px] uppercase font-bold tracking-wider bg-indigo-500 text-white px-2 py-1 rounded">Free</span>}
                                                </div>

                                                {isTrial ? (
                                                    <div className="text-3xl font-bold text-[var(--primary)] mb-4">Free</div>
                                                ) : (
                                                    <div className="mb-4">
                                                        <div className="text-3xl font-bold text-[var(--primary)]">
                                                            ₹{yearlyPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / year
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Limits Grid */}
                                                <div className="grid grid-cols-3 gap-2 mb-4 text-xs font-semibold text-[var(--text-secondary)] bg-[var(--bg-secondary)] p-2 rounded">
                                                    <div className="text-center">
                                                        <div className="text-[var(--text-primary)] mb-0.5">{plan.userLimit || plan.config?.limits?.users || '-'}</div>
                                                        <div>Users</div>
                                                    </div>
                                                    <div className="text-center border-l border-[var(--border-primary)]">
                                                        <div className="text-[var(--text-primary)] mb-0.5">{plan.branchLimit || plan.config?.limits?.branches || '-'}</div>
                                                        <div>Branch</div>
                                                    </div>
                                                    <div className="text-center border-l border-[var(--border-primary)]">
                                                        <div className="text-[var(--text-primary)] mb-0.5">{plan.invoiceLimit || plan.config?.limits?.invoices || '-'}</div>
                                                        <div>Inv/Yr</div>
                                                    </div>
                                                </div>

                                                <ul className="space-y-2 text-xs text-[var(--text-secondary)] mb-4 flex-1">
                                                    {(() => {
                                                        // New schema: plan.features is array of { featureKey: string, isEnabled: boolean }
                                                        // Old schema fallback: plan.config.features is array of strings
                                                        const features = plan.features?.map((f: any) => f.featureKey) || plan.config?.features || [];
                                                        return (Array.isArray(features) ? features : []).slice(0, 8).map((f: string, i: number) => (
                                                            <li key={i} className="flex gap-2">
                                                                <span className="text-indigo-500">✓</span>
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
                                    Next: Review Quotation →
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
                            <div className="text-sm bg-[var(--primary)]/20 text-[var(--primary)] px-3 py-1 rounded-full border border-[var(--primary)]/30">
                                Plan: {selectedPlan?.name}
                            </div>
                        </div>

                        {isTrialPlanSelected && (
                            <div className="bg-indigo-900/20 border border-indigo-500/30 p-4 rounded-lg mb-4 text-center">
                                <p className="text-indigo-500 font-medium">✨ All features are fully unlocked for your 7-Day Trial!</p>
                            </div>
                        )}

                        <div className={`grid grid-cols-1 md:grid-cols-2 gap-4 ${isTrialPlanSelected ? 'opacity-50 pointer-events-none grayscale' : ''}`}>
                            {addOns.map(addon => {
                                const isIncluded = selectedPlan ? isAddOnIncluded(selectedPlan, addon) : false;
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
                                        className={`cursor-pointer p-4 rounded-lg border-2 transition-all h-full relative 
                                            ${isIncluded
                                                ? 'border-indigo-500 bg-indigo-500/10 opacity-90 cursor-default shadow-[0_0_10px_rgba(99,102,241,0.1)]'
                                                : formData.addOnIds.includes(addon.id)
                                                    ? 'border-[var(--primary)] bg-transparent shadow-sm'
                                                    : 'border-[var(--border-primary)] bg-[var(--card-bg)] hover:border-[var(--primary)]/50'
                                            }`}
                                    >
                                        {isIncluded && (
                                            <div className="absolute top-2 right-2 flex gap-2">
                                                <span className="bg-indigo-500 text-white text-[10px] uppercase font-bold px-2 py-0.5 rounded">Included</span>
                                            </div>
                                        )}
                                        <div className="flex justify-between items-start h-full">
                                            <div>
                                                <h4 className="font-semibold text-[var(--text-primary)] pr-16">{addon.name}</h4>
                                                <p className="text-xs text-[var(--text-secondary)] mt-1">{addon.description}</p>
                                            </div>
                                            <div className="text-right shrink-0 ml-2 mt-6">
                                                {isIncluded ? (
                                                    <div className="text-lg font-bold text-indigo-500">Free</div>
                                                ) : (
                                                    <>
                                                        <div className="text-lg font-bold text-[var(--primary)]">
                                                            ₹{getAddonYearlyPrice(addon).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                        </div>
                                                        <div className="text-xs text-[var(--text-muted)]">/year</div>
                                                        <div className="text-[10px] text-[var(--text-muted)] mt-1">
                                                            ₹{getAddonMonthlyPrice(addon).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / month
                                                        </div>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                        {!addOns.length && !isTrialPlanSelected && (
                            <div className="rounded border border-[var(--card-border)] bg-[var(--bg-secondary)] p-3 text-sm text-[var(--text-muted)]">
                                No add-ons mapped for this selected plan.
                            </div>
                        )}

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
                                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[var(--primary)] mx-auto mb-4"></div>
                                    <p className="text-[var(--text-muted)]">Generating quotation...</p>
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
                                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[var(--primary)] mx-auto mb-4"></div>
                                    <p className="text-[var(--text-muted)]">Creating payment request...</p>
                                </div>
                            ) : (
                                <>
                                    <div className="text-center mb-6">
                                        <h2 className="text-3xl font-bold text-[var(--text-primary)] mb-2">Payment Required</h2>
                                        <p className="text-[var(--text-secondary)]">
                                            Complete payment to continue tenant activation
                                        </p>
                                    </div>

                                    <div className="bg-[var(--primary)]/10 p-6 rounded-lg border border-[var(--primary)]/30 text-center">
                                        <p className="text-[var(--text-secondary)] text-sm mb-2">Total Amount</p>
                                        <p className="text-5xl font-bold text-[var(--primary)]">₹{Number(paymentRequest.totalAmount).toFixed(2)}</p>
                                        <p className="text-[var(--text-muted)] text-sm mt-2">Quotation #{paymentRequest.quotationNumber}</p>
                                        <p className={`text-sm mt-3 ${paymentStatusClass}`}>
                                            Status: {paymentStatusLabel}
                                        </p>
                                    </div>

                                    <div className="bg-[var(--card-bg)] border border-[var(--border-primary)] p-4 rounded-lg">
                                        <h3 className="font-semibold text-[var(--text-primary)] mb-3">
                                            Tenant Admin Password
                                        </h3>
                                        <Input
                                            label="Password *"
                                            type="password"
                                            value={formData.password}
                                            onChange={(e) => handleChange('password', e.target.value)}
                                            placeholder="Minimum 6 characters"
                                        />
                                        <p className="text-xs text-[var(--text-muted)] mt-2">
                                            {canUseOfflinePayment
                                                ? 'Required before final tenant activation.'
                                                : 'Required for immediate tenant activation after successful online payment.'}
                                        </p>
                                    </div>

                                    <div className="bg-[var(--card-bg)] border border-[var(--border-primary)] p-4 rounded-lg">
                                        <h3 className="font-semibold text-[var(--text-primary)] mb-3">
                                            Choose Payment Method
                                        </h3>
                                        <div className={`grid gap-3 ${canUseOfflinePayment ? 'md:grid-cols-2' : 'grid-cols-1'}`}>
                                            {!canUseOfflinePayment && (
                                                <button
                                                    type="button"
                                                    onClick={() => setPaymentMode('GATEWAY')}
                                                    className={`rounded-lg border px-4 py-3 text-left transition ${paymentMode === 'GATEWAY'
                                                        ? 'border-[var(--primary)] bg-[var(--primary)]/10'
                                                        : 'border-[var(--border-primary)] bg-[var(--bg-secondary)]'
                                                        }`}
                                                >
                                                    <p className="font-semibold text-[var(--text-primary)]">Online Gateway</p>
                                                    <p className="text-xs text-[var(--text-secondary)] mt-1">
                                                        Razorpay checkout. On success, tenant activates immediately.
                                                    </p>
                                                </button>
                                            )}
                                            {canUseOfflinePayment && (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={() => setPaymentMode('CASH')}
                                                        className={`rounded-lg border px-4 py-3 text-left transition ${paymentMode === 'CASH'
                                                            ? 'border-[var(--primary)] bg-[var(--primary)]/10'
                                                            : 'border-[var(--border-primary)] bg-[var(--bg-secondary)]'
                                                            }`}
                                                    >
                                                        <p className="font-semibold text-[var(--text-primary)]">Cash</p>
                                                        <p className="text-xs text-[var(--text-secondary)] mt-1">
                                                            Collect cash and then mark this payment as paid.
                                                        </p>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setPaymentMode('VMBILLX_QR')}
                                                        className={`rounded-lg border px-4 py-3 text-left transition ${paymentMode === 'VMBILLX_QR'
                                                            ? 'border-[var(--primary)] bg-[var(--primary)]/10'
                                                            : 'border-[var(--border-primary)] bg-[var(--bg-secondary)]'
                                                            }`}
                                                    >
                                                        <p className="font-semibold text-[var(--text-primary)]">VM BillX QR</p>
                                                        <p className="text-xs text-[var(--text-secondary)] mt-1">
                                                            Collect payment by scanning VM BillX UPI QR.
                                                        </p>
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                        {!canUseOfflinePayment && (
                                            <p className="text-xs text-[var(--text-muted)] mt-3">
                                                Self onboarding accepts online gateway payment only.
                                            </p>
                                        )}
                                    </div>

                                    {canUseOfflinePayment && paymentMode === 'VMBILLX_QR' && (
                                        <div className="bg-[var(--card-bg)] border border-[var(--border-primary)] p-4 rounded-lg">
                                            <div className="flex flex-col items-center gap-3">
                                                {paymentRequest?.qrCodeData ? (
                                                    <canvas ref={qrCanvasRef} className="rounded-lg border border-[var(--border-primary)] bg-white p-2" />
                                                ) : (
                                                    <p className="text-sm text-[var(--text-secondary)]">
                                                        QR code is not available for this payment request.
                                                    </p>
                                                )}
                                                {vmBillxUpiId && (
                                                    <p className="text-xs text-[var(--text-secondary)]">
                                                        UPI ID: <span className="font-semibold text-[var(--text-primary)]">{vmBillxUpiId}</span>
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    <div className="bg-[var(--card-bg)] border border-[var(--border-primary)] p-4 rounded-lg">
                                        <p className="text-sm text-[var(--text-secondary)]">
                                            {isPaymentCompleted
                                                ? 'Payment captured. Continue activation.'
                                                : paymentMode === 'CASH'
                                                    ? 'Collect cash payment, then click "Mark as Paid (Cash)".'
                                                    : paymentMode === 'VMBILLX_QR'
                                                        ? 'Collect payment using VM BillX QR, then click "Mark as Paid (QR)".'
                                                        : 'Use online payment to activate tenant immediately after successful transaction.'}
                                        </p>
                                        {isPaymentFailed && (
                                            <p className="text-sm text-rose-400 mt-2">
                                                Tenant activation failed because of the payment failure.
                                            </p>
                                        )}
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                                        {!isPaymentCompleted ? (
                                            <Button
                                                variant="secondary"
                                                onClick={handleBack}
                                                disabled={loading || gatewayBusy}
                                            >
                                                ← Back
                                            </Button>
                                        ) : (
                                            <p className="text-sm text-[var(--text-muted)]">
                                                Plan selection is locked after payment.
                                            </p>
                                        )}

                                        <div className="flex items-center gap-2">
                                            {isPaymentCompleted && (
                                                <Button
                                                    onClick={() => {
                                                        setStepError('');
                                                        setCurrentStep(6);
                                                    }}
                                                >
                                                    Proceed to Activation →
                                                </Button>
                                            )}
                                            {!isPaymentCompleted && paymentMode === 'CASH' && (
                                                <Button
                                                    onClick={handleCashMarkAsPaid}
                                                    disabled={!canUseOfflinePayment || loading || gatewayBusy}
                                                    className="bg-[var(--primary)] hover:opacity-90 transition-opacity"
                                                >
                                                    {loading ? 'Marking as Paid...' : '✓ Mark as Paid (Cash)'}
                                                </Button>
                                            )}
                                            {!isPaymentCompleted && paymentMode === 'VMBILLX_QR' && (
                                                <Button
                                                    onClick={handleQrMarkAsPaid}
                                                    disabled={!canUseOfflinePayment || loading || gatewayBusy}
                                                    className="bg-[var(--primary)] hover:opacity-90 transition-opacity"
                                                >
                                                    {loading ? 'Marking as Paid...' : '✓ Mark as Paid (QR)'}
                                                </Button>
                                            )}
                                            {!isPaymentCompleted && paymentMode === 'GATEWAY' && (
                                                <Button
                                                    onClick={handleGatewayPayment}
                                                    disabled={loading || gatewayBusy}
                                                    className="bg-[var(--primary)] hover:opacity-90 transition-opacity"
                                                >
                                                    {gatewayBusy ? 'Opening Gateway...' : 'Pay & Activate Now'}
                                                </Button>
                                            )}
                                        </div>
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
                            <p className="text-[var(--text-secondary)]">
                                Set tenant admin credentials and optionally pre-create branches and users from selected plan limits.
                            </p>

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

                            {!isTrialPlanSelected && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] p-3">
                                        <p className="text-xs text-[var(--text-secondary)]">Additional Branch Slots</p>
                                        <p className="text-lg font-semibold text-[var(--text-primary)]">
                                            {initialBranches.length} / {additionalBranchLimitLabel}
                                        </p>
                                        <p className="text-[11px] text-[var(--text-muted)] mt-1">
                                            Main branch is auto-created separately.
                                        </p>
                                    </div>
                                    <div className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] p-3">
                                        <p className="text-xs text-[var(--text-secondary)]">Additional User Slots</p>
                                        <p className="text-lg font-semibold text-[var(--text-primary)]">
                                            {initialUsers.length} / {additionalUserLimitLabel}
                                        </p>
                                        <p className="text-[11px] text-[var(--text-muted)] mt-1">
                                            Tenant admin account uses one primary user slot.
                                        </p>
                                    </div>
                                </div>
                            )}

                            {!isTrialPlanSelected && (
                                <div className="rounded-lg border border-[var(--border-primary)] bg-[var(--card-bg)] p-4 space-y-3">
                                    <div className="flex items-center justify-between gap-3">
                                        <div>
                                            <h4 className="font-semibold text-[var(--text-primary)]">Additional Branches</h4>
                                            <p className="text-xs text-[var(--text-secondary)]">
                                                Use this to pre-create billing branches at onboarding time.
                                            </p>
                                        </div>
                                        <Button
                                            type="button"
                                            variant="secondary"
                                            onClick={addBranchDraft}
                                            disabled={branchProvisionLimitReached}
                                        >
                                            + Add Branch
                                        </Button>
                                    </div>

                                    {Number.isFinite(additionalBranchLimit) && additionalBranchLimit === 0 && (
                                        <p className="text-xs text-amber-500">
                                            This plan does not include extra branches. Choose a higher plan to unlock more branch slots.
                                        </p>
                                    )}

                                    {initialBranches.map((branch, index) => (
                                        <div
                                            key={branch.id}
                                            className="rounded border border-[var(--border-primary)] bg-[var(--bg-secondary)] p-3 space-y-2"
                                        >
                                            <div className="flex items-center justify-between">
                                                <p className="text-xs font-semibold text-[var(--text-secondary)]">
                                                    Branch #{index + 1}
                                                </p>
                                                <button
                                                    type="button"
                                                    onClick={() => removeBranchDraft(branch.id)}
                                                    className="text-xs text-red-500 hover:text-red-400"
                                                >
                                                    Remove
                                                </button>
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                                <input
                                                    value={branch.name}
                                                    onChange={(e) =>
                                                        updateBranchDraft(
                                                            branch.id,
                                                            'name',
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="Branch name *"
                                                    className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 text-sm text-[var(--text-primary)]"
                                                />
                                                <input
                                                    value={branch.code}
                                                    onChange={(e) =>
                                                        updateBranchDraft(
                                                            branch.id,
                                                            'code',
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="Branch code (optional)"
                                                    className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 text-sm text-[var(--text-primary)]"
                                                />
                                                <input
                                                    value={branch.address}
                                                    onChange={(e) =>
                                                        updateBranchDraft(
                                                            branch.id,
                                                            'address',
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="Address (optional)"
                                                    className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 text-sm text-[var(--text-primary)]"
                                                />
                                                <input
                                                    value={branch.phone}
                                                    onChange={(e) =>
                                                        updateBranchDraft(
                                                            branch.id,
                                                            'phone',
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="Phone (optional)"
                                                    className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 text-sm text-[var(--text-primary)]"
                                                />
                                                <input
                                                    value={branch.email}
                                                    onChange={(e) =>
                                                        updateBranchDraft(
                                                            branch.id,
                                                            'email',
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="Email (optional)"
                                                    className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 text-sm text-[var(--text-primary)]"
                                                />
                                                <input
                                                    value={branch.gstin}
                                                    onChange={(e) =>
                                                        updateBranchDraft(
                                                            branch.id,
                                                            'gstin',
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="GSTIN (optional)"
                                                    className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 text-sm text-[var(--text-primary)]"
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {!isTrialPlanSelected && (
                                <div className="rounded-lg border border-[var(--border-primary)] bg-[var(--card-bg)] p-4 space-y-3">
                                    <div className="flex items-center justify-between gap-3">
                                        <div>
                                            <h4 className="font-semibold text-[var(--text-primary)]">Additional Tenant Users</h4>
                                            <p className="text-xs text-[var(--text-secondary)]">
                                                Create tenant users/admins now and map them to branch-level billing access.
                                            </p>
                                            {!canCreateAdditionalTenantAdmins && (
                                                <p className="text-[11px] text-amber-500 mt-1">
                                                    Tenant admin creation is restricted to super admin or sales executive accounts.
                                                </p>
                                            )}
                                        </div>
                                        <Button
                                            type="button"
                                            variant="secondary"
                                            onClick={addUserDraft}
                                            disabled={userProvisionLimitReached}
                                        >
                                            + Add User
                                        </Button>
                                    </div>

                                    {Number.isFinite(additionalUserLimit) && additionalUserLimit === 0 && (
                                        <p className="text-xs text-amber-500">
                                            This plan has no extra user slots beyond tenant admin.
                                        </p>
                                    )}

                                    {initialUsers.map((user, index) => (
                                        <div
                                            key={user.id}
                                            className="rounded border border-[var(--border-primary)] bg-[var(--bg-secondary)] p-3 space-y-2"
                                        >
                                            <div className="flex items-center justify-between">
                                                <p className="text-xs font-semibold text-[var(--text-secondary)]">
                                                    User #{index + 1}
                                                </p>
                                                <button
                                                    type="button"
                                                    onClick={() => removeUserDraft(user.id)}
                                                    className="text-xs text-red-500 hover:text-red-400"
                                                >
                                                    Remove
                                                </button>
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                                <input
                                                    value={user.email}
                                                    onChange={(e) =>
                                                        updateUserDraft(
                                                            user.id,
                                                            'email',
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="User email *"
                                                    className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 text-sm text-[var(--text-primary)]"
                                                />
                                                <input
                                                    value={user.password}
                                                    onChange={(e) =>
                                                        updateUserDraft(
                                                            user.id,
                                                            'password',
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="Password (min 6) *"
                                                    className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 text-sm text-[var(--text-primary)]"
                                                />
                                                <input
                                                    value={user.phone}
                                                    onChange={(e) =>
                                                        updateUserDraft(
                                                            user.id,
                                                            'phone',
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="Phone (optional)"
                                                    className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 text-sm text-[var(--text-primary)]"
                                                />
                                                <select
                                                    value={user.role}
                                                    onChange={(e) =>
                                                        updateUserDraft(
                                                            user.id,
                                                            'role',
                                                            e.target.value,
                                                        )
                                                    }
                                                    className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 text-sm text-[var(--text-primary)]"
                                                >
                                                    <option value="TENANT_USER">
                                                        Tenant User
                                                    </option>
                                                    {canCreateAdditionalTenantAdmins && (
                                                        <option value="TENANT_ADMIN">
                                                            Tenant Admin
                                                        </option>
                                                    )}
                                                </select>
                                                <select
                                                    value={user.branchTarget}
                                                    onChange={(e) =>
                                                        updateUserDraft(
                                                            user.id,
                                                            'branchTarget',
                                                            e.target.value,
                                                        )
                                                    }
                                                    className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-3 py-2 text-sm text-[var(--text-primary)] md:col-span-2"
                                                >
                                                    {branchTargetOptions.map((option) => (
                                                        <option
                                                            key={option.value}
                                                            value={option.value}
                                                        >
                                                            {option.label}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <div className="bg-indigo-900/20 border border-indigo-500/30 rounded-lg p-4">
                                <h4 className="font-semibold text-indigo-400 mb-2">✓ Ready to Activate</h4>
                                <ul className="text-sm text-[var(--text-secondary)] space-y-1">
                                    <li>• Business: {formData.businessName}</li>
                                    <li>• Plan: {selectedPlan?.name}</li>
                                    {!isTrialPlanSelected && (
                                        <>
                                            <li>• Additional branches: {initialBranches.length}</li>
                                            <li>• Additional users: {initialUsers.length}</li>
                                        </>
                                    )}
                                    <li>• Total: ₹{Number(quotation?.pricing?.total || 0).toFixed(2)}/year</li>
                                </ul>
                            </div>

                            <div className="flex justify-between pt-4">
                                <Button variant="secondary" onClick={handleBack}>
                                    ← Back
                                </Button>
                                <Button
                                    variant="cosmos"
                                    onClick={() => {
                                        void handleSubmit();
                                    }}
                                    disabled={loading || !formData.password}
                                    className="w-full sm:w-auto"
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
