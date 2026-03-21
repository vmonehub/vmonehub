'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { ArrowLeft, ArrowRight, Check, Loader2, ShieldCheck, Zap } from 'lucide-react';
import { getAuthTenantIdFromStorage, getTokenFromStorage } from '@/lib/auth/token';
import { useSystemState } from '@/context/SystemStateContext';
import { useTenantCapabilities } from '@/context/TenantCapabilitiesContext';
import { useShop } from '@/context/ShopContext';
import { appConfirm, appNotify } from '@/lib/appDialog';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
const SALES_CONTACT_EMAIL = process.env.NEXT_PUBLIC_SALES_CONTACT_EMAIL || 'sales@vmonehub.com';
const SALES_CONTACT_PHONE = process.env.NEXT_PUBLIC_SALES_CONTACT_PHONE || '';

declare global {
    interface Window {
        Razorpay?: any;
    }
}

type PlanCode = 'STARTER' | 'STANDARD' | 'PREMIUM' | 'OTHER';

interface Plan {
    id: string;
    name: string;
    description?: string;
    yearlyPrice?: number;
    userLimit?: number;
    branchLimit?: number;
    invoiceLimit?: number;
    config?: any;
    features?: Array<{ featureKey?: string; isEnabled?: boolean }>;
}

interface PricingPreview {
    subtotal: number;
    gst: number;
    total: number;
    plan?: {
        name?: string;
        yearlyBasePrice?: number;
        grossAmount?: number;
        discountPercent?: number;
        discountAmount?: number;
        termYears?: number;
    };
    termYears?: number;
}

type UpgradeMigrationMode =
    | 'CONTINUE_TRIAL_DATA'
    | 'START_FRESH'
    | 'CONTINUE_EXTERNAL_SYSTEM';
type SubscriptionStep = 'select' | 'review' | 'payment' | 'success';

const PLAN_ORDER: Record<string, number> = {
    STARTER: 1,
    STANDARD: 2,
    PREMIUM: 3,
};

const UNLIMITED_LIMIT = 999999;

const DEFAULT_TERMS = [
    { years: 1, discountPercent: 0 },
    { years: 2, discountPercent: 10 },
    { years: 3, discountPercent: 18 },
];

const SUBSCRIPTION_STEPS: Array<{
    key: SubscriptionStep;
    label: string;
    description: string;
}> = [
    { key: 'select', label: 'Choose Plan', description: 'Pick plan and duration' },
    { key: 'review', label: 'Review Price', description: 'Confirm tax and final amount' },
    { key: 'payment', label: 'Complete Payment', description: 'Pay and verify securely' },
    { key: 'success', label: 'Activation', description: 'Plan is activated' },
];

const PAYMENT_POLL_INTERVAL_MS = 3000;
const PAYMENT_POLL_SLOW_NOTICE_MS = 30000;
const PAYMENT_POLL_TIMEOUT_MS = 90000;

const isPremiumPlanLabel = (value: unknown) =>
    String(value || '')
        .trim()
        .toUpperCase()
        .includes('PREMIUM');

const toNumber = (value: unknown, fallback = 0) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
};

