'use client';

import { Button } from '@/components/ui/Button';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useShop } from '@/context/ShopContext';
import { DashboardService } from '@/services/dashboardService';
import { SalesTrendChart } from '@/components/charts/SalesTrendChart';
import { OutstandingAgeingChart } from '@/components/charts/OutstandingAgeingChart';
import { ProductPerformanceChart } from '@/components/charts/ProductPerformanceChart';
import { PaymentSplitChart } from '@/components/charts/PaymentSplitChart';
import { GSTSummaryChart } from '@/components/charts/GSTSummaryChart';
import { useSystemState } from '@/context/SystemStateContext';
import { ErrorState } from '@/components/system-states/ErrorState';
import { getAuthClaimsFromStorage, getAuthTenantIdFromStorage, getTokenFromStorage } from '@/lib/auth/token';
import {
    ArrowUpRight,
    BarChart3,
    CalendarDays,
    CheckCircle2,
    ChevronRight,
    CircleAlert,
    CreditCard,
    FileText,
    Landmark,
    Package,
    Plus,
    RefreshCw,
    TrendingUp,
    Users,
    Wallet,
} from 'lucide-react';

type DatePreset = 'today' | 'week' | 'month' | 'all';

type DashboardInvoice = {
    id: string;
    number?: string;
    date?: string;
    grandTotal?: number | string;
    amount?: number | string;
    amountPaid?: number | string;
    balanceDue?: number | string;
    status?: string;
    paymentStatus?: string;
    customer?: string | { name?: string | null } | null;
};

const PRESET_OPTIONS: Array<{ id: DatePreset; label: string }> = [
    { id: 'today', label: 'Today' },
    { id: 'week', label: '7 days' },
    { id: 'month', label: 'This month' },
    { id: 'all', label: 'This FY' },
];

