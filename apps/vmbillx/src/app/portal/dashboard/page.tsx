'use client';

import { Button } from '@/components/ui/Button';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useShop } from '@/context/ShopContext';
import Link from 'next/link';
import { DashboardService } from '@/services/dashboardService';
import { SalesTrendChart } from '@/components/charts/SalesTrendChart';
import { OutstandingAgeingChart } from '@/components/charts/OutstandingAgeingChart';
import { ProductPerformanceChart } from '@/components/charts/ProductPerformanceChart';
import { PaymentSplitChart } from '@/components/charts/PaymentSplitChart';
import { GSTSummaryChart } from '@/components/charts/GSTSummaryChart';
import { useSystemState } from '@/context/SystemStateContext';
import { ErrorState } from '@/components/system-states/ErrorState';
import {
    Search,
    FileText,
    Settings,
    Wallet,
    ShoppingCart,
    Package,
    Zap,
    BookOpen,
    Users,
    ChevronRight,
} from 'lucide-react';
import {
    PremiumPanel,
    PremiumKpiCard,
} from '@/components/dashboard/premium';
import { getAuthClaimsFromStorage, getAuthTenantIdFromStorage, getTokenFromStorage } from '@/lib/auth/token';

type DatePreset = 'today' | 'week' | 'month' | 'all';

const PRESET_OPTIONS: Array<{ id: DatePreset; label: string }> = [
    { id: 'today', label: 'Today' },
    { id: 'week', label: '7 Days' },
    { id: 'month', label: 'Month' },
    { id: 'all', label: 'FY' },
];

const PREMIUM_CHART_CARD_CLASS =
    'rounded-[18px] border border-[var(--dashboard-border)] bg-[var(--dashboard-surface-alt)] [box-shadow:var(--dashboard-card-shadow)] transition-all duration-150 hover:-translate-y-[1px] hover:[box-shadow:var(--dashboard-card-shadow-hover)]';

