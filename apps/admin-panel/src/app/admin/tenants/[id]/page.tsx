'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';

const toTitleLabel = (value: string) =>
    String(value || '')
        .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
        .replace(/[_-]+/g, ' ')
        .trim()
        .replace(/\s+/g, ' ')
        .replace(/\b\w/g, (char) => char.toUpperCase());

const isPrimitive = (value: unknown) =>
    ['string', 'number', 'boolean'].includes(typeof value);

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
    Boolean(value) && typeof value === 'object' && !Array.isArray(value);

const isScalarConfigValue = (value: unknown) =>
    value === null ||
    value === undefined ||
    value === '' ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean';

const formatPrimitive = (value: unknown) => {
    if (typeof value === 'number') {
        if (!Number.isFinite(value)) return '-';
        return Number.isInteger(value) ? String(value) : value.toFixed(2);
    }
    if (typeof value === 'boolean') return value ? 'Enabled' : 'Disabled';
    const text = String(value ?? '').trim();
    return text || '-';
};

const renderConfigValue = (value: unknown, depth = 0): React.ReactNode => {
    if (value === null || value === undefined || value === '') {
        return (
            <span className="inline-flex items-center rounded-md border border-[var(--card-border)] bg-[var(--bg-secondary)]/70 px-2 py-1 text-xs font-medium text-[var(--text-muted)]">
                Not set
            </span>
        );
    }

    if (typeof value === 'boolean') {
        return (
            <span
                className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold border ${value
                    ? 'border-emerald-300 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                    : 'border-slate-300 bg-slate-500/10 text-slate-700 dark:text-slate-300'
                    }`}
            >
                {value ? 'Enabled' : 'Disabled'}
            </span>
        );
    }

    if (typeof value === 'string' || typeof value === 'number') {
        return (
            <span className="inline-flex max-w-full items-center rounded-md border border-[var(--card-border)] bg-[var(--bg-secondary)]/70 px-2.5 py-1 text-sm font-semibold leading-tight text-[var(--text-primary)] break-all">
                {formatPrimitive(value)}
            </span>
        );
    }

    if (Array.isArray(value)) {
        if (value.length === 0) {
            return (
                <span className="inline-flex items-center rounded-md border border-[var(--card-border)] bg-[var(--bg-secondary)]/70 px-2 py-1 text-xs font-medium text-[var(--text-muted)]">
                    None
                </span>
            );
        }

        if (value.every((item) => isPrimitive(item))) {
            return (
                <div className="flex flex-wrap gap-1.5">
                    {value.map((item, index) => (
                        <span
                            key={`${String(item)}-${index}`}
                            className="rounded-full border border-indigo-300/50 bg-indigo-500/10 px-2.5 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300"
                        >
                            {formatPrimitive(item)}
                        </span>
                    ))}
                </div>
            );
        }

        return (
            <pre className="text-[11px] leading-relaxed bg-[var(--bg-secondary)] border border-[var(--card-border)] text-[var(--text-secondary)] p-3 rounded-lg overflow-x-auto max-h-52">
                {JSON.stringify(value, null, 2)}
            </pre>
        );
    }

    if (isPlainObject(value)) {
        const nestedEntries = Object.entries(value);
        if (nestedEntries.length === 0) {
            return <span className="text-sm text-[var(--text-muted)]">No values</span>;
        }

        return (
            <div
                className={`grid items-start gap-2 ${depth === 0 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}
            >
                {nestedEntries.map(([nestedKey, nestedValue]) => (
                    <div
                        key={nestedKey}
                        className="self-start rounded-lg border border-[var(--card-border)]/80 bg-[var(--bg-secondary)]/70 p-2"
                    >
                        <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--text-muted)] mb-1">
                            {toTitleLabel(nestedKey)}
                        </p>
                        {renderConfigValue(nestedValue, depth + 1)}
                    </div>
                ))}
            </div>
        );
    }

    return (
        <span className="text-sm text-[var(--text-secondary)] break-words">
            {String(value)}
        </span>
    );
};