const formatInr = (value: number) =>
    `₹${Number(value || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

const firstFiniteNumber = (...values: unknown[]) => {
    for (const value of values) {
        const n = Number(value);
        if (Number.isFinite(n)) return n;
    }
    return 0;
};

const asObject = (value: unknown): Record<string, any> => {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
        return value as Record<string, any>;
    }
    if (typeof value === 'string') {
        try {
            const parsed = JSON.parse(value);
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                return parsed as Record<string, any>;
            }
        } catch {
            return {};
        }
    }
    return {};
};

const getPlanConfig = (plan: Plan) => asObject(plan?.config);

const normalizePlanCode = (plan: Plan): PlanCode => {
    const config = getPlanConfig(plan);
    const fromConfig = String(config.code || '').trim().toUpperCase();
    if (fromConfig === 'STARTER' || fromConfig === 'STANDARD' || fromConfig === 'PREMIUM') {
        return fromConfig as PlanCode;
    }
    const fromName = String(plan.name || '').trim().toUpperCase();
    if (fromName.includes('STARTER')) return 'STARTER';
    if (fromName.includes('STANDARD')) return 'STANDARD';
    if (fromName.includes('PREMIUM')) return 'PREMIUM';
    return 'OTHER';
};

const getPlanTerms = (plan: Plan) => {
    const config = getPlanConfig(plan);
    const pricing = asObject(config.pricing);
    const terms = Array.isArray(pricing.terms)
        ? pricing.terms
        : DEFAULT_TERMS;

    const normalized = terms
        .map((row: any) => ({
            years: Math.max(1, Math.floor(toNumber(row?.years, 1))),
            discountPercent: Math.min(100, Math.max(0, toNumber(row?.discountPercent, 0))),
        }))
        .sort((a: any, b: any) => a.years - b.years);

    const unique = new Map<number, { years: number; discountPercent: number }>();
    normalized.forEach((row: any) => unique.set(row.years, row));
    return Array.from(unique.values());
};

const calculatePlanPrice = (plan: Plan, termYears: number) => {
    const config = getPlanConfig(plan);
    const pricing = asObject(config.pricing);
    const yearlyBasePrice = Math.max(
        0,
        toNumber(pricing.yearlyBasePrice, toNumber(plan.yearlyPrice, 0)),
    );
    const terms = getPlanTerms(plan);
    const selected =
        terms.find((term) => term.years === termYears) ||
        terms.find((term) => term.years === 1) ||
        terms[0];

    const gross = yearlyBasePrice * selected.years;
    const discountAmount = (gross * selected.discountPercent) / 100;
    const net = gross - discountAmount;

    return {
        yearlyBasePrice,
        gross,
        discountPercent: selected.discountPercent,
        discountAmount,
        termYears: selected.years,
        net,
        terms,
    };
};

const getPlanLimits = (plan: Plan) => {
    const config = getPlanConfig(plan);
    const limits = asObject(config.limits);
    const usersRaw = Math.max(
        0,
        Math.floor(
            firstFiniteNumber(
                limits.users,
                limits.userLimit,
                plan.userLimit,
                0,
            ),
        ),
    );
    const branchesRaw = Math.max(
        0,
        Math.floor(
            firstFiniteNumber(
                limits.branches,
                limits.branchLimit,
                plan.branchLimit,
                0,
            ),
        ),
    );
    const invoicesRaw = Math.max(
        0,
        Math.floor(
            firstFiniteNumber(
                limits.invoicesPerYear,
                limits.invoiceLimit,
                plan.invoiceLimit,
                0,
            ),
        ),
    );
    const usersUnlimited = Boolean(limits.usersUnlimited) || usersRaw >= UNLIMITED_LIMIT;
    const branchesUnlimited = Boolean(limits.branchesUnlimited) || branchesRaw >= UNLIMITED_LIMIT;
    const invoicesUnlimited = Boolean(limits.invoicesPerYearUnlimited) || invoicesRaw >= UNLIMITED_LIMIT;

    return {
        users: usersRaw,
        usersUnlimited,
        branches: branchesRaw,
        branchesUnlimited,
        invoicesPerYear: invoicesRaw,
        invoicesPerYearUnlimited: invoicesUnlimited,
    };
};

const getPlanHighlights = (plan: Plan) => {
    const config = getPlanConfig(plan);
    const modules = asObject(config.modules);
    const planCode = normalizePlanCode(plan);
    const showBasicHighlights = !['STANDARD', 'PREMIUM'].includes(planCode);
    const highlights: string[] = [];

    if (showBasicHighlights && modules.contacts?.basic) highlights.push('Basic Contacts');
    if (modules.contacts?.advanced) highlights.push('Advanced Contacts');
    if (modules.contacts?.bulk) highlights.push('Contacts Bulk Import');

    if (showBasicHighlights && modules.inventory?.basic) highlights.push('Basic Inventory');
    if (modules.inventory?.advanced) highlights.push('Advanced Inventory');
    if (modules.inventory?.bulk) highlights.push('Inventory Bulk Import');

    if (showBasicHighlights && modules.purchases?.basic) highlights.push('Basic Purchases');
    if (modules.purchases?.advanced) highlights.push('Advanced Purchases');

    if (showBasicHighlights && modules.expenses?.basic) highlights.push('Basic Expenses');
    if (modules.expenses?.advanced) highlights.push('Advanced Expenses');

    if (showBasicHighlights && modules.reports?.basic) highlights.push('Basic Reports');
    if (modules.reports?.advanced) highlights.push('Advanced Reports');

    if (showBasicHighlights && modules.billing?.basic) highlights.push('Basic Billing');
    if (modules.billing?.advanced) highlights.push('Advanced Billing');
    if (
        ['STANDARD', 'PREMIUM'].includes(planCode) &&
        (modules.billing?.advanced || modules.billing?.basic)
    ) {
        highlights.push('Invoice Sharing');
        highlights.push('WhatsApp Reminders');
    }

    if (modules.einvoice?.enabled) {
        highlights.push(`eInvoice (${toNumber(modules.einvoice?.monthlyLimit, 0)}/month)`);
    }
    if (modules.einvoice?.advanced) {
        highlights.push('Advanced eInvoice');
    }
    if (modules.eway?.enabled) {
        highlights.push(`eWay Bill (${toNumber(modules.eway?.monthlyLimit, 0)}/month)`);
    }
    if (modules.eway?.advanced) {
        highlights.push('Advanced eWay Bill');
    }

    return highlights;
};

function SubscriptionPageContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { showServerError } = useSystemState();
    const { refreshCapabilities } = useTenantCapabilities();
    const { fetchShopDetails } = useShop();

    const [loading, setLoading] = useState(true);
    const [plans, setPlans] = useState<Plan[]>([]);
    const [tenantDetails, setTenantDetails] = useState<any>(null);
    const [resolvedSubscription, setResolvedSubscription] = useState<any>(null);

    const [selectedPlanId, setSelectedPlanId] = useState('');
    const [selectedTermYears, setSelectedTermYears] = useState(1);
    const [preview, setPreview] = useState<PricingPreview | null>(null);

    const [step, setStep] = useState<SubscriptionStep>('select');
    const [busy, setBusy] = useState(false);
    const [paymentRequest, setPaymentRequest] = useState<any>(null);
    const [isPolling, setIsPolling] = useState(false);
    const [paymentStatusMessage, setPaymentStatusMessage] = useState('Payment not started.');
    const [paymentStatusIssue, setPaymentStatusIssue] = useState<'none' | 'network' | 'timeout'>('none');
    const activationHandledRef = useRef(false);
    const wasTrialAtLoadRef = useRef(false);
    const pollingStartedAtRef = useRef<number | null>(null);

    const [requiresMigrationChoice, setRequiresMigrationChoice] = useState(false);
    const [migrationMode, setMigrationMode] = useState<UpgradeMigrationMode>('CONTINUE_TRIAL_DATA');
    const [migrationPrefix, setMigrationPrefix] = useState('INV');
    const [migrationLastInvoiceNumber, setMigrationLastInvoiceNumber] = useState('');
    const [migrationSubmitting, setMigrationSubmitting] = useState(false);

    const isExpiredRedirect = searchParams.get('expired') === '1';

    const currentPlanName = resolvedSubscription?.plan?.name || tenantDetails?.subscription?.plan?.name || 'N/A';
    const currentPlanId = resolvedSubscription?.plan?.id || tenantDetails?.subscription?.planId || '';
    const trialRetentionUntilLabel = useMemo(() => {
        if (!tenantDetails?.trialEndDate) return '';
        const base = new Date(tenantDetails.trialEndDate);
        if (Number.isNaN(base.getTime())) return '';
        const retention = new Date(base);
        retention.setDate(retention.getDate() + 30);
        return retention.toLocaleDateString('en-IN');
    }, [tenantDetails?.trialEndDate]);

    useEffect(() => {
        const load = async () => {
            const token = getTokenFromStorage();
            const tenantId = getAuthTenantIdFromStorage();
            if (!token || !tenantId) {
                router.replace('/auth/login');
                return;
            }

            try {
                setLoading(true);
                const [tenantRes, plansRes, resolvedRes] = await Promise.all([
                    fetch(`${API_URL}/tenants/${tenantId}`, {
                        headers: { Authorization: `Bearer ${token}` },
                    }),
                    fetch(`${API_URL}/plans`, {
                        headers: { Authorization: `Bearer ${token}` },
                    }),
                    fetch(`${API_URL}/subscriptions/${tenantId}/resolved`, {
                        headers: { Authorization: `Bearer ${token}` },
                    }),
                ]);

                if (!tenantRes.ok) throw new Error('Unable to load tenant details');
                if (!plansRes.ok) throw new Error('Unable to load plans');

                const tenantPayload = await tenantRes.json();
                const plansPayload = await plansRes.json();
                const resolvedPayload = resolvedRes.ok ? await resolvedRes.json() : null;
                const migrationState = asObject(tenantPayload?.businessConfig).subscriptionMigration;
                const isMigrationRequired =
                    !tenantPayload?.isTrial &&
                    Boolean(asObject(migrationState).required);
                const resolvedCurrentPlanId =
                    resolvedPayload?.plan?.id || tenantPayload?.subscription?.planId || '';

                const filteredPlans = (Array.isArray(plansPayload) ? plansPayload : [])
                    .filter((plan: Plan) => ['STARTER', 'STANDARD', 'PREMIUM'].includes(normalizePlanCode(plan)))
                    .sort((a: Plan, b: Plan) => {
                        const aCode = normalizePlanCode(a);
                        const bCode = normalizePlanCode(b);
                        return (PLAN_ORDER[aCode] || 99) - (PLAN_ORDER[bCode] || 99);
                    });

                setTenantDetails(tenantPayload);
                setResolvedSubscription(resolvedPayload);
                setPlans(filteredPlans);
                wasTrialAtLoadRef.current = Boolean(tenantPayload?.isTrial);
                setRequiresMigrationChoice(isMigrationRequired);

                if (isMigrationRequired) {
                    const prevMode = String(asObject(migrationState).mode || '')
                        .trim()
                        .toUpperCase();
                    if (
                        prevMode === 'CONTINUE_TRIAL_DATA' ||
                        prevMode === 'START_FRESH' ||
                        prevMode === 'CONTINUE_EXTERNAL_SYSTEM'
                    ) {
                        setMigrationMode(prevMode as UpgradeMigrationMode);
                    }
                    const prevPrefix = String(asObject(migrationState).prefix || '').trim();
                    if (prevPrefix) {
                        setMigrationPrefix(prevPrefix);
                    }
                    const prevLastNo = Number(asObject(migrationState).lastInvoiceNumber);
                    if (Number.isFinite(prevLastNo) && prevLastNo >= 0) {
                        setMigrationLastInvoiceNumber(String(Math.floor(prevLastNo)));
                    }
                    setStep('success');
                }

                const defaultPlanId =
                    filteredPlans.find((plan) => plan.id === resolvedCurrentPlanId)?.id ||
                    filteredPlans[0]?.id ||
                    '';
                setSelectedPlanId(defaultPlanId);
                setSelectedTermYears(1);
            } catch (error: any) {
                showServerError(error?.message || 'Failed to load subscription data');
            } finally {
                setLoading(false);
            }
        };

        void load();
    }, [router, showServerError]);

    const selectedPlan = useMemo(
        () => plans.find((plan) => plan.id === selectedPlanId) || null,
        [plans, selectedPlanId],
    );

    const resolvedUsageLimits = useMemo(() => {
        const currentPlan =
            plans.find((plan) => plan.id === currentPlanId) ||
            plans.find((plan) => normalizePlanCode(plan) === String(currentPlanName || '').trim().toUpperCase()) ||
            null;
        const currentPlanLimits = currentPlan ? getPlanLimits(currentPlan) : null;
        const usersRaw = Math.max(
            0,
            Math.floor(
                firstFiniteNumber(
                    resolvedSubscription?.limits?.userLimit,
                    resolvedSubscription?.limits?.users,
                    currentPlanLimits?.users,
                    0,
                ),
            ),
        );
        const branchesRaw = Math.max(
            0,
            Math.floor(
                firstFiniteNumber(
                    resolvedSubscription?.limits?.branchLimit,
                    resolvedSubscription?.limits?.branches,
                    currentPlanLimits?.branches,
                    0,
                ),
            ),
        );
        const invoicesRaw = Math.max(
            0,
            Math.floor(
                firstFiniteNumber(
                    resolvedSubscription?.limits?.invoiceLimit,
                    resolvedSubscription?.limits?.invoicesPerYear,
                    resolvedSubscription?.limits?.invoices,
                    currentPlanLimits?.invoicesPerYear,
                    0,
                ),
            ),
        );

        return {
            users: usersRaw,
            usersUnlimited:
                Boolean(resolvedSubscription?.limits?.usersUnlimited) ||
                usersRaw >= UNLIMITED_LIMIT,
            branches: branchesRaw,
            branchesUnlimited:
                Boolean(resolvedSubscription?.limits?.branchesUnlimited) ||
                branchesRaw >= UNLIMITED_LIMIT,
            invoices: invoicesRaw,
            invoicesUnlimited:
                Boolean(resolvedSubscription?.limits?.invoicesPerYearUnlimited) ||
                invoicesRaw >= UNLIMITED_LIMIT,
        };
    }, [plans, currentPlanId, currentPlanName, resolvedSubscription]);

    const selectedPlanPricing = useMemo(() => {
        if (!selectedPlan) return null;
        return calculatePlanPrice(selectedPlan, selectedTermYears);
    }, [selectedPlan, selectedTermYears]);

    const isPremiumSelection = useMemo(() => {
        if (selectedPlan && normalizePlanCode(selectedPlan) === 'PREMIUM') return true;
        if (isPremiumPlanLabel(preview?.plan?.name)) return true;
        return false;
    }, [preview?.plan?.name, selectedPlan]);

    const currentStepIndex = useMemo(
        () => Math.max(0, SUBSCRIPTION_STEPS.findIndex((item) => item.key === step)),
        [step],
    );

    const goToDashboard = useCallback(() => {
        if (typeof window !== 'undefined') {
            window.location.assign('/portal/dashboard?upgraded=1');
            return;
        }
        router.replace('/portal/dashboard');
    }, [router]);

    const completeActivation = useCallback(async () => {
        if (activationHandledRef.current) return;
        activationHandledRef.current = true;
        setIsPolling(false);
        setPaymentStatusIssue('none');
        setPaymentStatusMessage('Payment verified. Activating your plan...');
        pollingStartedAtRef.current = null;
        setStep('success');
        await Promise.allSettled([
            refreshCapabilities(),
            fetchShopDetails(),
        ]);
        if (wasTrialAtLoadRef.current || requiresMigrationChoice) {
            setRequiresMigrationChoice(true);
            return;
        }
        setTimeout(goToDashboard, 1200);
    }, [fetchShopDetails, goToDashboard, refreshCapabilities, requiresMigrationChoice]);

    const checkPaymentStatus = useCallback(async () => {
        const token = getTokenFromStorage();
        if (!token || !paymentRequest?.id) {
            throw new Error('Payment request is not available.');
        }

        const res = await fetch(`${API_URL}/sales/payment/${paymentRequest.id}`, {
            headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok) {
            throw new Error('Unable to fetch latest payment status.');
        }

        const payload = await res.json();
        setPaymentRequest(payload);
        const status = String(payload?.status || '').toUpperCase();

        if (status === 'VERIFIED') {
            await completeActivation();
            return { verified: true as const, status };
        }

        return { verified: false as const, status };
    }, [completeActivation, paymentRequest?.id]);

    useEffect(() => {
        if (!isPolling || !paymentRequest?.id) return;
        if (!pollingStartedAtRef.current) {
            pollingStartedAtRef.current = Date.now();
        }
        setPaymentStatusIssue('none');
        setPaymentStatusMessage((prev) =>
            prev && prev !== 'Payment not started.'
                ? prev
                : 'Waiting for payment verification. This usually takes under 30 seconds.',
        );

        const timer = setInterval(async () => {
            const startedAt = pollingStartedAtRef.current || Date.now();
            const elapsed = Date.now() - startedAt;
            if (elapsed >= PAYMENT_POLL_TIMEOUT_MS) {
                setIsPolling(false);
                setPaymentStatusIssue('timeout');
                setPaymentStatusMessage(
                    'Verification is taking longer than usual. Click "Check Payment Status" below.',
                );
                return;
            }

            try {
                const result = await checkPaymentStatus();
                if (!result.verified && elapsed >= PAYMENT_POLL_SLOW_NOTICE_MS) {
                    setPaymentStatusMessage(
                        'Payment received. Final bank verification can take up to 2 minutes.',
                    );
                }
            } catch {
                setIsPolling(false);
                setPaymentStatusIssue('network');
                setPaymentStatusMessage(
                    'Could not verify payment automatically because of a network issue.',
                );
            }
        }, PAYMENT_POLL_INTERVAL_MS);

        return () => clearInterval(timer);
    }, [checkPaymentStatus, isPolling, paymentRequest?.id]);

    const handleManualStatusCheck = useCallback(async () => {
        if (!paymentRequest?.id) return;
        try {
            setBusy(true);
            setPaymentStatusIssue('none');
            setPaymentStatusMessage('Checking latest payment status...');
            pollingStartedAtRef.current = Date.now();
            const result = await checkPaymentStatus();
            if (!result.verified) {
                setPaymentStatusMessage(
                    'Payment is still pending verification. Please retry after a few seconds.',
                );
                setIsPolling(true);
            }
        } catch (error: any) {
            setPaymentStatusIssue('network');
            setPaymentStatusMessage('Unable to fetch payment status right now. Please retry.');
            showServerError(error?.message || 'Unable to verify payment status');
        } finally {
            setBusy(false);
        }
    }, [checkPaymentStatus, paymentRequest?.id, showServerError]);

    const openContactSales = () => {
        const subject = encodeURIComponent('Enterprise Plan Enquiry');
        const body = encodeURIComponent(
            `Tenant: ${tenantDetails?.name || ''}\nCurrent Plan: ${currentPlanName}\nRequirement: Custom enterprise subscription`,
        );
        const mailTo = `mailto:${SALES_CONTACT_EMAIL}?subject=${subject}&body=${body}`;
        window.open(mailTo, '_blank');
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

    const handlePlanChange = (planId: string) => {
        setSelectedPlanId(planId);
        setSelectedTermYears(1);
        setPreview(null);
        setStep('select');
        setPaymentStatusIssue('none');
        setPaymentStatusMessage('Payment not started.');
        pollingStartedAtRef.current = null;
    };

    const handleReview = async () => {
        const token = getTokenFromStorage();
        const tenantId = getAuthTenantIdFromStorage();
        if (!token || !tenantId || !selectedPlan) return;

        try {
            setBusy(true);
            const res = await fetch(`${API_URL}/tenants/${tenantId}/upgrade/preview`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    planId: selectedPlan.id,
                    region: tenantDetails?.subscription?.region || 'RURAL',
                    hasGST: Boolean(tenantDetails?.gstin),
                    termYears: selectedTermYears,
                }),
            });

            const payload = await res.json();
            if (!res.ok) {
                throw new Error(payload?.message || 'Failed to preview upgrade');
            }
            const resolvedPreviewTermYears = Number(
                payload?.plan?.termYears || payload?.termYears || selectedTermYears,
            );
            if (Number.isFinite(resolvedPreviewTermYears) && resolvedPreviewTermYears > 0) {
                setSelectedTermYears(Math.floor(resolvedPreviewTermYears));
            }

            setPreview(payload);
            setStep('review');
        } catch (error: any) {
            showServerError(error?.message || 'Unable to preview plan pricing');
        } finally {
            setBusy(false);
        }
    };

    const handleProceedPayment = async () => {
        const token = getTokenFromStorage();
        const tenantId = getAuthTenantIdFromStorage();
        if (!token || !tenantId || !selectedPlan) return;
        const resolvedTermYearsForPayment = Math.max(
            1,
            Math.floor(
                Number(
                    preview?.plan?.termYears
                    || preview?.termYears
                    || selectedTermYears
                    || 1,
                ),
            ),
        );

        try {
            setBusy(true);
            const res = await fetch(`${API_URL}/tenants/${tenantId}/upgrade/initiate`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    planId: selectedPlan.id,
                    region: tenantDetails?.subscription?.region || 'RURAL',
                    hasGST: Boolean(tenantDetails?.gstin),
                    termYears: resolvedTermYearsForPayment,
                    email: tenantDetails?.email,
                    phone: tenantDetails?.phone,
                    gstin: tenantDetails?.gstin,
                    contactPerson: tenantDetails?.name || 'Tenant Admin',
                }),
            });

            const payload = await res.json();
            if (!res.ok) {
                throw new Error(payload?.message || 'Failed to initiate payment');
            }
            const resolvedTermYears = Number(
                payload?.pricing?.termYears
                || payload?.paymentRequest?.metadata?.termYears
                || selectedTermYears,
            );
            if (Number.isFinite(resolvedTermYears) && resolvedTermYears > 0) {
                setSelectedTermYears(Math.floor(resolvedTermYears));
            }

            setPaymentRequest(payload.paymentRequest);
            activationHandledRef.current = false;
            pollingStartedAtRef.current = Date.now();
            setPaymentStatusIssue('none');
            setPaymentStatusMessage('Payment initiated. Complete checkout to continue verification.');
            setIsPolling(true);
            setStep('payment');
        } catch (error: any) {
            showServerError(error?.message || 'Unable to initiate payment');
        } finally {
            setBusy(false);
        }
    };

    const handleGatewayPayment = async () => {
        const token = getTokenFromStorage();
        if (!token || !paymentRequest?.id) return;

        try {
            setBusy(true);
            const hasSdk = await loadRazorpayScript();
            if (!hasSdk || !window.Razorpay) {
                throw new Error('Payment gateway SDK failed to load');
            }

            const orderRes = await fetch(`${API_URL}/sales/payment/${paymentRequest.id}/gateway/order`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}` },
            });

            const orderPayload = await orderRes.json();
            if (!orderRes.ok) {
                throw new Error(orderPayload?.message || 'Unable to create payment order');
            }

            if (orderPayload?.alreadyCompleted) {
                setBusy(false);
                if (orderPayload?.status === 'VERIFIED') {
                    await completeActivation();
                } else {
                    setStep('payment');
                    pollingStartedAtRef.current = Date.now();
                    setPaymentStatusIssue('none');
                    setPaymentStatusMessage('Payment is submitted and pending verification.');
                    setIsPolling(true);
                }
                return;
            }

            const razorpay = new window.Razorpay({
                key: orderPayload.keyId,
                amount: orderPayload.amount,
                currency: orderPayload.currency || 'INR',
                name: orderPayload.businessName || 'VM BillX',
                description: orderPayload.description || 'Subscription Upgrade',
                order_id: orderPayload.orderId,
                prefill: {
                    name: tenantDetails?.name || '',
                    email: tenantDetails?.email || '',
                    contact: tenantDetails?.phone || '',
                },
                theme: { color: '#4f46e5' },
                modal: {
                    ondismiss: () => {
                        setBusy(false);
                        setPaymentStatusMessage('Checkout closed. Reopen payment when ready.');
                    },
                },
                handler: async (response: {
                    razorpay_order_id: string;
                    razorpay_payment_id: string;
                    razorpay_signature: string;
                }) => {
                    try {
                        const confirmRes = await fetch(`${API_URL}/sales/payment/${paymentRequest.id}/gateway/confirm`, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                Authorization: `Bearer ${token}`,
                            },
                            body: JSON.stringify({
                                razorpayOrderId: response.razorpay_order_id,
                                razorpayPaymentId: response.razorpay_payment_id,
                                razorpaySignature: response.razorpay_signature,
                            }),
                        });

                        const confirmed = await confirmRes.json();
                        if (!confirmRes.ok) {
                            throw new Error(confirmed?.message || 'Payment confirmation failed');
                        }

                        setPaymentRequest(confirmed);
                        const confirmedStatus = String(confirmed?.status || '').toUpperCase();
                        if (confirmedStatus === 'VERIFIED') {
                            await completeActivation();
                        } else {
                            pollingStartedAtRef.current = Date.now();
                            setPaymentStatusIssue('none');
                            setPaymentStatusMessage(
                                'Payment submitted. Waiting for final verification from bank.',
                            );
                            setIsPolling(true);
                            setStep('payment');
                        }
                    } catch (error: any) {
                        showServerError(error?.message || 'Payment confirmation failed');
                    } finally {
                        setBusy(false);
                    }
                },
            });

            razorpay.on('payment.failed', () => {
                setBusy(false);
                showServerError('Payment failed. Please retry.');
            });
            razorpay.open();
        } catch (error: any) {
            showServerError(error?.message || 'Unable to start payment gateway');
            setBusy(false);
        }
    };

    const handleExportData = () => {
        router.push('/portal/reports?tab=sales');
    };

    const handleApplyMigrationChoice = async () => {
        const token = getTokenFromStorage();
        const tenantId = getAuthTenantIdFromStorage();
        if (!token || !tenantId) return;

        try {
            if (migrationMode === 'START_FRESH') {
                const confirmed = await appConfirm(
                    'This will delete trial invoices, customers, products and related operational data. Company settings will be kept.',
                    {
                        title: 'Start fresh setup?',
                        confirmLabel: 'Delete Trial Data',
                        cancelLabel: 'Cancel',
                        intent: 'danger',
                    },
                );
                if (!confirmed) return;
            }

            const payload: Record<string, unknown> = {
                mode: migrationMode,
            };
            if (migrationMode === 'CONTINUE_EXTERNAL_SYSTEM') {
                const lastNumber = Math.max(
                    0,
                    Math.floor(Number(migrationLastInvoiceNumber || 0)),
                );
                if (!migrationPrefix.trim()) {
                    throw new Error('Invoice prefix is required.');
                }
                payload.prefix = migrationPrefix.trim();
                payload.lastInvoiceNumber = lastNumber;
            }

            setMigrationSubmitting(true);
            const res = await fetch(`${API_URL}/tenants/${tenantId}/upgrade/migration`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(payload),
            });
            const result = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(result?.message || 'Failed to apply migration setup');
            }

            setRequiresMigrationChoice(false);
            await Promise.allSettled([
                refreshCapabilities(),
                fetchShopDetails(),
            ]);
            appNotify('Upgrade setup completed successfully.', 'success');
            goToDashboard();
        } catch (error: any) {
            showServerError(error?.message || 'Failed to complete post-upgrade setup');
        } finally {
            setMigrationSubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className="flex min-h-[70vh] items-center justify-center text-[var(--text-secondary)]">
                <Loader2 className="animate-spin mr-2" size={18} /> Loading subscription plans...
            </div>
        );
    }

    if (!plans.length) {
        return (
            <div className="max-w-xl mx-auto py-16">
                <GlassCard>
                    <h2 className="text-xl font-bold text-[var(--text-primary)]">Plans not configured</h2>
                    <p className="text-sm text-[var(--text-secondary)] mt-2">
                        No Starter/Standard/Premium plans are available. Configure plans in Admin → Plans & Pricing.
                    </p>
                </GlassCard>
            </div>
        );
    }

    return (
        <div className="max-w-7xl mx-auto space-y-6 pb-12">
            {isExpiredRedirect && (
                <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-4 md:p-5 flex gap-3 items-start">
                    <div className="bg-amber-100 p-2 rounded-full text-amber-600 mt-1"><Zap size={18} /></div>
                    <div>
                        <p className="font-bold text-[var(--text-primary)]">Trial expired. Upgrade required.</p>
                        <p className="text-sm text-[var(--text-secondary)] mt-1">
                            Your trial has expired. Your data is safe for 30 days. Upgrade now to continue billing.
                        </p>
                        {trialRetentionUntilLabel && (
                            <p className="text-xs text-[var(--text-secondary)] mt-1">
                                Data retention until: {trialRetentionUntilLabel}
                            </p>
                        )}
                        <div className="mt-3 flex flex-wrap gap-2">
                            <Button variant="cosmos" onClick={() => setStep('select')}>
                                Upgrade Plan
                            </Button>
                            <Button variant="outline" onClick={handleExportData}>
                                Export Data
                            </Button>
                            <Button variant="ghost" onClick={openContactSales}>
                                Contact Support
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            <GlassCard className="p-5 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-black text-[var(--text-primary)]">Subscription</h1>
                        <p className="text-sm text-[var(--text-secondary)] mt-1">Choose Starter, Standard, or Premium with 1/2/3 year terms.</p>
                    </div>
                    <div className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                        Current Plan: {currentPlanName}
                    </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5 text-sm">
                    <div className="rounded-lg border border-[var(--card-border)] p-3">
                        <p className="text-[var(--text-secondary)]">Users</p>
                        <p className="font-bold text-[var(--text-primary)] mt-1">
                            {tenantDetails?._count?.users || 0} / {resolvedUsageLimits.usersUnlimited ? 'Unlimited' : resolvedUsageLimits.users}
                        </p>
                    </div>
                    <div className="rounded-lg border border-[var(--card-border)] p-3">
                        <p className="text-[var(--text-secondary)]">Branches</p>
                        <p className="font-bold text-[var(--text-primary)] mt-1">
                            {tenantDetails?._count?.branches || 0} / {resolvedUsageLimits.branchesUnlimited ? 'Unlimited' : resolvedUsageLimits.branches}
                        </p>
                    </div>
                    <div className="rounded-lg border border-[var(--card-border)] p-3">
                        <p className="text-[var(--text-secondary)]">Invoices</p>
                        <p className="font-bold text-[var(--text-primary)] mt-1">
                            {tenantDetails?._count?.invoices || 0} / {resolvedUsageLimits.invoicesUnlimited ? 'Unlimited' : resolvedUsageLimits.invoices}
                        </p>
                    </div>
                </div>

                <div className="mt-5 rounded-lg border border-[var(--card-border)] p-3">
                    <p className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
                        Upgrade Progress
                    </p>
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">
                        {SUBSCRIPTION_STEPS.map((item, index) => {
                            const isCompleted = index < currentStepIndex;
                            const isActive = index === currentStepIndex;
                            return (
                                <div
                                    key={item.key}
                                    className={`rounded-md border px-3 py-2 ${isActive
                                        ? 'border-indigo-500 bg-indigo-50'
                                        : isCompleted
                                            ? 'border-emerald-300 bg-emerald-50'
                                            : 'border-[var(--card-border)] bg-[var(--card-bg)]'
                                        }`}
                                >
                                    <p className={`text-xs font-bold ${isActive
                                        ? 'text-indigo-700'
                                        : isCompleted
                                            ? 'text-emerald-700'
                                            : 'text-[var(--text-secondary)]'
                                        }`}>
                                        {index + 1}. {item.label}
                                    </p>
                                    <p className="text-[11px] mt-1 text-[var(--text-secondary)]">{item.description}</p>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </GlassCard>

            {step === 'select' && (
                <>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
                        {plans.map((plan) => {
                            const code = normalizePlanCode(plan);
                            const pricing = calculatePlanPrice(plan, selectedPlanId === plan.id ? selectedTermYears : 1);
                            const highlights = getPlanHighlights(plan);
                            const limits = getPlanLimits(plan);
                            const isCurrent = plan.id === currentPlanId;
                            const isSelected = plan.id === selectedPlanId;

                            return (
                                <GlassCard
                                    key={plan.id}
                                    className={`p-5 border-2 transition-all cursor-pointer ${isSelected
                                        ? 'border-indigo-600 bg-gradient-to-br from-indigo-50 to-white ring-2 ring-indigo-500/60 shadow-xl -translate-y-0.5'
                                        : 'border-[var(--card-border)] hover:border-indigo-300 hover:shadow-sm'
                                        } ${isCurrent ? 'bg-emerald-50/40' : ''}`}
                                    onClick={() => handlePlanChange(plan.id)}
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <h3 className="text-xl font-bold text-[var(--text-primary)]">{code === 'OTHER' ? plan.name : code}</h3>
                                            <p className="text-xs text-[var(--text-secondary)] mt-1">{plan.description || 'Plan configuration managed by admin.'}</p>
                                        </div>
                                        <div className="flex gap-1.5">
                                            {isCurrent && (
                                                <span className="rounded-full px-2 py-1 text-[10px] font-bold bg-emerald-600 text-white">CURRENT</span>
                                            )}
                                            {isSelected && (
                                                <span className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-bold bg-indigo-600 text-white">
                                                    <Check size={11} /> SELECTED
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <div className="mt-4">
                                        <p className="text-3xl font-black text-[var(--text-primary)]">₹{pricing.net.toLocaleString('en-IN')}</p>
                                        <p className="text-xs text-[var(--text-secondary)] mt-1">
                                            {pricing.termYears} year{pricing.termYears > 1 ? 's' : ''} • {pricing.discountPercent}% discount
                                        </p>
                                    </div>

                                    <div className="mt-4 space-y-1.5 text-xs text-[var(--text-secondary)]">
                                        <div>Users: {limits.usersUnlimited ? 'Unlimited' : limits.users}</div>
                                        <div>Branches: {limits.branchesUnlimited ? 'Unlimited' : limits.branches}</div>
                                        <div>Invoices/year: {limits.invoicesPerYearUnlimited ? 'Unlimited' : limits.invoicesPerYear}</div>
                                    </div>

                                    <div className="mt-4 space-y-1">
                                        {highlights.map((entry) => (
                                            <div key={entry} className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                                                <Check size={14} className="text-emerald-600" /> {entry}
                                            </div>
                                        ))}
                                    </div>

                                    {code === 'PREMIUM' && (
                                        <div className="mt-4 rounded-xl border border-indigo-200/70 bg-gradient-to-br from-indigo-50 via-white to-teal-50 p-3">
                                            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-indigo-700">
                                                Website Plan Details
                                            </p>
                                            <div className="mt-2 space-y-1">
                                                {['Premium Website Builder', 'Integrated E-Commerce Store', 'Custom Domain Support', 'SEO & Analytics Tools'].map((entry) => (
                                                    <div key={entry} className="flex items-center gap-2 text-xs text-indigo-900/80">
                                                        <Check size={14} className="text-indigo-600" /> {entry}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </GlassCard>
                            );
                        })}
                        <GlassCard className="p-5 border border-dashed border-[var(--card-border)] bg-gradient-to-br from-slate-50 to-indigo-50">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h3 className="text-xl font-bold text-[var(--text-primary)]">ENTERPRISE</h3>
                                    <p className="text-xs text-[var(--text-secondary)] mt-1">Custom deployment, custom limits, custom commercial terms.</p>
                                </div>
                                <span className="rounded-full px-2 py-1 text-[10px] font-bold bg-indigo-600 text-white">CONTACT SALES</span>
                            </div>
                            <div className="mt-4 space-y-1 text-xs text-[var(--text-secondary)]">
                                <div>Custom users, branches, invoice quotas</div>
                                <div>Custom compliance limits and SLA</div>
                                <div>Per-tenant/per-customer override support</div>
                            </div>
                            <div className="mt-5 space-y-2">
                                <Button variant="outline" onClick={openContactSales}>
                                    Contact Sales
                                </Button>
                                <p className="text-[11px] text-[var(--text-secondary)]">
                                    {SALES_CONTACT_PHONE ? `Call: ${SALES_CONTACT_PHONE}` : `Email: ${SALES_CONTACT_EMAIL}`}
                                </p>
                            </div>
                        </GlassCard>
                    </div>

                    {selectedPlan && selectedPlanPricing && (
                        <GlassCard className="p-5">
                            <div className="flex flex-wrap items-end justify-between gap-4">
                                <div>
                                    <p className="text-sm font-semibold text-[var(--text-primary)]">Selected Plan: {normalizePlanCode(selectedPlan)}</p>
                                    <p className="text-xs text-[var(--text-secondary)] mt-1">Choose a subscription term.</p>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {selectedPlanPricing.terms.map((term) => (
                                        <button
                                            key={term.years}
                                            onClick={() => setSelectedTermYears(term.years)}
                                            className={`px-4 py-2 rounded-lg text-sm font-semibold border ${selectedTermYears === term.years
                                                ? 'bg-indigo-600 text-white border-indigo-600'
                                                : 'border-[var(--card-border)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]'
                                                }`}
                                        >
                                            {term.years} Year{term.years > 1 ? 's' : ''}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="mt-4 text-sm text-[var(--text-secondary)] space-y-1">
                                <p>Base Price (Per Year): ₹{selectedPlanPricing.yearlyBasePrice.toLocaleString('en-IN')}</p>
                                <p>Price Before Discount: ₹{selectedPlanPricing.gross.toLocaleString('en-IN')}</p>
                                <p>Discount: {selectedPlanPricing.discountPercent}% (₹{selectedPlanPricing.discountAmount.toLocaleString('en-IN')})</p>
                                <p className="text-lg font-bold text-[var(--text-primary)] mt-2">Final Price Before Tax: ₹{selectedPlanPricing.net.toLocaleString('en-IN')}</p>
                            </div>

                            <div className="mt-5 flex justify-end">
                                <Button variant="cosmos" onClick={handleReview} disabled={busy} rightIcon={<ArrowRight size={16} />}>
                                    {busy ? 'Loading...' : 'Review & Continue'}
                                </Button>
                            </div>
                        </GlassCard>
                    )}
                </>
            )}

            {step === 'review' && preview && (
                <GlassCard className="p-0 overflow-hidden max-w-5xl mx-auto border-2 border-[var(--card-border)] shadow-xl shadow-indigo-500/10">
                    <div className="relative">
                        <div className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full bg-indigo-400/20 blur-3xl" />
                        <div className="pointer-events-none absolute -bottom-16 -left-16 h-64 w-64 rounded-full bg-teal-400/20 blur-3xl" />

                        <div className="relative grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-6 p-5 md:p-8">
                            <div className="space-y-5">
                                <div>
                                    <span className="inline-flex items-center gap-2 rounded-full border border-indigo-300 bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-700">
                                        <Check size={14} />
                                        Secure Billing Preview
                                    </span>
                                    <h2 className="mt-3 text-2xl md:text-3xl font-black text-[var(--text-primary)]">
                                        Review Your Subscription Upgrade
                                    </h2>
                                    <p className="mt-1 text-sm text-[var(--text-secondary)]">
                                        Validate plan, duration, and pricing before opening Razorpay.
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div className="rounded-xl border border-[var(--card-border)] bg-white/80 px-4 py-3">
                                        <p className="text-xs text-[var(--text-secondary)]">Selected Plan</p>
                                        <p className="text-base font-bold text-[var(--text-primary)]">{preview.plan?.name || selectedPlan?.name || '-'}</p>
                                    </div>
                                    <div className="rounded-xl border border-[var(--card-border)] bg-white/80 px-4 py-3">
                                        <p className="text-xs text-[var(--text-secondary)]">Subscription Duration</p>
                                        <p className="text-base font-bold text-[var(--text-primary)]">
                                            {Math.max(1, Math.floor(toNumber(preview.plan?.termYears || preview.termYears || selectedTermYears, 1)))} year(s)
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-[var(--card-border)] bg-white/80 px-4 py-3">
                                        <p className="text-xs text-[var(--text-secondary)]">Amount to Pay Today</p>
                                        <p className="text-base font-bold text-[var(--text-primary)]">{formatInr(toNumber(preview.total, 0))}</p>
                                    </div>
                                </div>

                                {isPremiumSelection && (
                                    <div className="rounded-xl border border-indigo-200/70 bg-gradient-to-br from-indigo-50 via-white to-teal-50 p-3">
                                        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-indigo-700">
                                            Website Plan Details
                                        </p>
                                        <div className="mt-2 space-y-1">
                                            {['Premium Website Builder', 'Integrated E-Commerce Store', 'Custom Domain Support', 'SEO & Analytics Tools'].map((entry) => (
                                                <div key={entry} className="flex items-center gap-2 text-xs text-indigo-900/80">
                                                    <Check size={14} className="text-indigo-600" /> {entry}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)]/90 p-5 md:p-6">
                                <h3 className="text-lg font-black text-[var(--text-primary)]">Plan Summary</h3>
                                <div className="mt-4 space-y-2 text-sm text-[var(--text-secondary)]">
                                    <div className="flex justify-between"><span>Subtotal</span><span className="font-semibold text-[var(--text-primary)]">{formatInr(toNumber(preview.subtotal, 0))}</span></div>
                                    <div className="flex justify-between"><span>GST</span><span className="font-semibold text-[var(--text-primary)]">{formatInr(toNumber(preview.gst, 0))}</span></div>
                                    <div className="flex justify-between text-lg font-bold text-[var(--text-primary)] pt-2 border-t border-[var(--card-border)]">
                                        <span>Total</span>
                                        <span>{formatInr(toNumber(preview.total, 0))}</span>
                                    </div>
                                </div>
                                <div className="mt-6 space-y-2">
                                    <Button variant="cosmos" onClick={handleProceedPayment} disabled={busy} className="w-full h-11 font-bold">
                                        {busy ? 'Initializing...' : 'Proceed to Payment'}
                                    </Button>
                                    <Button variant="ghost" onClick={() => setStep('select')} leftIcon={<ArrowLeft size={16} />} disabled={busy} className="w-full h-11 font-semibold">
                                        Back to Plans
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </div>
                </GlassCard>
            )}

            {step === 'payment' && paymentRequest && (
                <GlassCard className="p-0 overflow-hidden max-w-5xl mx-auto border-2 border-[var(--card-border)] shadow-2xl shadow-indigo-500/10">
                    <div className="relative">
                        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-teal-400/20 blur-3xl" />
                        <div className="pointer-events-none absolute -bottom-20 -left-20 h-72 w-72 rounded-full bg-indigo-400/20 blur-3xl" />

                        <div className="relative grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-6 p-5 md:p-8">
                            <div className="space-y-5">
                                <div>
                                    <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700">
                                        <ShieldCheck size={14} />
                                        Secure Gateway Checkout
                                    </span>
                                    <h2 className="mt-3 text-2xl md:text-3xl font-black text-[var(--text-primary)]">
                                        Complete Subscription Payment
                                    </h2>
                                    <p className="mt-1 text-sm text-[var(--text-secondary)]">
                                        Instant activation after successful Razorpay payment verification.
                                    </p>
                                </div>

                                <div className="rounded-2xl border border-indigo-300/50 bg-gradient-to-br from-indigo-50 via-white to-teal-50 p-5 md:p-6">
                                    <div className="flex flex-wrap items-start justify-between gap-4">
                                        <div>
                                            <p className="text-xs font-semibold tracking-[0.12em] uppercase text-[var(--text-secondary)]">
                                                Amount to Pay Today
                                            </p>
                                            <p className="mt-2 text-4xl md:text-5xl font-black text-[var(--text-primary)]">
                                                {formatInr(toNumber(paymentRequest.totalAmount, 0))}
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-[var(--card-border)] bg-white/90 px-4 py-3 text-sm text-right">
                                            <p className="text-[11px] uppercase tracking-[0.08em] text-[var(--text-secondary)]">Plan</p>
                                            <p className="font-bold text-[var(--text-primary)]">{preview?.plan?.name || selectedPlan?.name || 'Selected Plan'}</p>
                                            <p className="mt-2 text-[11px] uppercase tracking-[0.08em] text-[var(--text-secondary)]">Duration</p>
                                            <p className="font-semibold text-[var(--text-primary)]">
                                                {Math.max(1, Math.floor(toNumber(
                                                    preview?.plan?.termYears
                                                    || preview?.termYears
                                                    || paymentRequest?.metadata?.termYears
                                                    || selectedTermYears,
                                                    1,
                                                )))} year(s)
                                            </p>
                                        </div>
                                    </div>

                                    <div className="mt-5 flex items-center gap-2 text-sm font-semibold text-indigo-700">
                                        <Loader2 className="animate-spin" size={16} />
                                        {paymentStatusMessage}
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div className="rounded-xl border border-[var(--card-border)] bg-white/80 px-4 py-3">
                                        <p className="text-xs text-[var(--text-secondary)]">Subtotal</p>
                                        <p className="text-lg font-bold text-[var(--text-primary)]">
                                            {formatInr(toNumber(preview?.subtotal, toNumber(paymentRequest.amount, 0)))}
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-[var(--card-border)] bg-white/80 px-4 py-3">
                                        <p className="text-xs text-[var(--text-secondary)]">GST</p>
                                        <p className="text-lg font-bold text-[var(--text-primary)]">
                                            {formatInr(toNumber(preview?.gst, toNumber(paymentRequest.gstAmount, 0)))}
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-[var(--card-border)] bg-white/80 px-4 py-3">
                                        <p className="text-xs text-[var(--text-secondary)]">Grand Total</p>
                                        <p className="text-lg font-bold text-[var(--text-primary)]">
                                            {formatInr(toNumber(paymentRequest.totalAmount, toNumber(preview?.total, 0)))}
                                        </p>
                                    </div>
                                </div>

                                {isPremiumSelection && (
                                    <div className="rounded-xl border border-indigo-200/70 bg-gradient-to-br from-indigo-50 via-white to-teal-50 p-3">
                                        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-indigo-700">
                                            Website Plan Details
                                        </p>
                                        <div className="mt-2 space-y-1">
                                            {['Premium Website Builder', 'Integrated E-Commerce Store', 'Custom Domain Support', 'SEO & Analytics Tools'].map((entry) => (
                                                <div key={entry} className="flex items-center gap-2 text-xs text-indigo-900/80">
                                                    <Check size={14} className="text-indigo-600" /> {entry}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)]/90 p-5 md:p-6 space-y-4">
                                <div>
                                    <p className="text-xs font-semibold tracking-[0.1em] uppercase text-[var(--text-secondary)]">
                                        Payment Gateway
                                    </p>
                                    <h3 className="mt-1 text-xl font-black text-[var(--text-primary)]">
                                        Pay with Razorpay
                                    </h3>
                                    <p className="mt-1 text-sm text-[var(--text-secondary)]">
                                        UPI, Cards, Net Banking and Wallet options in one secure checkout.
                                    </p>
                                </div>

                                <div className="space-y-2 rounded-xl border border-[var(--card-border)] bg-[var(--bg-secondary)]/70 p-4">
                                    <p className="flex items-center gap-2 text-sm text-[var(--text-primary)]">
                                        <Check size={15} className="text-emerald-600" />
                                        Bank-grade encrypted payment flow
                                    </p>
                                    <p className="flex items-center gap-2 text-sm text-[var(--text-primary)]">
                                        <Check size={15} className="text-emerald-600" />
                                        Automatic subscription activation on success
                                    </p>
                                    <p className="flex items-center gap-2 text-sm text-[var(--text-primary)]">
                                        <Check size={15} className="text-emerald-600" />
                                        Retry anytime if payment fails
                                    </p>
                                </div>

                                <div className="rounded-xl border border-[var(--card-border)] bg-white/80 p-4 text-xs text-[var(--text-secondary)] space-y-1">
                                    <p>Quotation: <span className="font-semibold text-[var(--text-primary)]">{paymentRequest.quotationNumber || '-'}</span></p>
                                    <p>Request ID: <span className="font-semibold text-[var(--text-primary)]">{String(paymentRequest.id || '-').slice(0, 12).toUpperCase()}</span></p>
                                </div>

                                {paymentStatusIssue !== 'none' && (
                                    <div className={`rounded-xl border p-4 text-xs ${paymentStatusIssue === 'timeout'
                                        ? 'border-amber-300 bg-amber-50 text-amber-800'
                                        : 'border-rose-300 bg-rose-50 text-rose-800'
                                        }`}>
                                        {paymentStatusMessage}
                                    </div>
                                )}

                                <div className="space-y-2 pt-1">
                                    <Button
                                        variant="cosmos"
                                        onClick={handleGatewayPayment}
                                        disabled={busy}
                                        className="w-full h-11 text-base font-bold shadow-lg shadow-indigo-500/25"
                                    >
                                        {busy ? 'Opening Gateway...' : 'Pay Securely Now'}
                                    </Button>
                                    <Button
                                        variant="outline"
                                        onClick={handleManualStatusCheck}
                                        disabled={busy}
                                        className="w-full h-11 font-semibold"
                                    >
                                        {busy ? 'Checking...' : 'Check Payment Status'}
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        onClick={() => setStep('review')}
                                        disabled={busy}
                                        className="w-full h-11 font-semibold"
                                    >
                                        Back to Summary
                                    </Button>
                                    {paymentStatusIssue !== 'none' && (
                                        <Button
                                            variant="ghost"
                                            onClick={openContactSales}
                                            disabled={busy}
                                            className="w-full h-11 font-semibold"
                                        >
                                            Contact Support
                                        </Button>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </GlassCard>
            )}

            {step === 'success' && (
                <GlassCard className="p-0 overflow-hidden max-w-3xl mx-auto border-2 border-emerald-300/40 shadow-xl shadow-emerald-500/10">
                    <div className="bg-gradient-to-r from-emerald-600 to-teal-500 px-6 py-5">
                        <p className="text-xs uppercase tracking-[0.12em] text-emerald-50/90">Payment Success</p>
                        <h2 className="mt-1 text-2xl md:text-3xl font-black text-white">Subscription Activated</h2>
                    </div>
                    <div className="p-6 md:p-8 space-y-5">
                        {!requiresMigrationChoice ? (
                            <div className="grid grid-cols-1 md:grid-cols-[auto_1fr] gap-5 items-center">
                                <div className="mx-auto md:mx-0 bg-gradient-to-tr from-emerald-500 to-teal-500 w-20 h-20 rounded-2xl flex items-center justify-center">
                                    <ShieldCheck size={42} className="text-white" />
                                </div>
                                <div>
                                    <p className="text-base font-semibold text-[var(--text-primary)]">
                                        Payment verified and your plan is now active.
                                    </p>
                                    <p className="text-sm text-[var(--text-secondary)] mt-1">
                                        Redirecting to dashboard automatically.
                                    </p>
                                    {paymentRequest?.totalAmount !== undefined && (
                                        <p className="mt-3 text-sm text-[var(--text-secondary)]">
                                            Captured Amount: <span className="font-bold text-[var(--text-primary)]">{formatInr(toNumber(paymentRequest.totalAmount, 0))}</span>
                                        </p>
                                    )}
                                    <div className="mt-4">
                                        <Button variant="cosmos" onClick={goToDashboard} className="h-11 font-bold">
                                            Go to Dashboard
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <>
                                <div>
                                    <p className="text-base font-semibold text-[var(--text-primary)]">
                                        How would you like to continue?
                                    </p>
                                    <p className="text-sm text-[var(--text-secondary)] mt-1">
                                        Select one migration mode to complete your upgrade setup.
                                    </p>
                                </div>

                                <div className="space-y-3">
                                    <button
                                        onClick={() => setMigrationMode('CONTINUE_TRIAL_DATA')}
                                        className={`w-full text-left rounded-xl border p-4 transition ${migrationMode === 'CONTINUE_TRIAL_DATA'
                                            ? 'border-emerald-500 bg-emerald-50'
                                            : 'border-[var(--card-border)] bg-[var(--card-bg)]'
                                            }`}
                                    >
                                        <p className="font-bold text-[var(--text-primary)]">Continue Trial Data</p>
                                        <p className="text-sm text-[var(--text-secondary)] mt-1">
                                            Keep all current invoices/customers/products and continue invoice numbering.
                                        </p>
                                    </button>

                                    <button
                                        onClick={() => setMigrationMode('START_FRESH')}
                                        className={`w-full text-left rounded-xl border p-4 transition ${migrationMode === 'START_FRESH'
                                            ? 'border-rose-500 bg-rose-50'
                                            : 'border-[var(--card-border)] bg-[var(--card-bg)]'
                                            }`}
                                    >
                                        <p className="font-bold text-[var(--text-primary)]">Start Fresh</p>
                                        <p className="text-sm text-[var(--text-secondary)] mt-1">
                                            Delete trial operational data and restart invoicing from 1. Company settings stay unchanged.
                                        </p>
                                    </button>

                                    <div
                                        className={`rounded-xl border p-4 transition ${migrationMode === 'CONTINUE_EXTERNAL_SYSTEM'
                                            ? 'border-indigo-500 bg-indigo-50'
                                            : 'border-[var(--card-border)] bg-[var(--card-bg)]'
                                            }`}
                                    >
                                        <button
                                            onClick={() => setMigrationMode('CONTINUE_EXTERNAL_SYSTEM')}
                                            className="w-full text-left"
                                        >
                                            <p className="font-bold text-[var(--text-primary)]">Continue From Existing System</p>
                                            <p className="text-sm text-[var(--text-secondary)] mt-1">
                                                Set last invoice number + prefix from previous software to avoid duplicates.
                                            </p>
                                        </button>

                                        {migrationMode === 'CONTINUE_EXTERNAL_SYSTEM' && (
                                            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                <label className="text-sm">
                                                    <span className="text-[var(--text-secondary)]">Prefix</span>
                                                    <input
                                                        value={migrationPrefix}
                                                        onChange={(e) => setMigrationPrefix(e.target.value)}
                                                        className="mt-1 w-full rounded-lg border border-[var(--card-border)] px-3 py-2 bg-white"
                                                        placeholder="INV"
                                                    />
                                                </label>
                                                <label className="text-sm">
                                                    <span className="text-[var(--text-secondary)]">Last Invoice Number</span>
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        value={migrationLastInvoiceNumber}
                                                        onChange={(e) => setMigrationLastInvoiceNumber(e.target.value)}
                                                        className="mt-1 w-full rounded-lg border border-[var(--card-border)] px-3 py-2 bg-white"
                                                        placeholder="4589"
                                                    />
                                                </label>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="flex flex-wrap gap-2">
                                    <Button
                                        variant="cosmos"
                                        onClick={handleApplyMigrationChoice}
                                        disabled={migrationSubmitting}
                                        className="h-11 font-bold"
                                    >
                                        {migrationSubmitting ? 'Applying...' : 'Apply & Continue'}
                                    </Button>
                                    <Button
                                        variant="outline"
                                        onClick={handleExportData}
                                        disabled={migrationSubmitting}
                                        className="h-11"
                                    >
                                        Export Data
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        onClick={openContactSales}
                                        disabled={migrationSubmitting}
                                        className="h-11"
                                    >
                                        Contact Support
                                    </Button>
                                </div>
                            </>
                        )}
                    </div>
                </GlassCard>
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