const formatLocalDate = (date: Date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const getDateRangeForPreset = (preset: DatePreset) => {
    const today = new Date();
    // Use local end of day to ensure we don't miss anything created today
    const end = formatLocalDate(today);
    const currentMonth = today.getMonth();
    
    // FY starts April 1st
    const fyStartYear = currentMonth >= 3 ? today.getFullYear() : today.getFullYear() - 1;
    const fyStart = `${fyStartYear}-04-01T00:00:00.000+05:30`;
    const todayStart = `${formatLocalDate(today)}T00:00:00.000+05:30`;

    if (preset === 'all') return { start: fyStart, end };
    if (preset === 'today') return { start: todayStart, end };
    
    if (preset === 'week') {
        const startDate = new Date(today);
        startDate.setDate(today.getDate() - 6);
        return { 
            start: `${formatLocalDate(startDate)}T00:00:00.000+05:30`, 
            end 
        };
    }

    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    return { 
        start: `${formatLocalDate(monthStart)}T00:00:00.000+05:30`, 
        end 
    };
};

export default function CustomerDashboard() {
    const router = useRouter();
    const { shopDetails } = useShop();
    const { state, showServerError, resetState } = useSystemState();
    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
    const [loading, setLoading] = useState(true);
    const [datePreset, setDatePreset] = useState<DatePreset>('all');
    const [dateRange, setDateRange] = useState(() => getDateRangeForPreset('all'));
    const [globalSearch, setGlobalSearch] = useState('');

    const [metrics, setMetrics] = useState<any>(null);
    const [salesTrend, setSalesTrend] = useState<any[]>([]);
    const [outstandingByAge, setOutstandingByAge] = useState<any[]>([]);
    const [productPerf, setProductPerf] = useState<any[]>([]);
    const [paymentSplit, setPaymentSplit] = useState<any[]>([]);
    const [gstSummary, setGstSummary] = useState<any[]>([]);
    const [expenseStats, setExpenseStats] = useState<any>(null);
    const [tenantDetails, setTenantDetails] = useState<any>(null);

    useEffect(() => {
        const loadAccessPanel = async () => {
            try {
                const token = getTokenFromStorage();
                const tenantId = getAuthTenantIdFromStorage();
                if (!token || !tenantId) return;

                const tenantRes = await fetch(`${API_URL}/tenants/${tenantId}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });

                if (tenantRes.ok) {
                    setTenantDetails(await tenantRes.json());
                }
            } catch {
                // do not block dashboard on plan panel failures
            }
        };

        loadAccessPanel();
    }, [API_URL]);

    useEffect(() => {
        const loadData = async () => {
            try {
                setLoading(true);
                const { start, end } = dateRange;

                const results = await Promise.allSettled([
                    DashboardService.getMetrics(start, end),
                    DashboardService.getSalesTrend(start, end),
                    DashboardService.getOutstandingAgeing(),
                    DashboardService.getProductPerformance(start, end),
                    DashboardService.getPaymentSplit(start, end),
                    DashboardService.getGSTSummary(start, end),
                    DashboardService.getExpenseStats(start, end),
                ]);

                const failed = results.filter((r) => r.status === 'rejected');
                if (failed.length > 0) {
                    showServerError('Some business data could not be loaded.');
                    return;
                }

                const [m, s, o, p, pay, g, ex] = results.map(
                    (r) => (r as PromiseFulfilledResult<any>).value,
                );

                setMetrics(
                    m || {
                        totalSales: 0,
                        invoiceCount: 0,
                        avgInvoiceValue: 0,
                        outstanding: 0,
                        totalCustomers: 0,
                        topProduct: 'N/A',
                    },
                );
                setSalesTrend(s || []);
                setOutstandingByAge(o || []);
                setProductPerf(p || []);
                setPaymentSplit(pay || []);
                setGstSummary(g || []);
                setExpenseStats(ex || { thisMonth: 0 });
            } catch (error) {
                console.error('Failed to load dashboard data', error);
                showServerError();
            } finally {
                setLoading(false);
            }
        };
        loadData();
    }, [dateRange, showServerError]);

    const fmt = (val: number) => {
        if (!val) return '₹0';
        const absVal = Math.abs(val);
        if (absVal >= 10000000) {
            return `₹${(val / 10000000).toLocaleString('en-IN', { maximumFractionDigits: 2 })}Cr`;
        }
        if (absVal >= 100000) {
            return `₹${(val / 100000).toLocaleString('en-IN', { maximumFractionDigits: 2 })}L`;
        }
        return `₹${val.toLocaleString('en-IN', {
            maximumFractionDigits: 0,
        })}`;
    };

    const totalSales = Number(metrics?.totalSales || 0);
    const totalPaid = Number(metrics?.totalPaid || 0);
    const totalOutstanding = Number(metrics?.totalOutstanding || 0);
    const invoiceCount = Number(metrics?.invoiceCount || 0);
    const avgInvoice = invoiceCount > 0 ? totalSales / invoiceCount : 0;
    const thisPeriodExpense = Number(expenseStats?.thisMonth || 0);
    const collectionRate = totalSales > 0 ? (totalPaid / totalSales) * 100 : 0;
    const netFlow = totalSales - thisPeriodExpense;
    const topProductName = productPerf?.[0]?.name || 'No product signal yet';
    const topProductQty = Number(productPerf?.[0]?.quantity || 0);

    const topPayment = [...(paymentSplit || [])].sort(
        (a, b) => Number(b.value || 0) - Number(a.value || 0),
    )[0];
    const topPaymentLabel = topPayment
        ? `${topPayment.name} (${Math.round(
            (Number(topPayment.value || 0) / Math.max(totalSales, 1)) * 100,
        )}%)`
        : 'No payment mix data';

    const worstOutstandingBucket = [...(outstandingByAge || [])].sort(
        (a, b) => Number(b.value || 0) - Number(a.value || 0),
    )[0];
    const worstOutstandingLabel =
        worstOutstandingBucket && Number(worstOutstandingBucket.value || 0) > 0
            ? `${worstOutstandingBucket.name}: ${fmt(
                Number(worstOutstandingBucket.value || 0),
            )}`
            : 'No ageing exposure';

    const hasMetricsData = Boolean(
        totalSales > 0 ||
        invoiceCount > 0 ||
        totalOutstanding > 0 ||
        thisPeriodExpense > 0,
    );

    const subscription = tenantDetails?.subscription;
    const plan = subscription?.plan;
    const selectedPlanName =
        plan?.name ||
        tenantDetails?.businessConfig?.selectedPlanName ||
        (tenantDetails?.isTrial ? 'Trial' : null);
    const currentPlanStatus = tenantDetails?.isTrial
        ? 'TRIAL'
        : subscription?.status || 'INACTIVE';
    const paymentStatusLabel = tenantDetails?.isTrial
        ? 'TRIAL_ACTIVE'
        : subscription?.paymentStatus || 'PENDING';

    const expiryDate = subscription?.endDate
        ? new Date(subscription.endDate)
        : tenantDetails?.trialEndDate
            ? new Date(tenantDetails.trialEndDate)
            : null;

    const daysLeft = expiryDate
        ? Math.ceil((expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
        : null;
    const isPlanExpiringSoon = daysLeft !== null && daysLeft <= 30;
    const hasBankGap = !shopDetails?.paymentProfile?.isBankDetailsComplete;
    const hasUpiGap = Boolean(
        shopDetails?.paymentProfile?.upiQrEnabled
        && !shopDetails?.paymentProfile?.isUpiComplete,
    );
    
    const role = getAuthClaimsFromStorage()?.role;
    const isCAAccount = role === 'TENANT_CA';

    if (state === 'ERROR') {
        return (
            <div className="flex items-center justify-center h-full">
                <ErrorState
                    onRetry={() => {
                        resetState();
                        setDateRange({ ...dateRange });
                    }}
                />
            </div>
        );
    }

    if (loading) {
        return (
            <div className="flex min-h-[100dvh] flex flex-col items-center justify-center">
                <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-t-2 border-[var(--primary)]" />
            </div>
        );
    }

    return (
        <div className="portal-dashboard-enterprise space-y-6 pb-8">
            {(hasBankGap || hasUpiGap) && (
                <section className="rounded-[16px] border border-amber-500/40 bg-amber-500/10 p-4">
                    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <div>
                            <p className="text-sm font-semibold text-amber-600">
                                Action required: Complete payment profile
                            </p>
                            <p className="mt-1 text-xs text-[var(--text-secondary)]">
                                {hasUpiGap ? 'UPI ID is missing for invoice QR. ' : ''}
                                {hasBankGap ? 'Bank details are incomplete for invoice footer.' : ''}
                            </p>
                        </div>
                        <Button
                            variant="ghost"
                            className="border border-amber-500/40 text-amber-700 hover:bg-amber-500/10"
                            onClick={() => router.push('/portal/settings?tab=business-profile')}
                        >
                            Complete Now
                        </Button>
                    </div>
                </section>
            )}
            <section className="rounded-[20px] border border-[var(--dashboard-border)] bg-[var(--dashboard-surface)] p-6 md:p-8 [box-shadow:var(--dashboard-card-shadow)]">
                <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
                    <div className="space-y-5">
                        <div className="inline-flex items-center gap-2 rounded-[999px] border border-[var(--dashboard-accent-border)] bg-[var(--dashboard-accent-soft)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--dashboard-accent)]">
                            <Zap size={14} />
                            Enterprise Control Layer
                        </div>

                        <div>
                            <h1 className="text-[28px] font-bold leading-[36px] tracking-tight text-[var(--dashboard-heading)] md:text-[34px] md:leading-[42px]">
                                VM Billing Intelligence Hub
                            </h1>
                            <p className="mt-2.5 max-w-2xl text-sm font-medium leading-relaxed text-[var(--dashboard-body)] opacity-90">
                                Real-time command interface for revenue analytics, collection velocity,
                                and operational readiness in the new financial year.
                            </p>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-3">
                            <PremiumPanel tone="teal" className="flex h-full flex-col justify-between p-4 xl:p-5 min-w-0">
                                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--dashboard-muted)] truncate">Gross Revenue</p>
                                <p className="mt-2 text-[24px] xl:text-[28px] font-extrabold leading-8 tracking-tight text-[var(--dashboard-heading)] drop-shadow-sm">{fmt(totalSales)}</p>
                            </PremiumPanel>
                            <PremiumPanel tone="emerald" className="flex h-full flex-col justify-between p-4 xl:p-5 min-w-0">
                                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--dashboard-muted)] truncate">Collection Rate</p>
                                <p className="mt-2 text-[24px] xl:text-[28px] font-extrabold leading-8 tracking-tight text-[var(--dashboard-heading)] drop-shadow-sm">{collectionRate.toFixed(1)}%</p>
                            </PremiumPanel>
                            <PremiumPanel tone="neutral" className="flex h-full flex-col justify-between p-4 xl:p-5 min-w-0">
                                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--dashboard-muted)] truncate">Net Flow</p>
                                <p className={`mt-2 text-[24px] xl:text-[28px] font-extrabold leading-8 tracking-tight drop-shadow-sm ${netFlow >= 0 ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'}`}>
                                    {fmt(netFlow)}
                                </p>
                            </PremiumPanel>
                        </div>
                    </div>

                    <PremiumPanel tone="neutral" className="p-5 md:p-6">
                        <div className="space-y-4">
                            <div className="flex items-center justify-between gap-3">
                                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--dashboard-muted)]">
                                    Command Bar
                                </p>
                                <Link
                                    href="/portal/reports?tab=dashboard"
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--dashboard-accent)] transition-opacity hover:opacity-80"
                                >
                                    Explore Reports <ChevronRight size={14} />
                                </Link>
                            </div>

                            <div className="relative">
                                <Search
                                    size={16}
                                    className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--dashboard-muted)]"
                                />
                                <input
                                    value={globalSearch}
                                    onChange={(e) => setGlobalSearch(e.target.value)}
                                    type="text"
                                    placeholder="Search invoice, customer, payment..."
                                    className="h-12 w-full rounded-[12px] border border-[var(--dashboard-border)] bg-[var(--dashboard-input-bg)] pl-12 pr-4 text-sm font-medium text-[var(--dashboard-heading)] placeholder:text-[var(--dashboard-muted)] outline-none transition-all duration-150 focus:border-[var(--dashboard-accent-border)] focus:shadow-[0_0_0_3px_var(--dashboard-accent-soft)]"
                                />
                            </div>

                            <div className="flex flex-wrap gap-2">
                                {PRESET_OPTIONS.map((option) => {
                                    const active = datePreset === option.id;
                                    return (
                                        <button
                                            key={option.id}
                                            type="button"
                                            onClick={() => {
                                                setDatePreset(option.id);
                                                setDateRange(getDateRangeForPreset(option.id));
                                            }}
                                            className={[
                                                'rounded-[12px] border px-3 py-2 text-xs font-semibold uppercase tracking-[0.08em] transition-all duration-150',
                                                active
                                                    ? 'border-[var(--dashboard-accent-border)] bg-[var(--dashboard-accent-soft)] text-[var(--dashboard-accent)]'
                                                    : 'border-[var(--dashboard-border)] bg-[var(--dashboard-surface-alt)] text-[var(--dashboard-body)] hover:border-[var(--dashboard-accent-border)] hover:text-[var(--dashboard-heading)]',
                                            ].join(' ')}
                                        >
                                            {option.label}
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                                {!isCAAccount && (
                                    <Button
                                        variant="fresh"
                                        className="h-11 rounded-[12px] text-sm font-semibold"
                                        onClick={() => router.push('/portal/billing')}
                                    >
                                        New Bill
                                    </Button>
                                )}
                                <Button
                                    variant="ghost"
                                    className="h-11 rounded-[12px] border border-[var(--dashboard-border)] bg-[var(--dashboard-surface-alt)] text-[var(--dashboard-heading)] hover:bg-[var(--dashboard-hover)]"
                                    onClick={() => router.push('/portal/reports?tab=dashboard')}
                                >
                                    Reports
                                </Button>
                                {!isCAAccount && (
                                    <Button
                                        variant="ghost"
                                        className="h-11 rounded-[12px] border border-[var(--dashboard-border)] bg-[var(--dashboard-surface-alt)] text-[var(--dashboard-heading)] hover:bg-[var(--dashboard-hover)]"
                                        onClick={() => router.push('/portal/settings')}
                                    >
                                        Settings
                                    </Button>
                                )}
                            </div>
                        </div>
                    </PremiumPanel>
                </div>
            </section>

            {tenantDetails && (
                <PremiumPanel tone="neutral" className="p-5 md:p-6">
                    <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr] lg:items-center">
                        <div>
                            <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--dashboard-muted)] font-semibold">
                                Subscription Snapshot
                            </p>
                            <h2 className="mt-2 text-2xl font-medium leading-8 text-[var(--dashboard-heading)]">
                                {selectedPlanName || 'No Plan'} · {currentPlanStatus}
                            </h2>
                            <p className="mt-2 text-sm font-normal leading-5 text-[var(--dashboard-body)]">
                                Payment: {paymentStatusLabel}
                                {expiryDate ? ` · Expires ${expiryDate.toLocaleDateString('en-IN')}` : ''}
                                {daysLeft !== null ? ` · ${daysLeft} day(s) left` : ''}
                            </p>
                            {isPlanExpiringSoon ? (
                                <p className="mt-2 text-xs font-semibold text-[var(--color-danger)]">
                                    Renewal is due soon. Review subscription in settings.
                                </p>
                            ) : null}
                        </div>
                        <div className="flex flex-wrap gap-2 lg:justify-end">
                            {!isCAAccount && (
                                <>
                                    <Button
                                        variant="ghost"
                                        onClick={() => router.push('/portal/settings?tab=subscription-plan')}
                                        className="rounded-[12px] border border-[var(--dashboard-border)] bg-[var(--dashboard-surface-alt)] text-[var(--dashboard-heading)] hover:bg-[var(--dashboard-hover)]"
                                    >
                                        Manage Plan
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        onClick={() => router.push('/portal/settings')}
                                        className="rounded-[12px] border border-[var(--dashboard-border)] bg-[var(--dashboard-surface-alt)] text-[var(--dashboard-heading)] hover:bg-[var(--dashboard-hover)]"
                                    >
                                        Workspace Settings
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>
                </PremiumPanel>
            )}

            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <PremiumKpiCard
                    label="Revenue"
                    value={fmt(totalSales)}
                    meta={totalSales > 0 ? `${invoiceCount} invoices this period` : "Awaiting first invoice for FY26"}
                    tone="gradient"
                    icon={<ShoppingCart size={18} />}
                />
                <PremiumKpiCard
                    label="Collections"
                    value={fmt(totalPaid)}
                    meta={`${collectionRate.toFixed(1)}% realized`}
                    tone="teal"
                    icon={<Wallet size={18} />}
                />
                <PremiumKpiCard
                    label="Outstanding"
                    value={fmt(totalOutstanding)}
                    meta="Open receivables across due invoices"
                    tone="neutral"
                    icon={<BookOpen size={18} />}
                />
                <PremiumKpiCard
                    label="Expenses"
                    value={fmt(thisPeriodExpense)}
                    meta="Tracked expense outflow"
                    tone="emerald"
                    icon={<FileText size={18} />}
                />
            </section>

            <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <PremiumPanel tone="neutral" interactive className="flex h-full flex-col justify-between p-4 xl:p-5 min-w-0">
                    <p className="text-[11px] uppercase tracking-wider text-[var(--dashboard-muted)] font-semibold truncate">Average Invoice</p>
                    <p className="mt-2 text-xl xl:text-3xl font-extrabold leading-8 tracking-tight text-[var(--dashboard-heading)] drop-shadow-sm truncate">{fmt(avgInvoice)}</p>
                    <p className="mt-2 text-[11px] font-medium leading-5 text-[var(--dashboard-muted)] truncate">Average ticket size for chosen period</p>
                </PremiumPanel>
                <PremiumPanel tone="neutral" interactive className="flex h-full flex-col justify-between p-4 xl:p-5 min-w-0">
                    <p className="text-[11px] uppercase tracking-wider text-[var(--dashboard-muted)] font-semibold truncate">Top Product</p>
                    <p className="mt-2 text-xl xl:text-2xl truncate font-bold leading-8 tracking-tight text-[var(--dashboard-heading)] drop-shadow-sm">{topProductName}</p>
                    <p className="mt-2 text-[11px] font-medium leading-5 text-[var(--dashboard-muted)] truncate">
                        {topProductQty > 0 ? `${topProductQty} unit(s) sold` : 'No product trend yet'}
                    </p>
                </PremiumPanel>
                <PremiumPanel tone="neutral" interactive className="flex h-full flex-col justify-between p-4 xl:p-5 min-w-0">
                    <p className="text-[11px] uppercase tracking-wider text-[var(--dashboard-muted)] font-semibold truncate">Top Payment Mode</p>
                    <p className="mt-2 text-xl xl:text-3xl font-extrabold leading-8 tracking-tight text-[var(--dashboard-heading)] drop-shadow-sm truncate">{topPaymentLabel}</p>
                    <p className="mt-2 text-[11px] font-medium leading-5 text-[var(--dashboard-muted)] truncate">Dominant payment behavior</p>
                </PremiumPanel>
                <PremiumPanel tone="neutral" interactive className="flex h-full flex-col justify-between p-4 xl:p-5 min-w-0">
                    <p className="text-[11px] uppercase tracking-wider text-[var(--dashboard-muted)] font-semibold truncate">Collections Risk</p>
                    <p className="mt-2 text-xl xl:text-2xl font-bold leading-8 tracking-tight text-[var(--dashboard-heading)] drop-shadow-sm truncate">
                        {worstOutstandingLabel.includes(': ') ? (
                            <>
                                <span className="text-sm font-semibold tracking-normal text-[var(--dashboard-muted)]">{worstOutstandingLabel.split(': ')[0]}: </span>
                                <span className="font-extrabold">{worstOutstandingLabel.split(': ')[1]}</span>
                            </>
                        ) : (
                            worstOutstandingLabel
                        )}
                    </p>
                    <p className="mt-2 text-[11px] font-medium leading-5 text-[var(--dashboard-muted)] truncate">Highest ageing bucket in receivables</p>
                </PremiumPanel>
            </section>

            <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
                <div className="xl:col-span-8">
                    <SalesTrendChart data={salesTrend} cardClassName={PREMIUM_CHART_CARD_CLASS} title="Revenue Trendline" />
                </div>
                <div className="xl:col-span-4">
                    <OutstandingAgeingChart
                        data={outstandingByAge}
                        cardClassName={PREMIUM_CHART_CARD_CLASS}
                        title="Outstanding Age Brackets"
                    />
                </div>
                <div className="xl:col-span-5">
                    <ProductPerformanceChart
                        data={productPerf}
                        cardClassName={PREMIUM_CHART_CARD_CLASS}
                        title="Top Product Velocity"
                    />
                </div>
                <div className="xl:col-span-4 flex-1">
                    <PaymentSplitChart
                        data={paymentSplit}
                        cardClassName={`${PREMIUM_CHART_CARD_CLASS}`}
                        title="Payment Mix"
                    />
                </div>
                <div className="xl:col-span-3">
                    <GSTSummaryChart
                        data={gstSummary}
                        cardClassName={PREMIUM_CHART_CARD_CLASS}
                        title="GST Signal"
                    />
                </div>
            </section>

            <section className="grid gap-4 md:grid-cols-3">
                <PremiumPanel tone="neutral" interactive className="flex h-full flex-col bg-[var(--dashboard-surface-alt)] p-5">
                    <div className="flex items-center justify-between mb-3">
                        <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--dashboard-muted)] font-semibold">Dashboard Health</p>
                        <Users size={16} className="text-[var(--dashboard-accent)]" />
                    </div>
                    <p className="text-sm font-semibold text-[var(--dashboard-heading)]">
                        {hasMetricsData ? 'Signals are live and synchronized.' : 'No transactional data in selected range.'}
                    </p>
                </PremiumPanel>
                <PremiumPanel tone="neutral" interactive className="flex h-full flex-col bg-[var(--dashboard-surface-alt)] p-5">
                    <div className="flex items-center justify-between mb-3">
                        <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--dashboard-muted)] font-semibold">Operational Focus</p>
                        <Package size={16} className="text-[var(--dashboard-accent)]" />
                    </div>
                    <p className="text-xs font-semibold text-[var(--dashboard-heading)] leading-snug">
                        {totalSales === 0 
                            ? 'April 1st Transition: New data will appear as you create invoices for the current year.'
                            : 'Push slow ageing buckets to reminders and optimize collection cycles.'}
                    </p>
                </PremiumPanel>
                <PremiumPanel tone="neutral" interactive className="flex h-full flex-col bg-[var(--dashboard-surface-alt)] p-5">
                    <div className="flex items-center justify-between mb-3">
                        <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--dashboard-muted)] font-semibold">Quick Navigation</p>
                        <Settings size={16} className="text-[var(--dashboard-accent)]" />
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Link
                            href="/portal/reports?tab=dashboard"
                            className="inline-flex items-center gap-1 rounded-[12px] border border-[var(--dashboard-accent-border)] bg-[var(--dashboard-accent-soft)] px-3 py-2 text-xs font-semibold text-[var(--dashboard-accent)] transition-all duration-150 hover:opacity-85"
                        >
                            Reports <ChevronRight size={13} />
                        </Link>
                        <Link
                            href="/portal/billing/list"
                            className="inline-flex items-center gap-1 rounded-[12px] border border-[var(--dashboard-border)] bg-[var(--dashboard-surface)] px-3 py-2 text-xs font-semibold text-[var(--dashboard-heading)] transition-all duration-150 hover:bg-[var(--dashboard-hover)]"
                        >
                            Invoices <ChevronRight size={13} />
                        </Link>
                    </div>
                </PremiumPanel>
            </section>
        </div>
    );
}