export default function TenantDetailPage() {
    const params = useParams();
    const [activeTab, setActiveTab] = useState('overview');
    const [tenant, setTenant] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [reconcilingPayment, setReconcilingPayment] = useState(false);
    const [actionMessage, setActionMessage] = useState('');
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    // Override / Deal state
    const [overrideLoading, setOverrideLoading] = useState(false);
    const [overrideSaving, setOverrideSaving] = useState(false);
    const [overrideMessage, setOverrideMessage] = useState('');
    const [overrides, setOverrides] = useState<any>(null);

    // Limits
    const [userLimit, setUserLimit] = useState('');
    const [branchLimit, setBranchLimit] = useState('');

    // Deal Pricing
    const [dealYearlyRate, setDealYearlyRate] = useState('');
    const [dealTermYears, setDealTermYears] = useState('1');
    const [dealDiscountPercent, setDealDiscountPercent] = useState('0');
    const [dealStartDate, setDealStartDate] = useState('');
    const [dealNotes, setDealNotes] = useState('');

    // Payment
    const [paymentCreating, setPaymentCreating] = useState(false);
    const [paymentRecord, setPaymentRecord] = useState<any>(null);
    const [paymentHistory, setPaymentHistory] = useState<any[]>([]);
    const [gatewayOrderCreating, setGatewayOrderCreating] = useState(false);
    const [gatewayOrder, setGatewayOrder] = useState<any>(null);
    const [paymentMessage, setPaymentMessage] = useState('');

    // Computed pricing
    const yearlyRate = Number(dealYearlyRate) || 0;
    const termYears = Number(dealTermYears) || 1;
    const discountPct = Math.min(100, Math.max(0, Number(dealDiscountPercent) || 0));
    const grossTotal = yearlyRate * termYears;
    const discountAmount = Math.round(grossTotal * discountPct / 100);
    const netTotal = grossTotal - discountAmount;
    const gstAmount = Math.round(netTotal * 0.18);
    const grandTotal = netTotal + gstAmount;

    const dealEndDate = useMemo(() => {
        if (!dealStartDate) return '';
        const d = new Date(dealStartDate);
        d.setFullYear(d.getFullYear() + termYears);
        d.setDate(d.getDate() - 1); // Inclusive end date
        return d.toISOString().split('T')[0];
    }, [dealStartDate, termYears]);

    const formatINR = (n: number) =>
        n.toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;

    // Load tenant
    useEffect(() => {
        const tenantId = String(params?.id || '');
        if (!tenantId) return;
        setLoading(true);
        fetch(`${API_URL}/tenants/${tenantId}`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
            .then(async (res) => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.json();
            })
            .then(setTenant)
            .catch(() => setError('Unable to load tenant details.'))
            .finally(() => setLoading(false));
    }, [API_URL, params?.id, token]);

    // Load overrides when tab opens
    useEffect(() => {
        if (activeTab !== 'overrides') return;
        const tenantId = String(params?.id || '');
        if (!tenantId) return;
        setOverrideLoading(true);
        setOverrideMessage('');
        fetch(`${API_URL}/tenants/${tenantId}/overrides`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
            .then(async (res) => {
                if (!res.ok) return null;
                const text = await res.text();
                if (!text || text === 'null') return null;
                try { return JSON.parse(text); } catch { return null; }
            })
            .then((data) => {
                setOverrides(data);
                setUserLimit(data?.userLimit != null ? String(data.userLimit) : '');
                setBranchLimit(data?.branchLimit != null ? String(data.branchLimit) : '');
                const ol = data?.overrideLimits || {};
                setDealYearlyRate(ol.dealYearlyRate != null ? String(ol.dealYearlyRate) : '');
                setDealTermYears(ol.dealTermYears != null ? String(ol.dealTermYears) : '1');
                setDealDiscountPercent(ol.dealDiscountPercent != null ? String(ol.dealDiscountPercent) : '0');
                setDealStartDate(ol.dealStartDate || '');
                setDealNotes(ol.dealNotes || '');
            })
            .finally(() => setOverrideLoading(false));
    }, [activeTab, API_URL, params?.id, token]);

    // Load payment history
    useEffect(() => {
        const tenantId = String(params?.id || '');
        const currentToken = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
        if (!tenantId || !currentToken) return;

        const fetchHistory = async () => {
            const url = `${API_URL}/sales/tenants/${tenantId}/payments`.replace(/([^:]\/)\/+/g, '$1');
            console.log(`[PaymentHistory] Fetching: ${url}`);
            try {
                const res = await fetch(url, {
                    headers: { Authorization: `Bearer ${currentToken}` },
                });
                if (!res.ok) {
                    console.error(`[PaymentHistory] API Error ${res.status}`);
                    return;
                }
                const data = await res.json();
                console.log(`[PaymentHistory] Received ${data?.length} records`);
                setPaymentHistory(data || []);
            } catch (err) {
                console.error('[PaymentHistory] Fetch error:', err);
            }
        };

        fetchHistory();
    }, [API_URL, params?.id, token, paymentRecord]);

    // Load existing payment when tab opens
    useEffect(() => {
        if (activeTab !== 'overrides' || !overrides?.overrideLimits?.quotationNumber) return;
        fetch(`${API_URL}/sales/payment/quotation/${overrides.overrideLimits.quotationNumber}`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
            .then(async (res) => {
                if (!res.ok) return null;
                const text = await res.text();
                if (!text) return null;
                try { return JSON.parse(text); } catch { return null; }
            })
            .then((data) => {
                if (data) setPaymentRecord(data);
            });
    }, [API_URL, activeTab, overrides, token]);

    const handleSaveOverrides = async () => {
        const tenantId = String(params?.id || '');
        setOverrideSaving(true);
        setOverrideMessage('');
        try {
            const body = {
                userLimit: userLimit ? Number(userLimit) : null,
                branchLimit: branchLimit ? Number(branchLimit) : null,
                invoiceLimit: 999999,
                enterprisePricing: {
                    dealYearlyRate: yearlyRate || null,
                    dealTermYears: termYears,
                    dealDiscountPercent: discountPct,
                    dealTotalAmount: netTotal || null,
                    dealGrandTotal: grandTotal || null,
                    dealCurrency: 'INR',
                    dealStartDate: dealStartDate || null,
                    dealEndDate: dealEndDate || null,
                    dealNotes: dealNotes || null,
                },
            };
            const res = await fetch(`${API_URL}/tenants/${tenantId}/overrides`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify(body),
            });
            if (!res.ok) {
                const text = await res.text();
                let err: any = {};
                try { err = JSON.parse(text); } catch { err = { message: text }; }
                setOverrideMessage('❌ ' + (err.message || 'Save failed'));
            } else {
                const text = await res.text();
                let saved: any = null;
                try { saved = JSON.parse(text); } catch { saved = null; }
                setOverrideMessage('✅ Enterprise deal saved!');
                if (saved) setOverrides(saved);
            }
        } catch {
            setOverrideMessage('❌ Network error while saving');
        } finally {
            setOverrideSaving(false);
        }
    };

    const handleGeneratePaymentLink = async () => {
        if (!tenant || netTotal <= 0) {
            setPaymentMessage('❌ Set deal pricing before generating a payment link.');
            return;
        }
        setPaymentCreating(true);
        setPaymentMessage('');
        try {
            const quotationNumber = `ENT-${Date.now()}`;
            const body = {
                quotationNumber,
                businessName: tenant.name,
                contactEmail: tenant.email || '',
                contactPhone: tenant.phone || '',
                amount: netTotal,
                gstAmount,
                totalAmount: grandTotal,
                // salesId is null for enterprise deals created directly by admin (no sales executive)
                metadata: {
                    tenantId: tenant.id,
                    termYears,
                    userLimit: userLimit || null,
                    branchLimit: branchLimit || null,
                    dealStartDate,
                    dealEndDate,
                    type: 'ENTERPRISE',
                },
            };
            const res = await fetch(`${API_URL}/sales/payment/create`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify(body),
            });
            if (!res.ok) {
                const text = await res.text();
                try { const e = JSON.parse(text); setPaymentMessage('❌ ' + (e.message || 'Failed')); }
                catch { setPaymentMessage('❌ Failed to create payment request'); }
                return;
            }
            const text = await res.text();
            let payment: any = null;
            try { payment = JSON.parse(text); } catch { payment = null; }
            if (payment) {
                setPaymentRecord(payment);
                // Also save quotation number to overrideLimits
                await fetch(`${API_URL}/tenants/${tenant.id}/overrides`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                    body: JSON.stringify({ enterprisePricing: { quotationNumber } }),
                });
                setPaymentMessage('✅ Payment request created!');
            }
        } catch {
            setPaymentMessage('❌ Network error while creating payment');
        } finally {
            setPaymentCreating(false);
        }
    };

    const handleCreateGatewayOrder = async () => {
        if (!paymentRecord?.id) return;
        setGatewayOrderCreating(true);
        setPaymentMessage('');
        try {
            const res = await fetch(`${API_URL}/sales/payment/${paymentRecord.id}/gateway/order`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}` },
            });
            const text = await res.text();
            let data: any = null;
            try { data = JSON.parse(text); } catch { data = null; }
            if (!res.ok) {
                setPaymentMessage('❌ ' + (data?.message || 'Gateway order failed'));
            } else {
                setGatewayOrder(data);
                setPaymentMessage('✅ Razorpay order created! Share the payment link below.');
            }
        } catch {
            setPaymentMessage('❌ Network error creating gateway order');
        } finally {
            setGatewayOrderCreating(false);
        }
    };

    const handleMarkPaid = async () => {
        if (!paymentRecord?.id) return;
        const txn = prompt('Enter transaction ID / reference (optional):');
        setPaymentMessage('');
        try {
            const res = await fetch(`${API_URL}/sales/payment/${paymentRecord.id}/mark-paid`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({ transactionId: txn || undefined, paymentMethod: 'MANUAL' }),
            });
            const text = await res.text();
            let data: any = null;
            try { data = JSON.parse(text); } catch { data = null; }
            if (res.ok) {
                setPaymentRecord(data || { ...paymentRecord, status: 'PAID' });
                setPaymentMessage('✅ Marked as paid!');
            } else {
                setPaymentMessage('❌ ' + (data?.message || 'Failed'));
            }
        } catch {
            setPaymentMessage('❌ Network error');
        }
    };

    const handleMarkFailed = async () => {
        if (!paymentRecord?.id) return;
        const reason = prompt('Enter reason for marking as failed:');
        if (reason === null) return;
        setPaymentMessage('');
        try {
            const res = await fetch(`${API_URL}/sales/payment/${paymentRecord.id}/mark-failed`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({ reason }),
            });
            const text = await res.text();
            let data: any = null;
            try { data = JSON.parse(text); } catch { data = null; }
            if (res.ok) {
                setPaymentRecord(data || { ...paymentRecord, status: 'FAILED' });
                setPaymentMessage('✅ Marked as failed.');
            } else {
                setPaymentMessage('❌ ' + (data?.message || 'Failed to mark as failed'));
            }
        } catch {
            setPaymentMessage('❌ Network error');
        }
    };

    const handleMarkRefunded = async () => {
        if (!paymentRecord?.id) return;
        const reason = prompt('Enter reason for refund:');
        if (reason === null) return;
        const txn = prompt('Enter refund transaction reference (optional):');
        setPaymentMessage('');
        try {
            const res = await fetch(`${API_URL}/sales/payment/${paymentRecord.id}/mark-refunded`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({ reason, transactionId: txn || undefined }),
            });
            const text = await res.text();
            let data: any = null;
            try { data = JSON.parse(text); } catch { data = null; }
            if (res.ok) {
                setPaymentRecord(data || { ...paymentRecord, status: 'REFUNDED' });
                setPaymentMessage('✅ Marked as refunded.');
            } else {
                setPaymentMessage('❌ ' + (data?.message || 'Failed to refund'));
            }
        } catch {
            setPaymentMessage('❌ Network error');
        }
    };

    const tenantModules = useMemo(() => {
        const features = tenant?.subscription?.plan?.features || [];
        if (!Array.isArray(features) || features.length === 0) return [];
        return features.map((f: any) => ({ key: f?.featureKey || 'feature', enabled: Boolean(f?.isEnabled) }));
    }, [tenant]);

    const subscription = tenant?.subscription;
    const plan = subscription?.plan;
    const startDate = subscription?.startDate ? new Date(subscription.startDate) : null;
    const endDate = subscription?.endDate ? new Date(subscription.endDate) : null;
    const trialEndDate = tenant?.trialEndDate ? new Date(tenant.trialEndDate) : null;
    const planExpiryDate = endDate || trialEndDate || null;
    const daysRemaining = planExpiryDate ? Math.ceil((planExpiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : null;
    const businessConfig =
        tenant?.businessConfig && typeof tenant.businessConfig === 'object'
            ? (tenant.businessConfig as Record<string, unknown>)
            : {};
    const paymentConfig = isPlainObject(businessConfig.payment)
        ? (businessConfig.payment as Record<string, unknown>)
        : null;
    const duplicatePaymentRootKeys = new Set<string>();
    if (paymentConfig) {
        const hasPaymentUpi =
            paymentConfig.upiId !== undefined ||
            paymentConfig.upId !== undefined;
        if (hasPaymentUpi) {
            duplicatePaymentRootKeys.add('upiId');
            duplicatePaymentRootKeys.add('upId');
        }
        if (paymentConfig.upiPayeeName !== undefined) {
            duplicatePaymentRootKeys.add('upiPayeeName');
        }
        if (paymentConfig.upiQrEnabled !== undefined) {
            duplicatePaymentRootKeys.add('upiQrEnabled');
        }
        if (isPlainObject(paymentConfig.bankDetails)) {
            duplicatePaymentRootKeys.add('bankDetails');
        }
    }
    const businessConfigEntries = Object.entries(businessConfig).filter(
        ([key]) => !duplicatePaymentRootKeys.has(key),
    );
    const subscriptionAddOns = Array.isArray(subscription?.addOns) ? subscription.addOns : [];
    const tenantAddOns = Array.isArray(tenant?.tenantAddons) ? tenant.tenantAddons : [];
    const isEnterpriseTenant = String(plan?.name || '').toLowerCase() === 'enterprise';
    const enabledFeatureCount = tenantModules.filter((feature) => feature.enabled).length;
    const disabledFeatureCount = Math.max(tenantModules.length - enabledFeatureCount, 0);

    const tabs = [
        { id: 'overview', label: 'Overview' },
        { id: 'overrides', label: '⚡ Enterprise Deal' },
        { id: 'billing', label: 'Subscription' },
    ];

    const handleReconcilePayment = async () => {
        const tenantId = String(params?.id || tenant?.id || '');
        if (!tenantId || !token) return;
        setReconcilingPayment(true); setActionMessage('');
        try {
            const res = await fetch(`${API_URL}/sales/tenants/${tenantId}/reconcile-payment-status`, {
                method: 'POST', headers: { Authorization: `Bearer ${token}` },
            });
            const raw = await res.text();
            let payload: any = null;
            try { payload = raw ? JSON.parse(raw) : null; } catch { payload = null; }
            setActionMessage(!res.ok ? `Failed: ${payload?.message || raw}` : payload?.ok ? `Reconciled: ${payload?.paymentStatus}` : payload?.message || 'No match found');
            const tenantRes = await fetch(`${API_URL}/tenants/${tenantId}`, { headers: { Authorization: `Bearer ${token}` } });
            if (tenantRes.ok) setTenant(await tenantRes.json());
        } catch { setActionMessage('Network error.'); }
        finally { setReconcilingPayment(false); }
    };

    const inputStyle: React.CSSProperties = {
        background: 'var(--card-bg)', border: '1px solid var(--card-border)',
        color: 'var(--text-primary)', padding: '8px 12px', borderRadius: '8px',
        width: '100%', fontSize: '14px', outline: 'none',
    };
    const labelStyle: React.CSSProperties = {
        display: 'block', fontSize: '11px', fontWeight: 600,
        marginBottom: '6px', color: 'var(--text-secondary)',
        textTransform: 'uppercase', letterSpacing: '0.05em',
    };

    const paymentStatus = paymentRecord?.status;
    const paymentStatusColor = paymentStatus === 'PAID' || paymentStatus === 'COMPLETED' ? '#4ade80'
        : paymentStatus === 'PENDING' ? '#fbbf24'
            : paymentStatus === 'FAILED' ? '#f87171' : 'var(--text-muted)';

    return (
        <div className="pt-14 pl-16 md:pt-0 md:pl-0">
            {loading && <GlassCard variant="cosmos" className="mb-4"><div className="text-sm" style={{ color: 'var(--text-secondary)' }}>Loading...</div></GlassCard>}
            {error && <GlassCard variant="cosmos" className="mb-4"><div className="text-sm text-red-500">{error}</div></GlassCard>}
            {actionMessage && <GlassCard variant="cosmos" className="mb-4"><div className="text-sm">{actionMessage}</div></GlassCard>}

            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start gap-4 mb-6">
                <div>
                    <div className="flex flex-wrap items-center gap-3 mb-2">
                        <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>{tenant?.name || 'Tenant'}</h1>
                        <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase border ${tenant?.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-900'
                            : tenant?.status === 'TRIAL' ? 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-900'
                                : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'}`}>
                            {tenant?.status || 'UNKNOWN'}
                        </span>
                        {isEnterpriseTenant && (
                            <span className="px-2 py-1 rounded text-[10px] font-bold uppercase border bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-900/30 dark:text-violet-400 dark:border-violet-900">
                                ⚡ Enterprise
                            </span>
                        )}
                    </div>
                    <div className="flex flex-wrap gap-3 text-sm" style={{ color: 'var(--text-secondary)' }}>
                        <span>{tenant?.id || params?.id}</span>
                        <span>•</span><span>{plan?.name || 'No Plan'}</span>
                        <span>•</span><span>{tenant?.email || tenant?.phone || '-'}</span>
                    </div>
                </div>
                <div className="flex gap-2">
                    <Button variant="cosmos" onClick={handleReconcilePayment} disabled={reconcilingPayment || loading || !tenant}>
                        {reconcilingPayment ? 'Reconciling...' : 'Reconcile Payment'}
                    </Button>
                    <Button variant="cosmos" className="bg-red-900/20 hover:bg-red-900/40 text-red-400 border-red-900/50">Suspend</Button>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex border-b mb-6 overflow-x-auto" style={{ borderColor: 'var(--card-border)' }}>
                {tabs.map(tab => (
                    <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                        className="px-6 py-3 text-sm font-medium transition-colors border-b-2 whitespace-nowrap"
                        style={{ color: activeTab === tab.id ? 'var(--primary)' : 'var(--text-muted)', borderBottomColor: activeTab === tab.id ? 'var(--primary)' : 'transparent' }}>
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* ── OVERVIEW ── */}
            {activeTab === 'overview' && (
                <div className="grid grid-cols-1 gap-6">
                    <GlassCard variant="cosmos" className="border border-indigo-300/30 bg-gradient-to-br from-indigo-500/10 via-[var(--card-bg)] to-violet-500/5">
                        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                            <h3 className="text-lg font-black" style={{ color: 'var(--text-primary)' }}>Tenant Details</h3>
                            <span className="inline-flex items-center rounded-full border border-indigo-300/50 bg-indigo-500/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-indigo-700 dark:text-indigo-300">
                                Identity
                            </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                            {[['Name', tenant?.name], ['Email', tenant?.email], ['Phone', tenant?.phone], ['Business Type', tenant?.businessType], ['City', tenant?.city], ['State', tenant?.state], ['GSTIN', tenant?.gstin]].map(([k, v]) => (
                                <div key={String(k)} className="rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)]/85 px-3 py-2.5">
                                    <p className="text-[10px] font-bold uppercase tracking-[0.08em]" style={{ color: 'var(--text-muted)' }}>{k}</p>
                                    <p className="text-sm font-semibold mt-1 break-words" style={{ color: 'var(--text-primary)' }}>{String(v || '-')}</p>
                                </div>
                            ))}
                        </div>
                    </GlassCard>
                    <GlassCard variant="cosmos" className="border border-emerald-300/30 bg-gradient-to-br from-emerald-500/10 via-[var(--card-bg)] to-teal-500/5">
                        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                            <h3 className="text-lg font-black" style={{ color: 'var(--text-primary)' }}>Subscription & Expiry</h3>
                            <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] ${daysRemaining !== null && daysRemaining <= 7
                                ? 'border-rose-300/60 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                                : 'border-emerald-300/60 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                }`}>
                                {daysRemaining !== null ? `${daysRemaining} Days Left` : 'No Expiry'}
                            </span>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
                            {[
                                { label: 'Users', value: `${tenant?._count?.users || 0}` },
                                { label: 'Branches', value: `${tenant?._count?.branches || 0}` },
                                { label: 'Invoices', value: `${tenant?._count?.invoices || 0}` },
                                { label: 'Auto Renew', value: subscription?.autoRenew ? 'On' : 'Off' },
                            ].map(({ label, value }) => (
                                <div key={label} className="rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)]/85 px-3 py-2.5">
                                    <p className="text-[10px] font-bold uppercase tracking-[0.08em]" style={{ color: 'var(--text-muted)' }}>{label}</p>
                                    <p className="text-sm font-semibold mt-1" style={{ color: 'var(--text-primary)' }}>{value}</p>
                                </div>
                            ))}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                            <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)]/85 px-3 py-2.5">
                                <span style={{ color: 'var(--text-muted)' }}>Plan:</span> <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>{plan?.name || '-'}</span>
                            </div>
                            <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)]/85 px-3 py-2.5">
                                <span style={{ color: 'var(--text-muted)' }}>Status:</span> <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>{subscription?.status || '-'}</span>
                            </div>
                            <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)]/85 px-3 py-2.5">
                                <span style={{ color: 'var(--text-muted)' }}>Start:</span> <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>{startDate?.toLocaleDateString() || '-'}</span>
                            </div>
                            <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)]/85 px-3 py-2.5">
                                <span style={{ color: 'var(--text-muted)' }}>Expiry:</span> <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>{planExpiryDate?.toLocaleDateString() || '-'}</span>
                            </div>
                        </div>
                    </GlassCard>
                    <GlassCard variant="cosmos" className="border border-violet-300/30 bg-gradient-to-br from-violet-500/10 via-[var(--card-bg)] to-fuchsia-500/5">
                        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                            <h3 className="text-lg font-black" style={{ color: 'var(--text-primary)' }}>Plan Features</h3>
                            <div className="flex flex-wrap gap-2">
                                <span className="inline-flex items-center rounded-full border border-emerald-300/50 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-emerald-700 dark:text-emerald-300">
                                    {enabledFeatureCount} Enabled
                                </span>
                                <span className="inline-flex items-center rounded-full border border-slate-300/50 bg-slate-500/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-700 dark:text-slate-300">
                                    {disabledFeatureCount} Disabled
                                </span>
                            </div>
                        </div>
                        {tenantModules.length > 0 ? (
                            <div className="flex flex-wrap gap-2">
                                {tenantModules.map(({ key, enabled }) => (
                                    <span
                                        key={key}
                                        className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${enabled
                                            ? 'border-emerald-300/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                            : 'border-[var(--card-border)] bg-[var(--bg-secondary)]/70 text-[var(--text-muted)]'
                                            }`}
                                    >
                                        {enabled ? '✓ ' : ''}{toTitleLabel(key)}
                                    </span>
                                ))}
                            </div>
                        ) : (
                            <div className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                                {isEnterpriseTenant ? '⚡ All features enabled (Enterprise)' : 'No plan features configured.'}
                            </div>
                        )}
                        {(subscriptionAddOns.length > 0 || tenantAddOns.length > 0) && (
                            <div className="mt-4 pt-3 border-t" style={{ borderColor: 'var(--card-border)' }}>
                                <div className="text-[10px] font-bold uppercase tracking-[0.08em] mb-2" style={{ color: 'var(--text-muted)' }}>Add-ons</div>
                                <div className="flex flex-wrap gap-1.5">
                                    {[...subscriptionAddOns.map((e: any) => e?.addOn?.name), ...tenantAddOns.map((e: any) => e?.addon?.name)].filter(Boolean).map((n, i) => (
                                        <span key={i} className="inline-flex items-center rounded-full px-2.5 py-1 border border-blue-300/50 bg-blue-500/10 text-xs font-semibold text-blue-700 dark:text-blue-300">{n}</span>
                                    ))}
                                </div>
                            </div>
                        )}
                    </GlassCard>
                    {businessConfigEntries.length > 0 && (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between gap-3">
                                <h3 className="text-lg font-black" style={{ color: 'var(--text-primary)' }}>
                                    Business Configuration
                                </h3>
                                <span className="inline-flex items-center rounded-full border border-indigo-300/50 bg-indigo-500/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-indigo-700 dark:text-indigo-300">
                                    Live Config Snapshot
                                </span>
                            </div>

                            {[
                                {
                                    title: 'Payment & UPI Settings',
                                    keys: ['upId', 'upiId', 'upiPayeeName', 'upiQrEnabled', 'bankDetails', 'payment'],
                                    accent: 'from-indigo-500/20 to-violet-500/5',
                                    border: 'border-indigo-300/40',
                                    text: 'text-indigo-700 dark:text-indigo-300'
                                },
                                {
                                    title: 'Invoicing & Taxes',
                                    keys: ['gstMode', 'gstRates', 'defaultGstRate', 'defaultGstRateSecondary', 'isRuntimeTaxModeEnabled', 'defaultTaxMode', 'gstin', 'paperSize', 'activeUnits', 'defaultUnit'],
                                    accent: 'from-emerald-500/20 to-teal-500/5',
                                    border: 'border-emerald-300/40',
                                    text: 'text-emerald-700 dark:text-emerald-300'
                                },
                                {
                                    title: 'Inventory & Stock',
                                    keys: ['allowDecimalQty', 'allowNegativeStock', 'inventoryCostingMethod', 'lowStockThreshold', 'showStockInInvoice'],
                                    accent: 'from-amber-500/20 to-orange-500/5',
                                    border: 'border-amber-300/40',
                                    text: 'text-amber-700 dark:text-amber-300'
                                },
                                {
                                    title: 'Charges & Fees',
                                    keys: ['customCharges', 'deliveryCharge', 'handlingCharge'],
                                    accent: 'from-rose-500/20 to-pink-500/5',
                                    border: 'border-rose-300/40',
                                    text: 'text-rose-700 dark:text-rose-300'
                                },
                                {
                                    title: 'Onboarding & Misc',
                                    keys: ['selectedPlanId', 'selectedPlanName', 'onboardingStatus', 'onboardingChoice'],
                                    accent: 'from-fuchsia-500/20 to-purple-500/5',
                                    border: 'border-fuchsia-300/40',
                                    text: 'text-fuchsia-700 dark:text-fuchsia-300'
                                }
                            ].map((cat) => {
                                const entries = businessConfigEntries.filter(([k]) => cat.keys.includes(k));
                                if (entries.length === 0) return null;
                                return (
                                    <div
                                        key={cat.title}
                                        className={`rounded-2xl border p-4 md:p-5 bg-gradient-to-br ${cat.accent} ${cat.border} shadow-sm`}
                                    >
                                        <div className="flex items-center justify-between gap-3 mb-4">
                                            <div className={`text-xs font-black uppercase tracking-[0.12em] ${cat.text}`}>
                                                {cat.title}
                                            </div>
                                            <span className="rounded-full border border-[var(--card-border)] bg-[var(--card-bg)]/80 px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                                                {entries.length} item{entries.length > 1 ? 's' : ''}
                                            </span>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 items-start gap-3">
                                            {entries.map(([k, v]) => {
                                                const compactValue = isScalarConfigValue(v);
                                                return (
                                                    <div
                                                        key={k}
                                                        className={`self-start rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)]/85 transition-all hover:shadow-md ${compactValue ? 'px-3 py-2' : 'p-3 md:p-3.5'}`}
                                                    >
                                                        <p className={`text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--text-muted)] ${compactValue ? 'mb-1' : 'mb-1.5'}`}>
                                                            {toTitleLabel(k)}
                                                        </p>
                                                        {renderConfigValue(v)}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })}

                            {/* Uncategorized remaining keys */}
                            {(() => {
                                const allCategorizedKeys = ['upId', 'upiId', 'upiPayeeName', 'upiQrEnabled', 'bankDetails', 'payment', 'gstMode', 'gstRates', 'defaultGstRate', 'defaultGstRateSecondary', 'isRuntimeTaxModeEnabled', 'defaultTaxMode', 'gstin', 'paperSize', 'activeUnits', 'defaultUnit', 'allowDecimalQty', 'allowNegativeStock', 'inventoryCostingMethod', 'lowStockThreshold', 'showStockInInvoice', 'customCharges', 'deliveryCharge', 'handlingCharge', 'selectedPlanId', 'selectedPlanName', 'onboardingStatus', 'onboardingChoice'];
                                const remaining = businessConfigEntries.filter(([k]) => !allCategorizedKeys.includes(k));
                                if (remaining.length === 0) return null;
                                return (
                                    <div className="rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)]/75 p-4 md:p-5">
                                        <div className="text-xs font-black uppercase tracking-[0.12em] mb-3 text-[var(--text-muted)]">
                                            Other Config
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 items-start gap-3">
                                            {remaining.map(([k, v]) => {
                                                const compactValue = isScalarConfigValue(v);
                                                return (
                                                    <div
                                                        key={k}
                                                        className={`self-start rounded-xl border border-[var(--card-border)] bg-[var(--bg-secondary)]/70 ${compactValue ? 'px-3 py-2' : 'p-3'}`}
                                                    >
                                                        <p className={`text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--text-muted)] ${compactValue ? 'mb-1' : 'mb-1.5'}`}>
                                                            {toTitleLabel(k)}
                                                        </p>
                                                        {renderConfigValue(v)}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })()}
                        </div>
                    )}
                </div>
            )}

            {/* ── ENTERPRISE DEAL ── */}
            {activeTab === 'overrides' && (
                <div className="space-y-5 max-w-2xl">
                    {/* Banner */}
                    <div className="rounded-xl p-5 border" style={{ background: 'linear-gradient(135deg, rgba(139,92,246,0.12), rgba(99,102,241,0.10))', borderColor: 'rgba(139,92,246,0.3)' }}>
                        <div className="flex items-start gap-3">
                            <span className="text-3xl">⚡</span>
                            <div>
                                <h2 className="font-bold text-lg" style={{ color: 'var(--text-primary)' }}>Enterprise Deal Configuration</h2>
                                <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                                    Configure limits, pricing, and payment for this enterprise tenant.
                                    <strong style={{ color: '#a78bfa' }}> All features + unlimited invoices</strong> are automatically enabled.
                                </p>
                            </div>
                        </div>
                    </div>

                    {overrideLoading ? (
                        <GlassCard variant="cosmos"><div className="text-sm" style={{ color: 'var(--text-secondary)' }}>Loading...</div></GlassCard>
                    ) : (
                        <>
                            {/* Current snapshot */}
                            {overrides?.overrideLimits?.dealTotalAmount && (
                                <div className="grid grid-cols-3 gap-3">
                                    {[
                                        { label: 'Deal Value', value: formatINR(overrides.overrideLimits.dealTotalAmount), color: '#818cf8' },
                                        { label: 'Max Users', value: overrides.userLimit ?? '–', color: '#34d399' },
                                        { label: 'Max Branches', value: overrides.branchLimit ?? '–', color: '#fbbf24' },
                                    ].map(({ label, value, color }) => (
                                        <div key={label} className="rounded-xl p-3 border text-center" style={{ background: `${color}10`, borderColor: `${color}30` }}>
                                            <div className="text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: `${color}cc` }}>{label}</div>
                                            <div className="text-xl font-black" style={{ color }}>{value}</div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Limits */}
                            <GlassCard variant="cosmos">
                                <div className="text-xs font-bold uppercase tracking-wider mb-4" style={{ color: 'var(--text-muted)' }}>👥 Seat & Location Limits</div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label style={labelStyle}>Max Users</label>
                                        <input type="number" min="1" placeholder="e.g. 50" value={userLimit} onChange={(e) => setUserLimit(e.target.value)} style={inputStyle} />
                                    </div>
                                    <div>
                                        <label style={labelStyle}>Max Branches</label>
                                        <input type="number" min="1" placeholder="e.g. 10" value={branchLimit} onChange={(e) => setBranchLimit(e.target.value)} style={inputStyle} />
                                    </div>
                                </div>
                                <div className="mt-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>🔓 Invoices: Unlimited &nbsp;|&nbsp; Features: All enabled</div>
                            </GlassCard>

                            {/* Deal Pricing */}
                            <GlassCard variant="cosmos">
                                <div className="text-xs font-bold uppercase tracking-wider mb-4" style={{ color: 'var(--text-muted)' }}>💰 Deal Pricing</div>
                                <div className="grid grid-cols-3 gap-3 mb-4">
                                    <div>
                                        <label style={labelStyle}>Yearly Rate (₹)</label>
                                        <input type="number" min="0" placeholder="50000" value={dealYearlyRate} onChange={(e) => setDealYearlyRate(e.target.value)} style={inputStyle} />
                                    </div>
                                    <div>
                                        <label style={labelStyle}>Term (Years)</label>
                                        <select value={dealTermYears} onChange={(e) => setDealTermYears(e.target.value)} style={inputStyle}>
                                            {Array.from({ length: 10 }, (_, i) => i + 1).map(y => (
                                                <option key={y} value={y}>{y} Year{y > 1 ? 's' : ''}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label style={labelStyle}>Discount (%)</label>
                                        <input type="number" min="0" max="100" placeholder="0" value={dealDiscountPercent} onChange={(e) => setDealDiscountPercent(e.target.value)} style={inputStyle} />
                                    </div>
                                </div>

                                {/* Live Breakdown */}
                                {yearlyRate > 0 && (
                                    <div className="rounded-xl p-4 mb-4 space-y-1.5" style={{ background: 'rgba(99,102,241,0.07)', border: '1px solid rgba(99,102,241,0.2)' }}>
                                        <div className="flex justify-between text-sm"><span style={{ color: 'var(--text-muted)' }}>{termYears} yr × {formatINR(yearlyRate)}</span><span style={{ color: 'var(--text-secondary)' }}>{formatINR(grossTotal)}</span></div>
                                        {discountPct > 0 && <div className="flex justify-between text-sm"><span style={{ color: '#f87171' }}>Discount {discountPct}%</span><span style={{ color: '#f87171' }}>− {formatINR(discountAmount)}</span></div>}
                                        <div className="flex justify-between text-sm"><span style={{ color: 'var(--text-muted)' }}>Subtotal</span><span style={{ color: 'var(--text-secondary)' }}>{formatINR(netTotal)}</span></div>
                                        <div className="flex justify-between text-sm"><span style={{ color: 'var(--text-muted)' }}>GST 18%</span><span style={{ color: 'var(--text-secondary)' }}>{formatINR(gstAmount)}</span></div>
                                        <div className="flex justify-between font-bold text-base pt-2 border-t" style={{ borderColor: 'rgba(99,102,241,0.2)' }}>
                                            <span style={{ color: 'var(--text-primary)' }}>Grand Total</span>
                                            <span style={{ color: '#818cf8', fontSize: '1.1rem' }}>{formatINR(grandTotal)}</span>
                                        </div>
                                        <div className="text-[11px] pt-1" style={{ color: 'var(--text-muted)' }}>Effective {formatINR(Math.round(grandTotal / termYears))}/year incl. GST</div>
                                    </div>
                                )}

                                <div className="grid grid-cols-2 gap-3 mb-3">
                                    <div>
                                        <label style={labelStyle}>Deal Start Date</label>
                                        <input type="date" value={dealStartDate} onChange={(e) => setDealStartDate(e.target.value)} style={inputStyle} />
                                    </div>
                                    <div>
                                        <label style={labelStyle}>Deal End Date (auto)</label>
                                        <input type="date" value={dealEndDate} readOnly style={{ ...inputStyle, opacity: 0.5 }} />
                                    </div>
                                </div>
                                <div>
                                    <label style={labelStyle}>Deal Notes</label>
                                    <textarea rows={2} placeholder="e.g. 10% off for 2-year plan. Includes onboarding support." value={dealNotes} onChange={(e) => setDealNotes(e.target.value)} style={{ ...inputStyle, resize: 'vertical' }} />
                                </div>
                            </GlassCard>

                            {overrideMessage && (
                                <div className="rounded-lg p-3 text-sm" style={{ background: overrideMessage.startsWith('✅') ? 'rgba(74,222,128,0.1)' : 'rgba(248,113,113,0.1)', border: `1px solid ${overrideMessage.startsWith('✅') ? 'rgba(74,222,128,0.3)' : 'rgba(248,113,113,0.3)'}`, color: overrideMessage.startsWith('✅') ? '#4ade80' : '#f87171' }}>
                                    {overrideMessage}
                                </div>
                            )}

                            <div className="flex justify-end">
                                <Button variant="cosmos" onClick={handleSaveOverrides} disabled={overrideSaving}>
                                    {overrideSaving ? 'Saving...' : '⚡ Save Enterprise Deal'}
                                </Button>
                            </div>

                            {/* ─── Payment Section ─── */}
                            <div className="pt-2">
                                <div className="h-px mb-4" style={{ background: 'var(--card-border)' }} />
                                <div className="text-xs font-bold uppercase tracking-wider mb-4" style={{ color: 'var(--text-muted)' }}>💳 Payment</div>

                                {!paymentRecord ? (
                                    <GlassCard variant="cosmos">
                                        <div className="flex items-center justify-between gap-4">
                                            <div>
                                                <div className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Generate Payment Request</div>
                                                <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                                                    {grandTotal > 0 ? `Creates a payment of ${formatINR(grandTotal)} (incl. 18% GST)` : 'Set deal pricing above first, then generate a payment link.'}
                                                </div>
                                            </div>
                                            <Button variant="cosmos" onClick={handleGeneratePaymentLink} disabled={paymentCreating || grandTotal <= 0}>
                                                {paymentCreating ? 'Creating...' : 'Generate'}
                                            </Button>
                                        </div>
                                    </GlassCard>
                                ) : (
                                    <GlassCard variant="cosmos">
                                        {/* Payment record details */}
                                        <div className="flex items-center justify-between mb-3">
                                            <div className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Payment #{paymentRecord.quotationNumber}</div>
                                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase border" style={{ color: paymentStatusColor, borderColor: `${paymentStatusColor}50`, background: `${paymentStatusColor}15` }}>
                                                {paymentStatus || 'PENDING'}
                                            </span>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2 text-sm mb-4">
                                            <div><span style={{ color: 'var(--text-muted)' }}>Amount:</span> <span style={{ color: 'var(--text-primary)' }}>{formatINR(paymentRecord.totalAmount || 0)}</span></div>
                                            <div><span style={{ color: 'var(--text-muted)' }}>Business:</span> <span style={{ color: 'var(--text-primary)' }}>{paymentRecord.businessName}</span></div>
                                            <div><span style={{ color: 'var(--text-muted)' }}>Email:</span> <span style={{ color: 'var(--text-primary)' }}>{paymentRecord.contactEmail || '-'}</span></div>
                                            <div><span style={{ color: 'var(--text-muted)' }}>Phone:</span> <span style={{ color: 'var(--text-primary)' }}>{paymentRecord.contactPhone || '-'}</span></div>
                                        </div>

                                        {/* Payment link if available */}
                                        {paymentRecord.paymentLink && (
                                            <div className="mb-3 p-3 rounded-lg" style={{ background: 'rgba(99,102,241,0.08)', border: '1px solid rgba(99,102,241,0.2)' }}>
                                                <div className="text-xs font-semibold mb-1" style={{ color: '#a5b4fc' }}>Payment Link</div>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs font-mono flex-1 truncate" style={{ color: 'var(--text-secondary)' }}>{paymentRecord.paymentLink}</span>
                                                    <button onClick={() => { navigator.clipboard.writeText(paymentRecord.paymentLink); setPaymentMessage('✅ Link copied!'); }}
                                                        className="text-xs px-2 py-1 rounded" style={{ background: 'rgba(99,102,241,0.2)', color: '#818cf8' }}>Copy</button>
                                                </div>
                                            </div>
                                        )}

                                        {/* Gateway order info */}
                                        {gatewayOrder && (
                                            <div className="mb-3 p-3 rounded-lg" style={{ background: 'rgba(52,211,153,0.08)', border: '1px solid rgba(52,211,153,0.2)' }}>
                                                <div className="text-xs font-semibold mb-1" style={{ color: '#6ee7b7' }}>Razorpay Order</div>
                                                <div className="text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>ID: {gatewayOrder.orderId || gatewayOrder.id}</div>
                                                {gatewayOrder.amount && <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Amount: ₹{(gatewayOrder.amount / 100).toLocaleString('en-IN')}</div>}
                                            </div>
                                        )}

                                        {/* Actions */}
                                        <div className="flex flex-wrap gap-2 mt-2">
                                            {(paymentStatus === 'PENDING') && (
                                                <>
                                                    {!gatewayOrder && (
                                                        <Button variant="cosmos" onClick={handleCreateGatewayOrder} disabled={gatewayOrderCreating}>
                                                            {gatewayOrderCreating ? 'Creating order...' : '🔗 Create Razorpay Order'}
                                                        </Button>
                                                    )}
                                                    <button onClick={handleMarkPaid}
                                                        className="px-3 py-2 rounded-lg text-sm font-medium border transition-colors"
                                                        style={{ borderColor: '#4ade8057', color: '#4ade80', background: '#4ade8010' }}>
                                                        ✓ Mark as Paid
                                                    </button>
                                                    <button onClick={handleMarkFailed}
                                                        className="px-3 py-2 rounded-lg text-sm font-medium border transition-colors"
                                                        style={{ borderColor: '#f8717157', color: '#f87171', background: '#f8717110' }}>
                                                        ✕ Mark as Failed
                                                    </button>
                                                </>
                                            )}
                                            {(paymentStatus === 'PAID' || paymentStatus === 'VERIFIED') && (
                                                <button onClick={handleMarkRefunded}
                                                    className="px-3 py-2 rounded-lg text-sm font-medium border transition-colors mt-2"
                                                    style={{ borderColor: '#fb923c57', color: '#fb923c', background: '#fb923c10' }}>
                                                    ↺ Mark as Refunded
                                                </button>
                                            )}
                                        </div>

                                        {paymentStatus === 'PAID' || paymentStatus === 'VERIFIED' ? (
                                            <div className="mt-4 p-3 rounded-lg text-sm font-semibold" style={{ background: 'rgba(74,222,128,0.1)', border: '1px solid rgba(74,222,128,0.3)', color: '#4ade80' }}>
                                                ✅ Payment received — tenant is active on Enterprise plan.
                                            </div>
                                        ) : paymentStatus === 'REFUNDED' ? (
                                            <div className="mt-4 p-3 rounded-lg text-sm font-semibold" style={{ background: 'rgba(251,146,60,0.1)', border: '1px solid rgba(251,146,60,0.3)', color: '#fb923c' }}>
                                                ↺ Payment was refunded to the customer.
                                            </div>
                                        ) : paymentStatus === 'FAILED' ? (
                                            <div className="mt-4 p-3 rounded-lg text-sm font-semibold" style={{ background: 'rgba(248,113,113,0.1)', border: '1px solid rgba(248,113,113,0.3)', color: '#f87171' }}>
                                                ❌ Payment failed or was cancelled.
                                            </div>
                                        ) : null}
                                    </GlassCard>
                                )}

                                {paymentMessage && (
                                    <div className="mt-2 rounded-lg p-3 text-sm" style={{ background: paymentMessage.startsWith('✅') ? 'rgba(74,222,128,0.1)' : 'rgba(248,113,113,0.1)', border: `1px solid ${paymentMessage.startsWith('✅') ? 'rgba(74,222,128,0.3)' : 'rgba(248,113,113,0.3)'}`, color: paymentMessage.startsWith('✅') ? '#4ade80' : '#f87171' }}>
                                        {paymentMessage}
                                    </div>
                                )}
                            </div>
                            {/* 📜 Full Payment History for this Tenant */}
                            <div className="mt-8 space-y-4">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>📜 Payment History</h3>
                                        <span className="text-xs px-2 py-0.5 rounded-full bg-white/10 text-white/40">{paymentHistory.length}</span>
                                    </div>
                                    <button
                                        onClick={() => setPaymentRecord({ ...paymentRecord, _refresh: Date.now() })}
                                        className="text-[10px] uppercase font-bold tracking-widest text-[#818cf8] hover:text-[#a78bfa] transition-colors"
                                    >
                                        ↻ Refresh History
                                    </button>
                                </div>
                                <div className="space-y-3">
                                    {paymentHistory.map((p) => {
                                        const statusColor = p.status === 'PAID' || p.status === 'VERIFIED' ? '#4ade80' : p.status === 'FAILED' ? '#f87171' : p.status === 'REFUNDED' ? '#fb923c' : '#94a3b8';
                                        return (
                                            <div key={p.id} className="p-4 rounded-xl border bg-black/20 group transition-all hover:bg-black/30" style={{ borderColor: 'rgba(255,255,255,0.05)' }}>
                                                <div className="flex items-center justify-between mb-2">
                                                    <div className="flex items-center gap-3">
                                                        <div className="font-bold text-sm text-white/90">#{p.quotationNumber}</div>
                                                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase border"
                                                            style={{ color: statusColor, borderColor: `${statusColor}40`, background: `${statusColor}10` }}>
                                                            {p.status}
                                                        </span>
                                                    </div>
                                                    <div className="text-[10px] font-mono text-white/30">{new Date(p.createdAt).toLocaleString()}</div>
                                                </div>
                                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-[11px]">
                                                    <div><span className="text-white/40 block uppercase mb-0.5">Grand Total</span><span className="text-white/80 font-bold text-sm">{formatINR(Number(p.totalAmount))}</span></div>
                                                    <div><span className="text-white/40 block uppercase mb-0.5">Method</span><span className="text-white/80">{p.paymentMethod || '–'}</span></div>
                                                    <div><span className="text-white/40 block uppercase mb-0.5">Type</span><span className="text-white/80">{p.metadata?.type || 'DEAL'}</span></div>
                                                    <div><span className="text-white/40 block uppercase mb-0.5">Sales Exec</span><span className="text-white/80">{p.salesExecutive?.name || 'ADMIN'}</span></div>
                                                </div>

                                                {/* Meta details (Failed reason, Refund reason, etc.) */}
                                                {(p.metadata?.paymentFailureReason || p.metadata?.refundReason) && (
                                                    <div className="mt-3 p-2 rounded bg-red-500/5 border border-red-500/10 text-[10px]" style={{ color: p.metadata?.refundReason ? '#fb923c' : '#f87171' }}>
                                                        <strong>{p.metadata?.refundReason ? 'Refund Reason: ' : 'Failure Reason: '}</strong>
                                                        {p.metadata?.refundReason || p.metadata?.paymentFailureReason}
                                                    </div>
                                                )}

                                                <div className="mt-3 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    {(p.status === 'PENDING') && (
                                                        <button
                                                            onClick={async () => {
                                                                const reason = prompt('Enter failure reason:');
                                                                if (reason === null) return;
                                                                const res = await fetch(`${API_URL}/sales/payment/${p.id}/mark-failed`, {
                                                                    method: 'POST',
                                                                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                                                                    body: JSON.stringify({ reason }),
                                                                });
                                                                if (res.ok) setPaymentRecord({ ...paymentRecord, _refresh: Date.now() }); // Trigger refresh
                                                            }}
                                                            className="text-[10px] px-2 py-1 rounded bg-red-500/10 text-red-500 hover:bg-red-500/20">Mark Failed</button>
                                                    )}
                                                    {(p.status === 'PAID' || p.status === 'VERIFIED') && (
                                                        <button
                                                            onClick={async () => {
                                                                const reason = prompt('Enter refund reason:');
                                                                if (reason === null) return;
                                                                const res = await fetch(`${API_URL}/sales/payment/${p.id}/mark-refunded`, {
                                                                    method: 'POST',
                                                                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                                                                    body: JSON.stringify({ reason }),
                                                                });
                                                                if (res.ok) setPaymentRecord({ ...paymentRecord, _refresh: Date.now() }); // Trigger refresh
                                                            }}
                                                            className="text-[10px] px-2 py-1 rounded bg-orange-500/10 text-orange-500 hover:bg-orange-500/20">Mark Refunded</button>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                    {paymentHistory.length === 0 && (
                                        <div className="text-sm text-center py-6 text-white/20 border border-dashed border-white/10 rounded-xl">No payment history found.</div>
                                    )}
                                </div>
                            </div>
                        </>
                    )}
                </div>
            )}

            {/* ── SUBSCRIPTION ── */}
            {activeTab === 'billing' && (
                <div className="grid grid-cols-1 gap-6 max-w-2xl">
                    <GlassCard variant="cosmos">
                        <h3 className="text-lg font-bold mb-4" style={{ color: 'var(--text-primary)' }}>Subscription</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                            {[['Plan', plan?.name], ['Status', subscription?.status], ['Payment Status', subscription?.paymentStatus], ['Billing Cycle', subscription?.billingCycle], ['Start', startDate?.toLocaleDateString()], ['End', planExpiryDate?.toLocaleDateString()], ['Days Left', daysRemaining != null ? `${daysRemaining}d` : null], ['Auto Renew', subscription?.autoRenew ? 'Yes' : 'No']].map(([k, v]) => (
                                <div key={k}><span style={{ color: 'var(--text-muted)' }}>{k}:</span> <span style={{ color: 'var(--text-primary)' }}>{v || '-'}</span></div>
                            ))}
                        </div>
                    </GlassCard>
                </div>
            )}
        </div>
    );
}