const formatLocalDate = (date: Date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const getDateRangeForPreset = (preset: DatePreset) => {
    const today = new Date();
    const end = formatLocalDate(today);
    const fyStartYear = today.getMonth() >= 3 ? today.getFullYear() : today.getFullYear() - 1;
    const todayStart = `${end}T00:00:00.000+05:30`;

    if (preset === 'all') return { start: `${fyStartYear}-04-01T00:00:00.000+05:30`, end };
    if (preset === 'today') return { start: todayStart, end };

    if (preset === 'week') {
        const startDate = new Date(today);
        startDate.setDate(today.getDate() - 6);
        return { start: `${formatLocalDate(startDate)}T00:00:00.000+05:30`, end };
    }

    return {
        start: `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01T00:00:00.000+05:30`,
        end,
    };
};

const formatCurrency = (value: number) => {
    if (!value) return '₹0';
    const absoluteValue = Math.abs(value);
    if (absoluteValue >= 10000000) {
        return `₹${(value / 10000000).toLocaleString('en-IN', { maximumFractionDigits: 2 })}Cr`;
    }
    if (absoluteValue >= 100000) {
        return `₹${(value / 100000).toLocaleString('en-IN', { maximumFractionDigits: 2 })}L`;
    }
    return `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
};

const formatInvoiceDate = (value?: string) => {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
};

const getInvoiceStatus = (invoice: DashboardInvoice) => {
    const paymentStatus = String(invoice.paymentStatus || '').toUpperCase();
    const status = String(invoice.status || '').toUpperCase();
    const balanceDue = Number(invoice.balanceDue || 0);

    if (status === 'CANCELLED' || status === 'CANCELED') {
        return { label: 'Cancelled', className: 'border-red-200 bg-red-50 text-red-700' };
    }
    if (status === 'DRAFT') {
        return { label: 'Draft', className: 'border-gray-200 bg-gray-50 text-gray-600' };
    }
    if (paymentStatus === 'PAID' || (balanceDue <= 0 && Number(invoice.amountPaid || 0) > 0)) {
        return { label: 'Paid', className: 'border-green-200 bg-green-50 text-green-700' };
    }
    if (paymentStatus.includes('PARTIAL') || Number(invoice.amountPaid || 0) > 0) {
        return { label: 'Partially paid', className: 'border-amber-200 bg-amber-50 text-amber-700' };
    }
    if (paymentStatus === 'OVERDUE') {
        return { label: 'Overdue', className: 'border-red-200 bg-red-50 text-red-700' };
    }
    return { label: 'Pending', className: 'border-amber-200 bg-amber-50 text-amber-700' };
};

function CustomerDashboardContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { shopDetails } = useShop();
    const { state, showServerError, resetState } = useSystemState();
    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

    const initialPreset: DatePreset = (() => {
        const fromUrl = searchParams?.get('range') as DatePreset | null;
        if (fromUrl && PRESET_OPTIONS.some((option) => option.id === fromUrl)) return fromUrl;
        const fromStorage = typeof window !== 'undefined'
            ? (localStorage.getItem('dashboard_date_preset') as DatePreset | null)
            : null;
        return PRESET_OPTIONS.some((option) => option.id === fromStorage)
            ? fromStorage as DatePreset
            : 'all';
    })();

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [datePreset, setDatePreset] = useState<DatePreset>(initialPreset);
    const [dateRange, setDateRange] = useState(() => getDateRangeForPreset(initialPreset));
    const [metrics, setMetrics] = useState<any>(null);
    const [salesTrend, setSalesTrend] = useState<any[]>([]);
    const [outstandingByAge, setOutstandingByAge] = useState<any[]>([]);
    const [productPerf, setProductPerf] = useState<any[]>([]);
    const [paymentSplit, setPaymentSplit] = useState<any[]>([]);
    const [gstSummary, setGstSummary] = useState<any[]>([]);
    const [expenseStats, setExpenseStats] = useState<any>(null);
    const [recentInvoices, setRecentInvoices] = useState<DashboardInvoice[]>([]);
    const [lowStockItems, setLowStockItems] = useState<any[]>([]);
    const [tenantDetails, setTenantDetails] = useState<any>(null);

    useEffect(() => {
        const loadTenantDetails = async () => {
            try {
                const token = getTokenFromStorage();
                const tenantId = getAuthTenantIdFromStorage();
                if (!token || !tenantId) return;

                const response = await fetch(`${API_URL}/tenants/${tenantId}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (response.ok) setTenantDetails(await response.json());
            } catch {
                // Subscription information is non-blocking dashboard context.
            }
        };

        loadTenantDetails();
    }, [API_URL]);

    useEffect(() => {
        let isCurrent = true;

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
                    DashboardService.getRecentInvoices(start, end),
                    DashboardService.getLowStockItems(),
                ]);

                if (!isCurrent) return;
                if (results.some((result) => result.status === 'rejected')) {
                    showServerError('Some business data could not be loaded.');
                    return;
                }

                const [metricData, trendData, ageingData, productData, paymentData, gstData, expensesData, invoiceData, stockData] = results.map(
                    (result) => (result as PromiseFulfilledResult<any>).value,
                );

                setMetrics(metricData || null);
                setSalesTrend(trendData || []);
                setOutstandingByAge(ageingData || []);
                setProductPerf(productData || []);
                setPaymentSplit(paymentData || []);
                setGstSummary(gstData || []);
                setExpenseStats(expensesData || null);
                setRecentInvoices(Array.isArray(invoiceData) ? invoiceData : []);
                setLowStockItems(Array.isArray(stockData) ? stockData : []);
            } catch (error) {
                console.error('Failed to load dashboard data', error);
                if (isCurrent) showServerError();
            } finally {
                if (isCurrent) {
                    setLoading(false);
                    setRefreshing(false);
                }
            }
        };

        loadData();
        return () => {
            isCurrent = false;
        };
    }, [dateRange, showServerError]);

    const totalSales = Number(metrics?.totalSales || 0);
    const totalPaid = Number(metrics?.totalPaid || 0);
    const totalOutstanding = Number(metrics?.totalOutstanding || 0);
    const invoiceCount = Number(metrics?.invoiceCount || 0);
    const averageInvoice = invoiceCount > 0 ? totalSales / invoiceCount : 0;
    const periodExpenses = Number(expenseStats?.thisMonth || 0);
    const collectionRate = totalSales > 0 ? (totalPaid / totalSales) * 100 : 0;
    const periodLabel = PRESET_OPTIONS.find((option) => option.id === datePreset)?.label.toLowerCase() || 'selected period';
    const role = getAuthClaimsFromStorage()?.role;
    const isCAAccount = role === 'TENANT_CA';

    const topProduct = productPerf.find((product) => Number(product?.quantity || 0) > 0);
    const topPayment = [...paymentSplit].sort((a, b) => Number(b?.value || 0) - Number(a?.value || 0))[0];
    const overdueAmount = outstandingByAge.reduce((total, bucket) => {
        const bucketName = String(bucket?.name || '');
        return /^0\s*-\s*30/.test(bucketName) ? total : total + Number(bucket?.value || 0);
    }, 0);
    const hasSalesTrend = salesTrend.some((point) => Number(point?.amount || 0) > 0);
    const hasOutstandingData = outstandingByAge.some((bucket) => Number(bucket?.value || 0) > 0);
    const hasProductData = productPerf.some((product) => Number(product?.quantity || 0) > 0);
    const hasPaymentData = paymentSplit.some((method) => Number(method?.value || 0) > 0);
    const hasGstData = gstSummary.some((item) =>
        Number(item?.cgstSgst || 0) > 0 || Number(item?.igst || 0) > 0 || Number(item?.inputCgstSgst || 0) > 0 || Number(item?.inputIgst || 0) > 0,
    );
    const hasBusinessData = totalSales > 0 || invoiceCount > 0 || totalOutstanding > 0 || recentInvoices.length > 0;

    const missingBusinessProfile = !shopDetails?.name || !shopDetails?.address;
    const missingGstin = shopDetails?.taxMode !== 'NON_GST' && !shopDetails?.gstin;
    const hasBankGap = !shopDetails?.paymentProfile?.isBankDetailsComplete;
    const hasUpiGap = Boolean(shopDetails?.paymentProfile?.upiQrEnabled && !shopDetails?.paymentProfile?.isUpiComplete);
    const setupSteps = [
        { label: 'Business details', complete: !missingBusinessProfile },
        { label: shopDetails?.taxMode === 'NON_GST' ? 'Billing preference' : 'GST details', complete: !missingGstin },
        { label: 'Payment details', complete: !hasBankGap && !hasUpiGap },
    ];
    const needsSetup = shopDetails?.onboardingStatus !== 'COMPLETED' && setupSteps.some((step) => !step.complete);

    const subscription = tenantDetails?.subscription;
    const expiryDate = subscription?.endDate
        ? new Date(subscription.endDate)
        : tenantDetails?.trialEndDate
            ? new Date(tenantDetails.trialEndDate)
            : null;
    const daysLeft = expiryDate
        ? Math.ceil((expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
        : null;

    const attentionItems = [
        overdueAmount > 0 ? {
            title: `${formatCurrency(overdueAmount)} is overdue`,
            detail: 'Receivables have been pending for more than 30 days.',
            action: 'View receivables',
            href: '/portal/reports?tab=outstanding',
            tone: 'amber',
        } : null,
        missingBusinessProfile || missingGstin ? {
            title: 'Business profile needs attention',
            detail: missingGstin ? 'Add your GSTIN to keep invoices compliant.' : 'Complete the registered business address.',
            action: 'Complete profile',
            href: '/portal/settings?tab=business',
            tone: 'blue',
        } : null,
        hasBankGap || hasUpiGap ? {
            title: 'Payment profile is incomplete',
            detail: hasUpiGap ? 'Add a UPI ID for invoice QR payments.' : 'Add bank details for the invoice footer.',
            action: 'Update payments',
            href: '/portal/settings?tab=payments',
            tone: 'amber',
        } : null,
        lowStockItems.length > 0 ? {
            title: `${lowStockItems.length} ${lowStockItems.length === 1 ? 'item is' : 'items are'} low in stock`,
            detail: 'Review stock levels before the next sale.',
            action: 'View inventory',
            href: '/portal/inventory',
            tone: 'amber',
        } : null,
        daysLeft !== null && daysLeft <= 30 ? {
            title: daysLeft < 0 ? 'Subscription has expired' : `Subscription expires in ${daysLeft} days`,
            detail: 'Review your plan to avoid interruption.',
            action: 'Manage plan',
            href: '/portal/subscription',
            tone: 'red',
        } : null,
    ].filter(Boolean) as Array<{ title: string; detail: string; action: string; href: string; tone: 'amber' | 'blue' | 'red' }>;

    const applyDatePreset = (preset: DatePreset) => {
        setDatePreset(preset);
        setDateRange(getDateRangeForPreset(preset));
        if (typeof window !== 'undefined') localStorage.setItem('dashboard_date_preset', preset);

        const params = new URLSearchParams(searchParams.toString());
        params.set('range', preset);
        router.replace(`/portal/dashboard?${params.toString()}`, { scroll: false });
    };

    const refreshDashboard = () => {
        setRefreshing(true);
        setDateRange({ ...dateRange });
    };

    if (state === 'ERROR') {
        return (
            <div className="flex min-h-[400px] items-center justify-center">
                <ErrorState onRetry={() => { resetState(); refreshDashboard(); }} />
            </div>
        );
    }

    if (loading) {
        return (
            <div className="flex min-h-[420px] items-center justify-center">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-blue-600" />
            </div>
        );
    }

    return (
        <div className="mx-auto w-full max-w-[1100px] pb-8">
            <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h1 className="text-[20px] font-semibold leading-6 text-gray-900">Dashboard</h1>
                    <p className="mt-1 text-[13px] text-gray-500">
                        {getGreeting()}{shopDetails?.name ? `, ${shopDetails.name}` : ''}. Here&apos;s your business at a glance.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="flex h-9 max-w-full items-center rounded-md border border-gray-200 bg-white p-0.5" aria-label="Dashboard date range">
                        {PRESET_OPTIONS.map((option) => (
                            <button
                                key={option.id}
                                type="button"
                                aria-pressed={datePreset === option.id}
                                onClick={() => applyDatePreset(option.id)}
                                className={`h-7 whitespace-nowrap rounded px-2.5 text-[12px] font-medium transition-colors ${
                                    datePreset === option.id
                                        ? 'bg-blue-50 text-blue-700'
                                        : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                                }`}
                            >
                                {option.label}
                            </button>
                        ))}
                    </div>
                    <button
                        type="button"
                        onClick={refreshDashboard}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-gray-200 bg-white text-gray-500 transition-colors hover:bg-gray-50 hover:text-gray-700"
                        aria-label="Refresh dashboard"
                        title="Refresh dashboard"
                    >
                        <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
                    </button>
                    <Button
                        variant="outline"
                        size="sm"
                        className="h-9 rounded-md px-3 text-[13px]"
                        leftIcon={<BarChart3 size={15} />}
                        onClick={() => router.push('/portal/reports')}
                    >
                        Reports
                    </Button>
                    {!isCAAccount && (
                        <Button
                            variant="fresh"
                            size="sm"
                            className="h-9 rounded-md !bg-blue-600 px-3 text-[13px] text-white hover:!bg-blue-700"
                            leftIcon={<Plus size={15} />}
                            onClick={() => router.push('/portal/billing')}
                        >
                            Create invoice
                        </Button>
                    )}
                </div>
            </header>

            {needsSetup && (
                <section className="mb-5 rounded-lg border border-blue-200 bg-blue-50/60 px-4 py-3.5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <h2 className="text-sm font-bold text-[var(--text-primary)]">Complete your business setup</h2>
                            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
                                {setupSteps.map((step) => (
                                    <span key={step.label} className={`inline-flex items-center gap-1.5 text-[12px] ${step.complete ? 'text-green-700' : 'text-gray-600'}`}>
                                        <CheckCircle2 size={14} className={step.complete ? 'text-green-600' : 'text-gray-400'} />
                                        {step.label}
                                    </span>
                                ))}
                            </div>
                        </div>
                        <Button
                            variant="outline"
                            size="sm"
                            className="h-9 shrink-0 rounded-md px-3 text-[13px]"
                            onClick={() => router.push('/portal/settings?tab=business')}
                        >
                            Complete setup
                        </Button>
                    </div>
                </section>
            )}

            {!hasBusinessData ? (
                <section className="rounded-lg border border-gray-200 bg-white px-6 py-10 text-center">
                    <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-md bg-blue-50 text-blue-600">
                        <FileText size={20} />
                    </div>
                    <h2 className="mt-4 text-[16px] font-semibold text-gray-900">{datePreset === 'all' ? 'No invoices yet' : `No invoices for ${periodLabel}`}</h2>
                    <p className="mx-auto mt-1 max-w-md text-[13px] leading-5 text-gray-500">
                        Create your first invoice to start tracking sales, collections, and receivables.
                    </p>
                    {!isCAAccount && (
                        <Button
                            variant="fresh"
                            size="sm"
                            className="mt-5 h-9 rounded-md !bg-blue-600 px-3 text-[13px] text-white hover:!bg-blue-700"
                            leftIcon={<Plus size={15} />}
                            onClick={() => router.push('/portal/billing')}
                        >
                            Create invoice
                        </Button>
                    )}
                </section>
            ) : (
                <>
                    <section aria-label="Key business metrics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        <div className="flex min-h-[118px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-4">
                            <div className="flex items-center justify-between gap-3"><span className="text-[13px] font-medium text-gray-600">Sales</span><TrendingUp size={16} className="text-blue-600" /></div>
                            <p className="text-[22px] font-semibold leading-6 tabular-nums text-gray-900">{formatCurrency(totalSales)}</p>
                            <p className="text-[12px] text-gray-500">Issued invoices in {periodLabel}</p>
                        </div>
                        <div className="flex min-h-[118px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-4">
                            <div className="flex items-center justify-between gap-3"><span className="text-[13px] font-medium text-gray-600">Collections</span><Wallet size={16} className="text-green-600" /></div>
                            <p className="text-[22px] font-semibold leading-6 tabular-nums text-gray-900">{formatCurrency(totalPaid)}</p>
                            <p className="text-[12px] text-gray-500">{totalSales > 0 ? `${collectionRate.toFixed(1)}% of sales collected` : `Recorded in ${periodLabel}`}</p>
                        </div>
                        <div className="flex min-h-[118px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-4">
                            <div className="flex items-center justify-between gap-3"><span className="text-[13px] font-medium text-gray-600">Outstanding</span><Landmark size={16} className={totalOutstanding > 0 ? 'text-amber-600' : 'text-gray-400'} /></div>
                            <p className="text-[22px] font-semibold leading-6 tabular-nums text-gray-900">{formatCurrency(totalOutstanding)}</p>
                            <p className="text-[12px] text-gray-500">{overdueAmount > 0 ? `${formatCurrency(overdueAmount)} overdue` : 'Current receivable balance'}</p>
                        </div>
                        <div className="flex min-h-[118px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-4">
                            <div className="flex items-center justify-between gap-3"><span className="text-[13px] font-medium text-gray-600">Invoices</span><FileText size={16} className="text-gray-500" /></div>
                            <p className="text-[22px] font-semibold leading-6 tabular-nums text-gray-900">{invoiceCount.toLocaleString('en-IN')}</p>
                            <p className="text-[12px] text-gray-500">{invoiceCount > 0 ? `Average ${formatCurrency(averageInvoice)}` : `Created in ${periodLabel}`}</p>
                        </div>
                    </section>

                    <section className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(280px,0.85fr)]">
                        <div className="min-w-0 rounded-lg border border-gray-200 bg-white">
                            <div className="flex items-start justify-between border-b border-gray-100 px-5 py-4"><div><h2 className="text-sm font-bold text-[var(--text-primary)]">Sales overview</h2><p className="mt-1 text-[12px] text-gray-500">Invoice value over {periodLabel}</p></div><CalendarDays size={16} className="text-gray-400" /></div>
                            {hasSalesTrend ? (
                                <div className="h-[286px] p-4"><SalesTrendChart data={salesTrend} title="" embedded /></div>
                            ) : (
                                <div className="flex h-[286px] flex-col items-center justify-center px-6 text-center"><BarChart3 size={20} className="text-gray-300" /><p className="mt-3 text-[13px] font-medium text-gray-700">No sales recorded for this period</p><p className="mt-1 text-[12px] text-gray-500">Choose a different period or create an invoice to see the trend.</p></div>
                            )}
                        </div>

                        <aside className="rounded-lg border border-gray-200 bg-white p-4">
                            <div className="mb-3"><h2 className="text-sm font-bold text-[var(--text-primary)]">Quick actions</h2><p className="mt-1 text-[12px] text-gray-500">Common billing tasks</p></div>
                            <div className="space-y-1.5">
                                {!isCAAccount && <button type="button" onClick={() => router.push('/portal/billing')} className="flex w-full items-center gap-3 rounded-md bg-blue-600 px-3 py-2.5 text-left text-white transition-colors hover:bg-blue-700"><Plus size={16} /><span className="flex-1 text-[13px] font-medium">Create invoice</span><ChevronRight size={15} /></button>}
                                {!isCAAccount && <button type="button" onClick={() => router.push('/portal/billing?doc=quotation')} className="flex w-full items-center gap-3 rounded-md border border-gray-200 px-3 py-2.5 text-left text-gray-700 transition-colors hover:bg-gray-50"><FileText size={16} className="text-gray-500" /><span className="flex-1 text-[13px] font-medium">Create quotation</span><ChevronRight size={15} className="text-gray-400" /></button>}
                                <button type="button" onClick={() => router.push('/portal/contacts?tab=customers')} className="flex w-full items-center gap-3 rounded-md border border-gray-200 px-3 py-2.5 text-left text-gray-700 transition-colors hover:bg-gray-50"><Users size={16} className="text-gray-500" /><span className="flex-1 text-[13px] font-medium">Customers</span><ChevronRight size={15} className="text-gray-400" /></button>
                                <button type="button" onClick={() => router.push('/portal/billing/list')} className="flex w-full items-center gap-3 rounded-md border border-gray-200 px-3 py-2.5 text-left text-gray-700 transition-colors hover:bg-gray-50"><FileText size={16} className="text-gray-500" /><span className="flex-1 text-[13px] font-medium">Sales register</span><ChevronRight size={15} className="text-gray-400" /></button>
                            </div>
                        </aside>
                    </section>

                    <section className="mt-5 grid gap-5 lg:grid-cols-2">
                        <div className="rounded-lg border border-gray-200 bg-white">
                            <div className="flex items-start justify-between border-b border-gray-100 px-5 py-4"><div><h2 className="text-sm font-bold text-[var(--text-primary)]">Receivables</h2><p className="mt-1 text-[12px] text-gray-500">Outstanding amount by invoice age</p></div><button type="button" onClick={() => router.push('/portal/reports?tab=outstanding')} className="inline-flex items-center gap-1 text-[12px] font-medium text-blue-600 hover:text-blue-700">View report <ArrowUpRight size={14} /></button></div>
                            {hasOutstandingData ? (
                                <div className="h-[250px] p-4"><OutstandingAgeingChart data={outstandingByAge} title="" embedded /></div>
                            ) : (
                                <div className="flex h-[250px] flex-col items-center justify-center px-6 text-center"><CheckCircle2 size={20} className="text-green-600" /><p className="mt-3 text-[13px] font-medium text-gray-700">No outstanding receivables</p><p className="mt-1 text-[12px] text-gray-500">All issued invoices are currently settled.</p></div>
                            )}
                        </div>

                        <div className="rounded-lg border border-gray-200 bg-white">
                            <div className="border-b border-gray-100 px-5 py-4"><h2 className="text-sm font-bold text-[var(--text-primary)]">Business insights</h2><p className="mt-1 text-[12px] text-gray-500">A compact view of the available data</p></div>
                            <div className="divide-y divide-gray-100">
                                {topProduct && <div className="flex items-center gap-3 px-5 py-3.5"><div className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-50 text-blue-600"><Package size={16} /></div><div className="min-w-0 flex-1"><p className="text-[13px] font-medium text-gray-900">{topProduct.name}</p><p className="mt-0.5 text-[12px] text-gray-500">Top product by quantity in {periodLabel}</p></div><span className="text-[13px] font-semibold tabular-nums text-gray-900">{Number(topProduct.quantity || 0).toLocaleString('en-IN')}</span></div>}
                                {topPayment && Number(topPayment.value || 0) > 0 && <div className="flex items-center gap-3 px-5 py-3.5"><div className="flex h-8 w-8 items-center justify-center rounded-md bg-green-50 text-green-600"><CreditCard size={16} /></div><div className="min-w-0 flex-1"><p className="text-[13px] font-medium text-gray-900">{topPayment.name || 'Payment method'}</p><p className="mt-0.5 text-[12px] text-gray-500">Most-used payment method in {periodLabel}</p></div><span className="text-[13px] font-semibold tabular-nums text-gray-900">{formatCurrency(Number(topPayment.value || 0))}</span></div>}
                                {periodExpenses > 0 && <div className="flex items-center gap-3 px-5 py-3.5"><div className="flex h-8 w-8 items-center justify-center rounded-md bg-gray-100 text-gray-600"><Wallet size={16} /></div><div className="min-w-0 flex-1"><p className="text-[13px] font-medium text-gray-900">Operating expenses</p><p className="mt-0.5 text-[12px] text-gray-500">Recorded expenses in {periodLabel}</p></div><span className="text-[13px] font-semibold tabular-nums text-gray-900">{formatCurrency(periodExpenses)}</span></div>}
                                {!topProduct && !topPayment && periodExpenses <= 0 && <div className="flex h-[190px] flex-col items-center justify-center px-6 text-center"><BarChart3 size={20} className="text-gray-300" /><p className="mt-3 text-[13px] font-medium text-gray-700">More insights will appear here</p><p className="mt-1 text-[12px] text-gray-500">They become available as you record sales and expenses.</p></div>}
                            </div>
                        </div>
                    </section>

                    <section className="mt-5 rounded-lg border border-gray-200 bg-white">
                        <div className="flex items-center justify-between gap-4 border-b border-gray-100 px-5 py-4"><div><h2 className="text-sm font-bold text-[var(--text-primary)]">Recent invoices</h2><p className="mt-1 text-[12px] text-gray-500">Most recently issued invoices in {periodLabel}</p></div><button type="button" onClick={() => router.push('/portal/billing/list')} className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-blue-600 hover:text-blue-700">View all <ArrowUpRight size={14} /></button></div>
                        {recentInvoices.length > 0 ? (
                            <div className="overflow-x-auto">
                                <table className="min-w-[700px] w-full text-left text-[12px]">
                                    <thead className="bg-gray-50 text-[11px] font-medium text-gray-500"><tr><th className="px-5 py-2.5">Invoice</th><th className="px-3 py-2.5">Customer</th><th className="px-3 py-2.5">Date</th><th className="px-3 py-2.5 text-right">Amount</th><th className="px-3 py-2.5">Status</th><th className="w-10 px-3 py-2.5"><span className="sr-only">View invoice</span></th></tr></thead>
                                    <tbody className="divide-y divide-gray-100 text-gray-700">
                                        {recentInvoices.map((invoice) => {
                                            const invoiceStatus = getInvoiceStatus(invoice);
                                            const customerName = typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.name || 'Walk-in customer';
                                            return (
                                                <tr key={invoice.id} className="h-11 hover:bg-gray-50">
                                                    <td className="px-5 font-medium text-gray-900">{invoice.number || '—'}</td>
                                                    <td className="max-w-[220px] truncate px-3" title={customerName}>{customerName}</td>
                                                    <td className="px-3 text-gray-500">{formatInvoiceDate(invoice.date)}</td>
                                                    <td className="px-3 text-right font-medium tabular-nums text-gray-900">{formatCurrency(Number(invoice.grandTotal ?? invoice.amount ?? 0))}</td>
                                                    <td className="px-3"><span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${invoiceStatus.className}`}>{invoiceStatus.label}</span></td>
                                                    <td className="px-3"><button type="button" onClick={() => router.push(`/portal/billing/list?view=${invoice.id}`)} className="rounded p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-blue-600" aria-label={`View invoice ${invoice.number || ''}`}><ArrowUpRight size={15} /></button></td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <div className="px-5 py-8 text-center"><p className="text-[13px] font-medium text-gray-700">No recent invoices in this period</p><p className="mt-1 text-[12px] text-gray-500">Choose another period to review earlier invoices.</p></div>
                        )}
                    </section>

                    {attentionItems.length > 0 && (
                        <section className="mt-5 rounded-lg border border-gray-200 bg-white">
                            <div className="flex items-center gap-2 border-b border-gray-100 px-5 py-4"><CircleAlert size={16} className="text-amber-600" /><div><h2 className="text-sm font-bold text-[var(--text-primary)]">Needs attention</h2><p className="mt-1 text-[12px] text-gray-500">Items that may need a follow-up</p></div></div>
                            <div className="divide-y divide-gray-100">
                                {attentionItems.map((item) => (
                                    <div key={item.title} className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"><div className="flex min-w-0 items-start gap-3"><span className={`mt-0.5 h-2 w-2 shrink-0 rounded-full ${item.tone === 'red' ? 'bg-red-500' : item.tone === 'blue' ? 'bg-blue-500' : 'bg-amber-500'}`} /><div><p className="text-[13px] font-medium text-gray-900">{item.title}</p><p className="mt-0.5 text-[12px] text-gray-500">{item.detail}</p></div></div><button type="button" onClick={() => router.push(item.href)} className="inline-flex shrink-0 items-center gap-1 self-start text-[12px] font-medium text-blue-600 hover:text-blue-700 sm:self-auto">{item.action} <ChevronRight size={14} /></button></div>
                                ))}
                            </div>
                        </section>
                    )}

                    {(hasProductData || hasPaymentData || hasGstData) && (
                        <section className="mt-5">
                            <div className="mb-3"><h2 className="text-sm font-bold text-[var(--text-primary)]">Additional business detail</h2><p className="mt-1 text-[12px] text-gray-500">Supporting performance and tax views for {periodLabel}</p></div>
                            <div className="grid gap-5 xl:grid-cols-3">
                                {hasProductData && <ProductPerformanceChart data={productPerf} title="Top products" />}
                                {hasPaymentData && <PaymentSplitChart data={paymentSplit} title="Payment methods" />}
                                {hasGstData && <GSTSummaryChart data={gstSummary} title="GST summary" />}
                            </div>
                        </section>
                    )}
                </>
            )}

            {!hasBusinessData && attentionItems.length > 0 && (
                <section className="mt-5 rounded-lg border border-gray-200 bg-white">
                    <div className="flex items-center gap-2 border-b border-gray-100 px-5 py-4"><CircleAlert size={16} className="text-amber-600" /><div><h2 className="text-sm font-bold text-[var(--text-primary)]">Needs attention</h2><p className="mt-1 text-[12px] text-gray-500">Items that may need a follow-up</p></div></div>
                    <div className="divide-y divide-gray-100">
                        {attentionItems.map((item) => (
                            <div key={item.title} className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"><div className="flex min-w-0 items-start gap-3"><span className={`mt-0.5 h-2 w-2 shrink-0 rounded-full ${item.tone === 'red' ? 'bg-red-500' : item.tone === 'blue' ? 'bg-blue-500' : 'bg-amber-500'}`} /><div><p className="text-[13px] font-medium text-gray-900">{item.title}</p><p className="mt-0.5 text-[12px] text-gray-500">{item.detail}</p></div></div><button type="button" onClick={() => router.push(item.href)} className="inline-flex shrink-0 items-center gap-1 self-start text-[12px] font-medium text-blue-600 hover:text-blue-700 sm:self-auto">{item.action} <ChevronRight size={14} /></button></div>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
}

export default function CustomerDashboard() {
    return (
        <Suspense fallback={<div className="flex min-h-[420px] items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-blue-600" /></div>}>
            <CustomerDashboardContent />
        </Suspense>
    );
}
