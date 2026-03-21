'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { GlassTable } from '@/components/ui/GlassTable';
import React, { useCallback, useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { PortalModal } from '@/components/ui/PortalModal';
import { useSystemState } from '@/context/SystemStateContext';
import { useTenantCapabilities } from '@/context/TenantCapabilitiesContext';
import { ErrorState } from '@/components/system-states/ErrorState';
import { EmptyState } from '@/components/system-states/EmptyState';
import { ModuleLockedState } from '@/components/system-states/ModuleLockedState';
import { Eye, X, Download, FileText, TrendingUp, TrendingDown } from 'lucide-react';
import { printElementById } from '@/utils/print';
import { OriginalInvoiceDocument } from '@/components/invoices/OriginalInvoiceDocument';
import { appNotify } from '@/lib/appDialog';
import { useTaxMode } from '@/hooks/useTaxMode';

const ACCOUNT_TABS = new Set([
    'chart-of-accounts',
    'journal-entries',
    'general-ledger',
    'trial-balance',
    'balance-sheet',
    'cash-flow',
    'bank-reconciliation',
]);

const ADVANCED_REPORT_TABS = new Set([
    'profit-loss',
    'quotations',
    'chart-of-accounts',
    'journal-entries',
    'general-ledger',
    'trial-balance',
    'balance-sheet',
    'cash-flow',
    'bank-reconciliation'
]);

const REPORTS_INVOICE_PRINT_ROOT_ID = 'reports-invoice-print-root';

const isNetworkFetchError = (error: unknown) => {
    if (error instanceof TypeError) return true;
    const message = (error as { message?: string } | undefined)?.message?.toLowerCase() || '';
    return (
        message.includes('failed to fetch') ||
        message.includes('networkerror') ||
        message.includes('load failed')
    );
};

function ReportsPageContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { isNonGstMode } = useTaxMode();
    const { hasCapability, loadingCapabilities } = useTenantCapabilities();
    const { state, showServerError, resetState } = useSystemState();
    const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'dashboard');
    const canUseReports = hasCapability('reports_basic');
    const canUseAdvancedReports = hasCapability('reports_advanced');

    useEffect(() => {
        const tab = searchParams.get('tab');
        if (!tab) return;
        if (ACCOUNT_TABS.has(tab)) {
            router.replace(`/portal/accounts?tab=${tab}`);
            return;
        }
        if (tab === 'gst' && isNonGstMode) {
            setActiveTab('dashboard');
            router.replace('/portal/reports?tab=dashboard');
            return;
        }
        if (ADVANCED_REPORT_TABS.has(tab) && !canUseAdvancedReports) {
            setActiveTab('dashboard');
            return;
        }
        setActiveTab(tab);
    }, [canUseAdvancedReports, isNonGstMode, searchParams, router]);

    const [dateRange, setDateRange] = useState({ start: '', end: '' });
    const [loading, setLoading] = useState(false);
    const [converting, setConverting] = useState(false);
    const [showConvertModal, setShowConvertModal] = useState(false);
    const [quotationToConvert, setQuotationToConvert] = useState<any>(null);
    const [paymentData, setPaymentData] = useState({
        paymentMode: 'Cash',
        amountPaid: '',
        creditsUsed: 0,
        paymentRef: ''
    });
    const [customerCreditBalance, setCustomerCreditBalance] = useState(0);
    const [fetchingCredit, setFetchingCredit] = useState(false);

    // Data States
    const [dashboardData, setDashboardData] = useState<any>(null);
    const [outstandingData, setOutstandingData] = useState<any[]>([]);
    const [salesData, setSalesData] = useState<any[]>([]);
    const [gstData, setGstData] = useState<any>(null);
    const [plData, setPlData] = useState<any>(null);
    const [quotationsData, setQuotationsData] = useState<any[]>([]);
    const [accountsData, setAccountsData] = useState<any[]>([]);
    const [journalData, setJournalData] = useState<any[]>([]);
    const [trialBalanceData, setTrialBalanceData] = useState<any>(null);
    const [balanceSheetData, setBalanceSheetData] = useState<any>(null);
    const [cashFlowData, setCashFlowData] = useState<any>(null);
    const [generalLedgerData, setGeneralLedgerData] = useState<any>(null);
    const [bankReconciliationData, setBankReconciliationData] = useState<any>(null);
    const [selectedLedgerAccountId, setSelectedLedgerAccountId] = useState('');
    const [selectedBankAccountId, setSelectedBankAccountId] = useState('');
    const [selectedInvoice, setSelectedInvoice] = useState<any>(null);
    const [showInvoiceModal, setShowInvoiceModal] = useState(false);
    const [filterTaxMode, setFilterTaxMode] = useState<'ALL' | 'GST' | 'NON_GST'>('ALL');

    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
    const getToken = useCallback(() => localStorage.getItem('token'), []);

    // Helper to fetch data
    const apiCall = useCallback(async (endpoint: string, params: any = {}) => {
        const token = getToken();
        if (!token) return null;
        try {
            const query = new URLSearchParams(params).toString();
            const url = query ? `${API_URL}/reports/${endpoint}?${query}` : `${API_URL}/reports/${endpoint}`;
            const res = await fetch(url, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) return await res.json();
            if (res.status === 500) showServerError('Failed to generate report.');
            if (res.status === 503) showServerError('Unable to reach backend server (port 4000).');
            return null;
        } catch (e) {
            if (isNetworkFetchError(e)) {
                showServerError('Unable to reach backend server (port 4000).');
            } else {
                showServerError();
            }
            return null;
        }
    }, [API_URL, getToken, showServerError]);

    const accountingApiCall = useCallback(async (endpoint: string, params: any = {}) => {
        const token = getToken();
        if (!token) return null;
        try {
            const query = new URLSearchParams(params).toString();
            const url = query ? `${API_URL}/accounting/${endpoint}?${query}` : `${API_URL}/accounting/${endpoint}`;
            const res = await fetch(url, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) return await res.json();
            if (res.status === 500) showServerError('Failed to fetch accounting report.');
            if (res.status === 503) showServerError('Unable to reach backend server (port 4000).');
            return null;
        } catch (e) {
            if (isNetworkFetchError(e)) {
                showServerError('Unable to reach backend server (port 4000).');
            } else {
                showServerError();
            }
            return null;
        }
    }, [API_URL, getToken, showServerError]);

    // Load Data based on Tab
    useEffect(() => {
        const load = async () => {
            setLoading(true);
            const params = { startDate: dateRange.start, endDate: dateRange.end };

            if (activeTab === 'dashboard') {
                const data = await apiCall('dashboard', params);
                setDashboardData(data);
            } else if (activeTab === 'outstanding') {
                const data = await apiCall('outstanding');
                setOutstandingData(data || []);
            } else if (activeTab === 'sales') {
                const salesParams: Record<string, string> = { ...params };
                if (filterTaxMode !== 'ALL') {
                    salesParams.taxMode = filterTaxMode;
                }
                const data = await apiCall('sales', salesParams);
                setSalesData((data || []).sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime()));
            } else if (activeTab === 'gst') {
                if (isNonGstMode) {
                    setActiveTab('dashboard');
                    router.replace('/portal/reports?tab=dashboard');
                } else {
                    const data = await apiCall('gst', params);
                    setGstData(data);
                }
            } else if (activeTab === 'profit-loss') {
                const data = await apiCall('profit-loss', params);
                setPlData(data);
            } else if (activeTab === 'quotations') {
                const data = await apiCall('quotations', params);
                setQuotationsData(data || []);
            } else if (activeTab === 'chart-of-accounts') {
                const data = await accountingApiCall('chart-of-accounts');
                setAccountsData(data || []);
                const firstAccountId = data?.[0]?.id || '';
                if (!selectedLedgerAccountId && firstAccountId) setSelectedLedgerAccountId(firstAccountId);
                const firstBankAccountId =
                    (data || []).find((row: any) => row.isBankAccount || row.isCashAccount)?.id || '';
                if (!selectedBankAccountId && firstBankAccountId) setSelectedBankAccountId(firstBankAccountId);
            } else if (activeTab === 'journal-entries') {
                const data = await accountingApiCall('journal-entries', params);
                setJournalData(data || []);
            } else if (activeTab === 'trial-balance') {
                const data = await accountingApiCall('trial-balance', { endDate: dateRange.end });
                setTrialBalanceData(data);
            } else if (activeTab === 'balance-sheet') {
                const data = await accountingApiCall('balance-sheet', { endDate: dateRange.end });
                setBalanceSheetData(data);
            } else if (activeTab === 'cash-flow') {
                const data = await accountingApiCall('cash-flow', params);
                setCashFlowData(data);
            } else if (activeTab === 'general-ledger') {
                const accounts = await accountingApiCall('chart-of-accounts');
                const accountList = accounts || [];
                setAccountsData(accountList);
                const accountId = selectedLedgerAccountId || accountList?.[0]?.id;
                if (accountId) {
                    if (accountId !== selectedLedgerAccountId) setSelectedLedgerAccountId(accountId);
                    const data = await accountingApiCall('general-ledger', {
                        accountId,
                        ...params,
                    });
                    setGeneralLedgerData(data);
                } else {
                    setGeneralLedgerData(null);
                }
            } else if (activeTab === 'bank-reconciliation') {
                const accounts = await accountingApiCall('chart-of-accounts');
                const accountList = accounts || [];
                setAccountsData(accountList);
                const accountId =
                    selectedBankAccountId ||
                    accountList.find((row: any) => row.isBankAccount || row.isCashAccount)?.id;
                if (accountId) {
                    if (accountId !== selectedBankAccountId) setSelectedBankAccountId(accountId);
                    const data = await accountingApiCall('bank-reconciliation', {
                        accountId,
                        ...params,
                    });
                    setBankReconciliationData(data);
                } else {
                    setBankReconciliationData(null);
                }
            }
            setLoading(false);
        };
        load();
    }, [activeTab, dateRange, selectedLedgerAccountId, selectedBankAccountId, API_URL, getToken, apiCall, accountingApiCall, showServerError, isNonGstMode, router]);

    useEffect(() => {
        if (!showConvertModal || !quotationToConvert?.customerId) {
            setCustomerCreditBalance(0);
            return;
        }

        const fetchBalance = async () => {
            setFetchingCredit(true);
            try {
                const token = getToken();
                const res = await fetch(`${API_URL}/customers/${quotationToConvert.customerId}/balance`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (res.ok) {
                    const data = await res.json();
                    setCustomerCreditBalance(Number(data?.totalCreditBalance || 0));
                }
            } catch (e) {
                console.error('Error fetching customer credit balance:', e);
            } finally {
                setFetchingCredit(false);
            }
        };

        fetchBalance();
    }, [showConvertModal, quotationToConvert?.customerId, API_URL, getToken]);

    const handleViewInvoice = async (invoiceId: string) => {
        setLoading(true);
        const data = await apiCall(`invoice-view/${invoiceId}`);
        setLoading(false);
        if (data) {
            setSelectedInvoice(data);
            setShowInvoiceModal(true);
        }
    };

    const handlePrintSelectedInvoice = () => {
        if (!selectedInvoice) {
            alert('Open an invoice before printing.');
            return;
        }
        const printed = printElementById(REPORTS_INVOICE_PRINT_ROOT_ID, {
            title: `Invoice ${selectedInvoice?.number || ''}`,
        });
        if (!printed) {
            alert('Unable to generate print preview. Please retry.');
        }
    };

    // Format Currency
    const toNumber = (val: unknown) => {
        const parsed = Number(val);
        return Number.isFinite(parsed) ? parsed : 0;
    };
    const fmt = (val: unknown) => `₹ ${toNumber(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const getSalesInvoiceAmount = (row: any) => {
        const directAmount = toNumber(row?.amount);
        if (directAmount > 0) return directAmount;

        const grandTotal = toNumber(row?.grandTotal);
        if (grandTotal > 0) return grandTotal;

        const paidPlusDue = toNumber(row?.amountPaid) + toNumber(row?.balanceDue);
        if (paidPlusDue > 0) return paidPlusDue;

        return 0;
    };
    const fmtProfit = (val: number) => {
        const normalized = toNumber(val);
        const prefix = normalized >= 0 ? '+ ' : '- ';
        return `${prefix}${fmt(Math.abs(normalized))}`;
    };
    const getProfitColor = (val: number) => (toNumber(val) >= 0 ? '#10B981' : '#EF4444');
    const getNetPayable = (row: any) => {
        if (typeof row?.netDue === 'number' && Number.isFinite(row.netDue)) {
            return row.netDue;
        }
        const totalDue = Number(row?.totalDue || 0);
        const unappliedCredits = Number(row?.unappliedCredits || 0);
        const advanceCredits = Number(row?.advanceCredits || 0);
        const creditsToApply = unappliedCredits > 0 ? unappliedCredits : advanceCredits;
        return Math.max(0, totalDue - creditsToApply);
    };
    const getCustomerCredits = (row: any) => Number(row?.unappliedCredits ?? row?.advanceCredits ?? 0);
    const getCreditsApplied = (row: any) => Math.min(Number(row?.totalDue ?? 0), getCustomerCredits(row));
    const getCreditBalance = (row: any) => Math.max(0, getCustomerCredits(row) - Number(row?.totalDue ?? 0));

    const normalizeReminderPhone = (value: unknown) => {
        const digits = String(value ?? '').replace(/\D/g, '');
        if (!digits) return '';
        return digits.length > 10 ? digits.slice(-10) : digits;
    };

    const handleOutstandingReminder = (row: any) => {
        const netPayable = getNetPayable(row);
        if (netPayable <= 0) {
            appNotify('This customer has no pending amount.', 'info');
            return;
        }

        const phone = normalizeReminderPhone(row?.phone);
        if (!phone) {
            appNotify(`No valid phone number found for ${row?.name || 'this customer'}.`, 'error');
            return;
        }

        const pendingCount = Array.isArray(row?.invoices) ? row.invoices.length : 0;
        const invoiceHint = pendingCount > 0
            ? `${pendingCount} pending invoice${pendingCount > 1 ? 's' : ''}`
            : 'pending invoices';
        const reminderMessage = `Dear ${row?.name || 'Customer'}, this is a payment reminder. Your outstanding balance is ${fmt(netPayable)} against ${invoiceHint}. Please clear the payment at the earliest.`;
        const url = `https://wa.me/91${phone}?text=${encodeURIComponent(reminderMessage)}`;

        const opened = window.open(url, '_blank', 'noopener,noreferrer');
        if (!opened) {
            appNotify('Unable to open WhatsApp. Please allow pop-ups and retry.', 'error');
            return;
        }
        appNotify(`Opening reminder for ${row?.name || 'customer'}.`, 'info');
    };

    if (state === 'ERROR') {
        return (
            <div className="flex items-center justify-center h-full">
                <ErrorState onRetry={() => { resetState(); setActiveTab(activeTab); }} />
            </div>
        );
    }

    if (!loadingCapabilities && !canUseReports) {
        return (
            <ModuleLockedState
                moduleName="Reports"
                reason="Your plan does not include reports access. Upgrade to unlock reporting."
            />
        );
    }

    return (
        <div className="p-2 h-full flex flex-col space-y-4">
            <div className="rounded-2xl border p-5 md:p-6 admin-card-hover" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--card-bg)' }}>
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                    <div>
                        <h1 className="text-responsive-2xl font-bold admin-section-title" style={{ color: 'var(--primary)' }}>Reports</h1>
                        <p className="text-responsive-sm admin-section-subtitle">Financial insights associated with transactions.</p>
                    </div>

                    <div className="flex gap-2 w-full sm:w-auto flex-wrap items-center">
                        <select
                            defaultValue="CUSTOM"
                            className="bg-[var(--input-bg)] border border-[var(--input-border)] text-sm p-2 rounded outline-none focus:ring-1 focus:ring-[var(--primary)] text-[var(--text-primary)]"
                            onChange={(e) => {
                                const val = e.target.value;
                                let start = '';
                                let end = '';
                                const today = new Date();
                                const format = (d: Date) => {
                                    const offset = d.getTimezoneOffset() * 60000;
                                    return new Date(d.getTime() - offset).toISOString().split('T')[0];
                                };

                                if (val === 'TODAY') {
                                    start = format(today);
                                    end = format(today);
                                } else if (val === 'ONE_WEEK') {
                                    const last7 = new Date(today);
                                    last7.setDate(today.getDate() - 7);
                                    start = format(last7);
                                    end = format(today);
                                } else if (val === 'LAST_WEEK') {
                                    const lastWeekStart = new Date(today);
                                    lastWeekStart.setDate(today.getDate() - today.getDay() - 7);
                                    const lastWeekEnd = new Date(lastWeekStart);
                                    lastWeekEnd.setDate(lastWeekStart.getDate() + 6);
                                    start = format(lastWeekStart);
                                    end = format(lastWeekEnd);
                                }

                                setDateRange({ start, end });
                            }}
                        >
                            <option value="CUSTOM">Date Filter</option>
                            <option value="TODAY">Today</option>
                            <option value="ONE_WEEK">Last 7 Days</option>
                            <option value="LAST_WEEK">Last Week</option>
                            <option value="CUSTOM">Custom Dates</option>
                        </select>
                        <input
                            type="date"
                            value={dateRange.start || ''}
                            className="border text-xs p-2 rounded flex-1 sm:flex-none outline-none focus:ring-1 focus:ring-[var(--primary)]"
                            style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--input-border)', color: 'var(--text-primary)' }}
                            onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                        />
                        <input
                            type="date"
                            value={dateRange.end || ''}
                            className="border text-xs p-2 rounded flex-1 sm:flex-none outline-none focus:ring-1 focus:ring-[var(--primary)]"
                            style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--input-border)', color: 'var(--text-primary)' }}
                            onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                        />
                        <Button variant="fresh" className="w-full sm:w-auto tap-target">Export</Button>
                    </div>
                </div>
            </div>

            {/* Tabs - Scrollable on mobile */}
            <div className="flex gap-2 md:gap-4 border-b border-[var(--card-border)] mb-6 overflow-x-auto scroll-wrapper">
                {[
                    'dashboard',
                    'sales',
                    'outstanding',
                    ...(isNonGstMode ? [] : ['gst']),
                    ...(canUseAdvancedReports ? ['quotations', 'profit-loss'] : []),
                ].map(tab => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`pb-2 text-sm font-medium capitalize transition-colors ${activeTab === tab
                            ? 'border-b-2'
                            : 'hover:opacity-80'
                            }`}
                        style={{
                            color: activeTab === tab ? 'var(--primary)' : 'var(--text-secondary)',
                            borderColor: activeTab === tab ? 'var(--primary)' : 'transparent'
                        }}
                    >
                        {tab.replace('-', ' ')}
                    </button>
                ))}
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-auto animate-fade-in">
                {loading && (
                    <div className="flex items-center justify-center p-20">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
                    </div>
                )}

                {!loading && activeTab === 'dashboard' && (
                    <>
                        {!dashboardData ? (
                            <div className="flex-1 flex items-center justify-center p-10">
                                <EmptyState title="No Data Found" message="Try changing the date range." />
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                                <GlassCard className="p-6 border-l-4" style={{ borderColor: 'var(--primary)' }}>
                                    <div className="text-xs uppercase font-bold" style={{ color: 'var(--text-muted)' }}>Total Sales</div>
                                    <div className="text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>{fmt(dashboardData.totalSales)}</div>
                                    <div className="text-xs mt-2" style={{ color: 'var(--primary)' }}>{dashboardData.invoiceCount} invoices</div>
                                </GlassCard>
                                <GlassCard className="p-6 border-l-4" style={{ borderColor: '#3B82F6' }}>
                                    <div className="text-xs uppercase font-bold" style={{ color: 'var(--text-muted)' }}>Total Received</div>
                                    <div className="text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>{fmt(dashboardData.totalPaid)}</div>
                                </GlassCard>
                                <GlassCard className="p-6 border-l-4" style={{ borderColor: '#F97316' }}>
                                    <div className="text-xs uppercase font-bold" style={{ color: 'var(--text-muted)' }}>Net Outstanding</div>
                                    <div className="text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>{fmt(dashboardData.totalOutstanding)}</div>
                                    <div className="text-xs mt-2" style={{ color: '#F97316' }}>After advance adjustment</div>
                                </GlassCard>
                            </div>
                        )}
                    </>
                )}

                {!loading && activeTab === 'sales' && (
                    <div className="space-y-4">
                        <div className="flex justify-end p-2 border-b border-[var(--card-border)] mb-2">
                            <select
                                className="px-3 py-1.5 rounded-lg border border-[var(--card-border)] text-sm bg-[var(--input-bg)] text-[var(--text-primary)] focus:ring-2 focus:ring-[var(--primary)] outline-none"
                                value={filterTaxMode}
                                onChange={(e) => {
                                    setFilterTaxMode(e.target.value as any);
                                }}
                            >
                                <option value="ALL">All Taxes</option>
                                <option value="GST">GST Only</option>
                                <option value="NON_GST">Non-GST Only</option>
                            </select>
                        </div>
                        {salesData.length === 0 ? (
                            <EmptyState title="No Sales Found" message="No invoices recorded for this period." />
                        ) : (
                            <GlassCard>
                                <GlassTable
                                    variant="fresh"
                                    data={salesData}
                                    columns={[
                                        { header: "Date", render: (r) => new Date(r.date).toLocaleDateString() },
                                        { header: "Inv #", accessorKey: "number" },
                                        { header: "Customer", accessorKey: "customer" },
                                        {
                                            header: "Status", accessorKey: "status", render: (r) => {
                                                const colors = r.status === 'PAID'
                                                    ? { bg: 'rgba(16, 185, 129, 0.1)', text: '#10B981' }
                                                    : r.status === 'PARTIAL'
                                                        ? { bg: 'rgba(249, 115, 22, 0.1)', text: '#F97316' }
                                                        : { bg: 'var(--hover-overlay)', text: 'var(--text-muted)' };
                                                return (
                                                    <span className="px-2 py-0.5 rounded text-[10px] uppercase font-bold"
                                                        style={{ backgroundColor: colors.bg, color: colors.text }}>
                                                        {r.status}
                                                    </span>
                                                );
                                            }
                                        },
                                        { header: "Amount", accessorKey: "amount", className: "text-right font-bold", render: (r) => fmt(getSalesInvoiceAmount(r)) },
                                        {
                                            header: "Tax Mode",
                                            accessorKey: "taxMode",
                                            render: (r) => (
                                                <span className={`px-2 py-0.5 rounded text-[9px] uppercase font-bold ${r.taxMode === 'NON_GST' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'}`}>
                                                    {r.taxMode || 'GST'}
                                                </span>
                                            )
                                        },
                                        {
                                            header: "Profit (Est.)",
                                            className: "text-right",
                                            render: (r) => (
                                                <div className="text-right">
                                                    <div className="font-bold" style={{ color: getProfitColor(r.profitAmount) }}>
                                                        {fmtProfit(r.profitAmount)}
                                                    </div>
                                                    <div className="text-[10px] text-[var(--text-muted)]">
                                                        {toNumber(r.profitMarginPercent).toFixed(1)}% margin
                                                    </div>
                                                    {Boolean(r.profitIsEstimated) && (
                                                        <div className="text-[10px] text-amber-600">
                                                            Cost data {toNumber(r.profitCostCoveragePercent).toFixed(0)}%
                                                        </div>
                                                    )}
                                                </div>
                                            )
                                        },
                                        {
                                            header: "Action",
                                            className: "text-right",
                                            render: (r) => (
                                                <button
                                                    onClick={() => handleViewInvoice(r.id)}
                                                    className="p-1.5 hover:bg-emerald-50 text-emerald-600 rounded-lg transition-colors flex items-center gap-1 mx-auto sm:ml-auto"
                                                    title="View Invoice"
                                                >
                                                    <Eye size={16} />
                                                    <span className="text-[10px] font-bold uppercase">View</span>
                                                </button>
                                            )
                                        }
                                    ]}
                                />
                            </GlassCard>
                        )}
                    </div>
                )}

                {!loading && activeTab === 'outstanding' && (
                    <div className="space-y-4">
                        {outstandingData.length === 0 ? (
                            <EmptyState title="No Outstanding" message="All payments are cleared." />
                        ) : (
                            <GlassCard>
                                <div className="p-4 mb-4 rounded-lg flex justify-between items-center" style={{ backgroundColor: 'rgba(249, 115, 22, 0.1)', color: '#F97316' }}>
                                    <span className="text-sm font-bold">Total Balance to Collect</span>
                                    <span className="text-xl font-bold">{fmt(outstandingData.reduce((sum, row) => sum + getNetPayable(row), 0))}</span>
                                </div>
                                <GlassTable
                                    variant="fresh"
                                    data={outstandingData}
                                    columns={[
                                        { header: "Customer Name", accessorKey: "name", className: "font-bold" },
                                        { header: "Phone", accessorKey: "phone" },
                                        { header: "Pending Invoices", render: (r) => r.invoices.length },
                                        {
                                            header: "Balance to Collect",
                                            className: "text-right text-red-600 font-bold",
                                            render: (r) => (
                                                <div className="text-right">
                                                    <div className={getNetPayable(r) > 0 ? 'text-red-600' : 'text-emerald-600'}>
                                                        {fmt(getNetPayable(r))}
                                                    </div>
                                                    <div className="text-[10px] font-medium text-emerald-600">
                                                        Credits Applied: {fmt(getCreditsApplied(r))}
                                                    </div>
                                                    {getCreditBalance(r) > 0 && (
                                                        <div className="text-[10px] font-medium text-blue-600">
                                                            Credit Balance: {fmt(getCreditBalance(r))}
                                                        </div>
                                                    )}
                                                    {Number(r.unappliedCredits ?? r.advanceCredits ?? 0) <= 0 && Boolean(r.hasDuplicateProfiles) && (
                                                        <div className="text-[10px] font-medium text-amber-600">
                                                            Possible duplicate profile ({Number(r.duplicateProfileCount || 0)})
                                                        </div>
                                                    )}
                                                    <div className="text-[10px] font-medium text-[var(--text-muted)]">
                                                        Total Invoices: {fmt(Number(r.totalDue ?? 0))}
                                                    </div>
                                                </div>
                                            )
                                        },
                                        {
                                            header: "Action", className: "text-right", render: (r) => (
                                                <Button
                                                    variant="fresh"
                                                    className="text-xs h-8"
                                                    onClick={() => handleOutstandingReminder(r)}
                                                >
                                                    Remind
                                                </Button>
                                            )
                                        }
                                    ]}
                                />
                            </GlassCard>
                        )}
                    </div>
                )}

                {!loading && activeTab === 'gst' && (
                    <div className="space-y-4">
                        {!gstData ? (
                            <EmptyState title="No GST Data" message="No taxable transactions found." />
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
                                <GlassCard className="p-6">
                                    <h3 className="text-lg font-bold mb-4" style={{ color: 'var(--text-primary)' }}>GST Output Tax</h3>
                                    <div className="text-sm" style={{ color: 'var(--text-secondary)' }}>Tax collected on sales</div>
                                    <div className="text-3xl font-bold mt-2" style={{ color: 'var(--primary)' }}>{fmt(gstData.totalOutputTax || 0)}</div>
                                    <div className="mt-4 pt-4 border-t text-xs" style={{ borderColor: 'var(--card-border)', color: 'var(--text-muted)' }}>
                                        <div>Taxable Value: {fmt(gstData.taxableValue || 0)}</div>
                                    </div>
                                </GlassCard>

                                <GlassCard className="p-6">
                                    <h3 className="text-lg font-bold mb-4" style={{ color: 'var(--text-primary)' }}>GST Input Tax</h3>
                                    <div className="text-sm" style={{ color: 'var(--text-secondary)' }}>Tax paid on purchases</div>
                                    <div className="text-3xl font-bold mt-2" style={{ color: '#2563EB' }}>{fmt(gstData.totalInputTax || 0)}</div>
                                    <div className="mt-4 pt-4 border-t text-xs" style={{ borderColor: 'var(--card-border)', color: 'var(--text-muted)' }}>
                                        <div>Eligible purchase tax credit</div>
                                    </div>
                                </GlassCard>

                                <GlassCard className="p-6">
                                    <h3 className="text-lg font-bold mb-4" style={{ color: 'var(--text-primary)' }}>Net GST Payable</h3>
                                    <div className="text-sm" style={{ color: 'var(--text-secondary)' }}>Output tax minus input credit</div>
                                    <div className="text-3xl font-bold mt-2" style={{ color: '#F97316' }}>
                                        {fmt(Math.max(0, Number(gstData.totalOutputTax || 0) - Number(gstData.totalInputTax || 0)))}
                                    </div>
                                    <div className="mt-4 pt-4 border-t text-xs" style={{ borderColor: 'var(--card-border)', color: 'var(--text-muted)' }}>
                                        <div>
                                            Input utilized: {fmt(Math.min(Number(gstData.totalInputTax || 0), Number(gstData.totalOutputTax || 0)))}
                                        </div>
                                    </div>
                                </GlassCard>

                                <GlassCard className="p-6 md:col-span-2 xl:col-span-4">
                                    <h3 className="text-sm font-bold mb-4 uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Rate-wise Breakdown</h3>
                                    {(gstData.breakdown || []).length === 0 ? (
                                        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>No rate-wise GST entries for selected period.</p>
                                    ) : (
                                        <div className="overflow-x-auto">
                                            <table className="w-full min-w-[560px] text-sm">
                                                <thead>
                                                    <tr className="border-b" style={{ borderColor: 'var(--card-border)' }}>
                                                        <th className="py-2 text-left" style={{ color: 'var(--text-muted)' }}>Rate</th>
                                                        <th className="py-2 text-right" style={{ color: 'var(--text-muted)' }}>Output Tax</th>
                                                        <th className="py-2 text-right" style={{ color: 'var(--text-muted)' }}>Input Tax</th>
                                                        <th className="py-2 text-right" style={{ color: 'var(--text-muted)' }}>Net Payable</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {(gstData.breakdown || []).map((item: any, i: number) => {
                                                        const outputTax = Number(item.outputTax ?? item.value ?? 0);
                                                        const inputTax = Number(item.inputTax ?? 0);
                                                        const netTax = Math.max(0, outputTax - inputTax);
                                                        return (
                                                            <tr key={i} className="border-b" style={{ borderColor: 'var(--card-border)' }}>
                                                                <td className="py-2 font-semibold" style={{ color: 'var(--text-secondary)' }}>{item.name}</td>
                                                                <td className="py-2 text-right font-medium">{fmt(outputTax)}</td>
                                                                <td className="py-2 text-right font-medium">{fmt(inputTax)}</td>
                                                                <td className="py-2 text-right font-bold">{fmt(netTax)}</td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </GlassCard>
                            </div>
                        )}
                    </div>
                )}

                {!loading && activeTab === 'quotations' && (
                    <div className="space-y-4">
                        {quotationsData.length === 0 ? (
                            <EmptyState title="No Quotations" message="No quotations issued in this period." />
                        ) : (
                            <GlassCard>
                                <GlassTable
                                    variant="fresh"
                                    data={quotationsData}
                                    columns={[
                                        { header: "Date", render: (r) => new Date(r.date).toLocaleDateString() },
                                        { header: "Quo #", accessorKey: "number" },
                                        { header: "Customer", accessorKey: "customer" },
                                        { header: "Amount", accessorKey: "amount", className: "text-right font-bold", render: (r) => fmt(r.amount) },
                                        {
                                            header: "Action",
                                            className: "text-right",
                                            render: (r) => (
                                                <div className="flex justify-end gap-2">
                                                    <button
                                                        onClick={() => handleViewInvoice(r.id)}
                                                        className="p-1.5 hover:bg-blue-50 text-blue-600 rounded-lg transition-colors flex items-center gap-1"
                                                        title="View Quotation"
                                                    >
                                                        <Eye size={16} />
                                                        <span className="text-[10px] font-bold uppercase">View</span>
                                                    </button>
                                                    <button
                                                        onClick={() => {
                                                            setQuotationToConvert(r);
                                                            setPaymentData({
                                                                paymentMode: 'Cash',
                                                                amountPaid: r.amount.toString(),
                                                                creditsUsed: 0,
                                                                paymentRef: ''
                                                            });
                                                            setShowConvertModal(true);
                                                        }}
                                                        className="p-1.5 hover:bg-emerald-50 text-emerald-600 rounded-lg transition-colors flex items-center gap-1"
                                                        title="Convert to Invoice"
                                                    >
                                                        <FileText size={16} />
                                                        <span className="text-[10px] font-bold uppercase">Convert</span>
                                                    </button>
                                                </div>
                                            )
                                        }
                                    ]}
                                />
                            </GlassCard>
                        )}
                    </div>
                )}

                {!loading && activeTab === 'profit-loss' && (
                    <div className="space-y-4">
                        {!plData ? (
                            <EmptyState title="No Financial Data" message="Not enough data to calculate P&L." />
                        ) : (
                            <div className="space-y-6">
                                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                                    <GlassCard className="p-5 border-l-4 border-l-emerald-500">
                                        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Revenue</p>
                                        <p className="text-2xl font-bold mt-2 text-[var(--text-primary)]">{fmt(Number(plData.revenue || 0))}</p>
                                    </GlassCard>
                                    <GlassCard className="p-5 border-l-4 border-l-blue-500">
                                        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Purchase Expense</p>
                                        <p className="text-2xl font-bold mt-2 text-[var(--text-primary)]">{fmt(Number(plData.purchaseExpenses || 0))}</p>
                                    </GlassCard>
                                    <GlassCard className="p-5 border-l-4 border-l-violet-500">
                                        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Operating Expense</p>
                                        <p className="text-2xl font-bold mt-2 text-[var(--text-primary)]">{fmt(Number(plData.operatingExpenses || 0))}</p>
                                    </GlassCard>
                                    <GlassCard className={`p-5 border-l-4 ${Number(plData.netProfit || 0) >= 0 ? 'border-l-emerald-600' : 'border-l-rose-600'}`}>
                                        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Net Profit</p>
                                        <p className={`text-2xl font-bold mt-2 ${Number(plData.netProfit || 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                            {fmt(Number(plData.netProfit || 0))}
                                        </p>
                                    </GlassCard>
                                </div>

                                <GlassCard className="p-6">
                                    <h3 className="text-sm font-bold uppercase tracking-wider mb-4 text-[var(--text-muted)]">P&L Breakdown</h3>
                                    <div className="space-y-3">
                                        <div className="flex items-center justify-between text-sm">
                                            <span className="text-[var(--text-secondary)]">Revenue</span>
                                            <span className="font-bold text-[var(--text-primary)]">{fmt(Number(plData.revenue || 0))}</span>
                                        </div>
                                        <div className="flex items-center justify-between text-sm">
                                            <span className="text-[var(--text-secondary)]">Less: Purchase Expense</span>
                                            <span className="font-semibold text-[var(--text-primary)]">- {fmt(Number(plData.purchaseExpenses || 0))}</span>
                                        </div>
                                        <div className="flex items-center justify-between text-sm">
                                            <span className="text-[var(--text-secondary)]">Less: Operating Expense</span>
                                            <span className="font-semibold text-[var(--text-primary)]">- {fmt(Number(plData.operatingExpenses || 0))}</span>
                                        </div>
                                        <div className="flex items-center justify-between text-sm border-t pt-3" style={{ borderColor: 'var(--card-border)' }}>
                                            <span className="font-bold text-[var(--text-primary)]">Total Expenses</span>
                                            <span className="font-bold text-[var(--text-primary)]">{fmt(Number(plData.expenses || 0))}</span>
                                        </div>
                                        <div className="flex items-center justify-between text-base border-t pt-3" style={{ borderColor: 'var(--card-border)' }}>
                                            <span className="font-bold text-[var(--text-primary)]">Net Profit</span>
                                            <span className={`font-extrabold ${Number(plData.netProfit || 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                {fmt(Number(plData.netProfit || 0))}
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="text-[var(--text-muted)]">Net Margin</span>
                                            <span className="font-semibold text-[var(--text-secondary)] inline-flex items-center gap-1">
                                                {Number(plData.netMargin || 0) >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                                                {Number(plData.netMargin || 0).toFixed(2)}%
                                            </span>
                                        </div>
                                    </div>
                                </GlassCard>
                            </div>
                        )}
                    </div>
                )}

                {!loading && activeTab === 'chart-of-accounts' && (
                    <div className="space-y-4">
                        {accountsData.length === 0 ? (
                            <EmptyState title="No Accounts Found" message="Create chart of accounts from Accounting API to start posting journals." />
                        ) : (
                            <GlassCard>
                                <GlassTable
                                    variant="fresh"
                                    data={accountsData}
                                    columns={[
                                        { header: 'Code', accessorKey: 'code', className: 'font-mono font-bold' },
                                        { header: 'Name', accessorKey: 'name' },
                                        { header: 'Type', accessorKey: 'type' },
                                        { header: 'Category', accessorKey: 'category' },
                                        {
                                            header: 'Flags',
                                            render: (r) => (
                                                <div className="text-[10px] font-semibold text-[var(--text-secondary)] uppercase">
                                                    {[
                                                        r.isSystem ? 'System' : null,
                                                        r.isBankAccount ? 'Bank' : null,
                                                        r.isCashAccount ? 'Cash' : null,
                                                    ].filter(Boolean).join(' | ') || '-'}
                                                </div>
                                            )
                                        }
                                    ]}
                                />
                            </GlassCard>
                        )}
                    </div>
                )}

                {!loading && activeTab === 'journal-entries' && (
                    <div className="space-y-4">
                        {journalData.length === 0 ? (
                            <EmptyState title="No Journal Entries" message="No vouchers posted in selected period." />
                        ) : (
                            <GlassCard>
                                <GlassTable
                                    variant="fresh"
                                    data={journalData}
                                    columns={[
                                        { header: 'Date', render: (r) => new Date(r.date).toLocaleDateString() },
                                        { header: 'Voucher', accessorKey: 'voucherNo', className: 'font-mono font-bold' },
                                        { header: 'Source', accessorKey: 'sourceType' },
                                        { header: 'Narration', accessorKey: 'narration' },
                                        {
                                            header: 'Debit',
                                            className: 'text-right',
                                            render: (r: any) => fmt((r.lines || []).reduce((sum: number, row: any) => sum + Number(row.debit || 0), 0))
                                        },
                                        {
                                            header: 'Credit',
                                            className: 'text-right',
                                            render: (r: any) => fmt((r.lines || []).reduce((sum: number, row: any) => sum + Number(row.credit || 0), 0))
                                        }
                                    ]}
                                />
                            </GlassCard>
                        )}
                    </div>
                )}

                {!loading && activeTab === 'general-ledger' && (
                    <div className="space-y-4">
                        <GlassCard className="p-4 flex flex-col sm:flex-row gap-3 sm:items-center">
                            <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">Ledger Account</label>
                            <select
                                value={selectedLedgerAccountId}
                                onChange={(e) => setSelectedLedgerAccountId(e.target.value)}
                                className="bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl px-3 py-2 text-sm text-[var(--text-primary)]"
                            >
                                <option value="">Select Account</option>
                                {accountsData.map((account) => (
                                    <option key={account.id} value={account.id}>
                                        {account.code} - {account.name}
                                    </option>
                                ))}
                            </select>
                        </GlassCard>

                        {!generalLedgerData ? (
                            <EmptyState title="No Ledger Data" message="Select an account to view ledger." />
                        ) : (
                            <>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <GlassCard className="p-4">
                                        <div className="text-xs uppercase text-[var(--text-muted)]">Opening Balance</div>
                                        <div className="text-xl font-bold text-[var(--text-primary)]">{fmt(Number(generalLedgerData.openingBalance || 0))}</div>
                                    </GlassCard>
                                    <GlassCard className="p-4">
                                        <div className="text-xs uppercase text-[var(--text-muted)]">Total Debit</div>
                                        <div className="text-xl font-bold text-emerald-600">{fmt(Number(generalLedgerData.totalDebit || 0))}</div>
                                    </GlassCard>
                                    <GlassCard className="p-4">
                                        <div className="text-xs uppercase text-[var(--text-muted)]">Total Credit</div>
                                        <div className="text-xl font-bold text-rose-600">{fmt(Number(generalLedgerData.totalCredit || 0))}</div>
                                    </GlassCard>
                                </div>
                                <GlassCard>
                                    <GlassTable
                                        variant="fresh"
                                        data={generalLedgerData.entries || []}
                                        columns={[
                                            { header: 'Date', render: (r: any) => new Date(r.date).toLocaleDateString() },
                                            { header: 'Voucher', accessorKey: 'voucherNo', className: 'font-mono' },
                                            { header: 'Source', accessorKey: 'sourceType' },
                                            { header: 'Narration', accessorKey: 'narration' },
                                            { header: 'Debit', className: 'text-right', render: (r: any) => fmt(Number(r.debit || 0)) },
                                            { header: 'Credit', className: 'text-right', render: (r: any) => fmt(Number(r.credit || 0)) },
                                            { header: 'Running Bal.', className: 'text-right font-bold', render: (r: any) => fmt(Number(r.runningBalance || 0)) },
                                        ]}
                                    />
                                </GlassCard>
                            </>
                        )}
                    </div>
                )}

                {!loading && activeTab === 'trial-balance' && (
                    <div className="space-y-4">
                        {!trialBalanceData ? (
                            <EmptyState title="No Trial Balance" message="No posted accounting entries yet." />
                        ) : (
                            <>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <GlassCard className="p-4">
                                        <div className="text-xs uppercase text-[var(--text-muted)]">Total Debit</div>
                                        <div className="text-2xl font-bold text-[var(--text-primary)]">{fmt(Number(trialBalanceData.totalDebit || 0))}</div>
                                    </GlassCard>
                                    <GlassCard className="p-4">
                                        <div className="text-xs uppercase text-[var(--text-muted)]">Total Credit</div>
                                        <div className="text-2xl font-bold text-[var(--text-primary)]">{fmt(Number(trialBalanceData.totalCredit || 0))}</div>
                                    </GlassCard>
                                </div>
                                <GlassCard>
                                    <GlassTable
                                        variant="fresh"
                                        data={trialBalanceData.rows || []}
                                        columns={[
                                            { header: 'Code', accessorKey: 'code', className: 'font-mono font-bold' },
                                            { header: 'Account', accessorKey: 'name' },
                                            { header: 'Type', accessorKey: 'type' },
                                            { header: 'Debit', className: 'text-right', render: (r: any) => fmt(Number(r.debit || 0)) },
                                            { header: 'Credit', className: 'text-right', render: (r: any) => fmt(Number(r.credit || 0)) },
                                        ]}
                                    />
                                </GlassCard>
                            </>
                        )}
                    </div>
                )}

                {!loading && activeTab === 'balance-sheet' && (
                    <div className="space-y-4">
                        {!balanceSheetData ? (
                            <EmptyState title="No Balance Sheet" message="No posted accounting entries yet." />
                        ) : (
                            <>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <GlassCard className="p-4">
                                        <div className="text-xs uppercase text-[var(--text-muted)]">Assets</div>
                                        <div className="text-2xl font-bold text-[var(--text-primary)]">{fmt(Number(balanceSheetData.totalAssets || 0))}</div>
                                    </GlassCard>
                                    <GlassCard className="p-4">
                                        <div className="text-xs uppercase text-[var(--text-muted)]">Liabilities</div>
                                        <div className="text-2xl font-bold text-[var(--text-primary)]">{fmt(Number(balanceSheetData.totalLiabilities || 0))}</div>
                                    </GlassCard>
                                    <GlassCard className="p-4">
                                        <div className="text-xs uppercase text-[var(--text-muted)]">Equity</div>
                                        <div className="text-2xl font-bold text-[var(--text-primary)]">{fmt(Number(balanceSheetData.totalEquity || 0))}</div>
                                    </GlassCard>
                                </div>
                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                                    <GlassCard className="p-4">
                                        <h3 className="text-sm font-bold mb-3 text-[var(--text-primary)]">Assets</h3>
                                        <div className="space-y-2">
                                            {(balanceSheetData.assets || []).map((row: any) => (
                                                <div key={row.code} className="flex justify-between text-sm">
                                                    <span className="text-[var(--text-secondary)]">{row.name}</span>
                                                    <span className="font-semibold text-[var(--text-primary)]">{fmt(Number(row.amount || 0))}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </GlassCard>
                                    <GlassCard className="p-4">
                                        <h3 className="text-sm font-bold mb-3 text-[var(--text-primary)]">Liabilities</h3>
                                        <div className="space-y-2">
                                            {(balanceSheetData.liabilities || []).map((row: any) => (
                                                <div key={row.code} className="flex justify-between text-sm">
                                                    <span className="text-[var(--text-secondary)]">{row.name}</span>
                                                    <span className="font-semibold text-[var(--text-primary)]">{fmt(Number(row.amount || 0))}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </GlassCard>
                                    <GlassCard className="p-4">
                                        <h3 className="text-sm font-bold mb-3 text-[var(--text-primary)]">Equity</h3>
                                        <div className="space-y-2">
                                            {(balanceSheetData.equity || []).map((row: any) => (
                                                <div key={row.code} className="flex justify-between text-sm">
                                                    <span className="text-[var(--text-secondary)]">{row.name}</span>
                                                    <span className="font-semibold text-[var(--text-primary)]">{fmt(Number(row.amount || 0))}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </GlassCard>
                                </div>
                            </>
                        )}
                    </div>
                )}

                {!loading && activeTab === 'cash-flow' && (
                    <div className="space-y-4">
                        {!cashFlowData ? (
                            <EmptyState title="No Cash Flow" message="No cash/bank accounting movement in selected period." />
                        ) : (
                            <>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <GlassCard className="p-4">
                                        <div className="text-xs uppercase text-[var(--text-muted)]">Inflow</div>
                                        <div className="text-2xl font-bold text-emerald-600">{fmt(Number(cashFlowData.totalInflow || 0))}</div>
                                    </GlassCard>
                                    <GlassCard className="p-4">
                                        <div className="text-xs uppercase text-[var(--text-muted)]">Outflow</div>
                                        <div className="text-2xl font-bold text-rose-600">{fmt(Number(cashFlowData.totalOutflow || 0))}</div>
                                    </GlassCard>
                                    <GlassCard className="p-4">
                                        <div className="text-xs uppercase text-[var(--text-muted)]">Net Cash Flow</div>
                                        <div className={`text-2xl font-bold ${Number(cashFlowData.netCashFlow || 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                            {fmt(Number(cashFlowData.netCashFlow || 0))}
                                        </div>
                                    </GlassCard>
                                </div>
                                <GlassCard>
                                    <GlassTable
                                        variant="fresh"
                                        data={cashFlowData.byAccount || []}
                                        columns={[
                                            { header: 'Code', accessorKey: 'code', className: 'font-mono font-bold' },
                                            { header: 'Account', accessorKey: 'name' },
                                            { header: 'Inflow', className: 'text-right', render: (r: any) => fmt(Number(r.inflow || 0)) },
                                            { header: 'Outflow', className: 'text-right', render: (r: any) => fmt(Number(r.outflow || 0)) },
                                            { header: 'Net', className: 'text-right font-bold', render: (r: any) => fmt(Number(r.net || 0)) },
                                        ]}
                                    />
                                </GlassCard>
                            </>
                        )}
                    </div>
                )}

                {!loading && activeTab === 'bank-reconciliation' && (
                    <div className="space-y-4">
                        <GlassCard className="p-4 flex flex-col sm:flex-row gap-3 sm:items-center">
                            <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">Bank/Cash Account</label>
                            <select
                                value={selectedBankAccountId}
                                onChange={(e) => setSelectedBankAccountId(e.target.value)}
                                className="bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl px-3 py-2 text-sm text-[var(--text-primary)]"
                            >
                                <option value="">Select Account</option>
                                {accountsData
                                    .filter((row) => row.isBankAccount || row.isCashAccount)
                                    .map((account) => (
                                        <option key={account.id} value={account.id}>
                                            {account.code} - {account.name}
                                        </option>
                                    ))}
                            </select>
                        </GlassCard>

                        {!bankReconciliationData ? (
                            <EmptyState title="No Bank Reconciliation Data" message="Select a bank/cash account." />
                        ) : (
                            <>
                                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                                    <GlassCard className="p-4">
                                        <div className="text-xs uppercase text-[var(--text-muted)]">Statement Net</div>
                                        <div className="text-xl font-bold text-[var(--text-primary)]">{fmt(Number(bankReconciliationData.statement?.net || 0))}</div>
                                    </GlassCard>
                                    <GlassCard className="p-4">
                                        <div className="text-xs uppercase text-[var(--text-muted)]">Books Net</div>
                                        <div className="text-xl font-bold text-[var(--text-primary)]">{fmt(Number(bankReconciliationData.books?.net || 0))}</div>
                                    </GlassCard>
                                    <GlassCard className="p-4">
                                        <div className="text-xs uppercase text-[var(--text-muted)]">Difference</div>
                                        <div className="text-xl font-bold text-[var(--text-primary)]">{fmt(Number(bankReconciliationData.difference || 0))}</div>
                                    </GlassCard>
                                    <GlassCard className="p-4">
                                        <div className="text-xs uppercase text-[var(--text-muted)]">Unreconciled</div>
                                        <div className="text-xl font-bold text-[var(--text-primary)]">{Number(bankReconciliationData.unreconciledCount || 0)}</div>
                                    </GlassCard>
                                </div>
                                <GlassCard>
                                    <GlassTable
                                        variant="fresh"
                                        data={bankReconciliationData.unreconciledEntries || []}
                                        columns={[
                                            { header: 'Date', render: (r: any) => new Date(r.txnDate).toLocaleDateString() },
                                            { header: 'Direction', accessorKey: 'direction' },
                                            { header: 'Reference', accessorKey: 'reference' },
                                            { header: 'Narration', accessorKey: 'narration' },
                                            { header: 'Amount', className: 'text-right', render: (r: any) => fmt(Number(r.amount || 0)) },
                                        ]}
                                    />
                                </GlassCard>
                            </>
                        )}
                    </div>
                )}
            </div>

            {/* Invoice Details Modal */}
            <PortalModal isOpen={showInvoiceModal} onClose={() => setShowInvoiceModal(false)}>
                <div className="relative w-full md:max-w-4xl my-auto p-4 sm:p-6">
                    <GlassCard variant="fresh" className="shadow-2xl border-none overflow-auto flex flex-col max-h-[90vh]">
                        {/* Modal Header */}
                        <div className="px-6 py-4 border-b border-[var(--border-primary)] flex justify-between items-center bg-[var(--bg-secondary)]">
                            <div>
                                <h2 className="font-bold text-lg text-[var(--text-primary)]">Invoice Details</h2>
                                <p className="text-[10px] text-[var(--text-secondary)] font-mono tracking-wider uppercase">{selectedInvoice?.number}</p>
                            </div>
                            <button onClick={() => setShowInvoiceModal(false)} className="text-[var(--text-muted)] hover:text-red-500 transition-colors">
                                <X size={20} />
                            </button>
                        </div>

                        {/* Modal Content */}
                        <div
                            id={REPORTS_INVOICE_PRINT_ROOT_ID}
                            className="p-6 overflow-y-auto custom-scrollbar flex-1 space-y-6"
                        >
                            {selectedInvoice && <OriginalInvoiceDocument invoice={selectedInvoice} />}
                        </div>

                        {/* Modal Footer */}
                        <div className="px-6 py-4 bg-[var(--bg-secondary)] border-t border-[var(--card-border)] flex justify-end gap-3">
                            <button
                                onClick={() => setShowInvoiceModal(false)}
                                className="px-6 py-2 text-sm font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                            >
                                Close
                            </button>
                            <Button
                                variant="cosmos"
                                className="px-8 shadow-lg shadow-blue-100"
                                leftIcon={<Download size={16} />}
                                onClick={handlePrintSelectedInvoice}
                            >
                                Print / Download
                            </Button>
                        </div>
                    </GlassCard>
                </div>
            </PortalModal>

            {/* Conversion Modal */}
            <PortalModal isOpen={showConvertModal} onClose={() => setShowConvertModal(false)}>
                <div className="w-full max-w-md p-6 bg-[var(--card-bg)] border border-[var(--card-border)] rounded-3xl shadow-2xl">
                    <h2 className="text-xl font-black text-[var(--text-primary)] mb-4 uppercase tracking-tight">Convert to Invoice</h2>
                    <p className="text-xs text-[var(--text-secondary)] mb-6">Enter payment details to convert <b>{quotationToConvert?.number}</b> into an official invoice. Stock will be automatically deducted.</p>

                    <div className="space-y-4 mb-8">
                        <div>
                            <label className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest block mb-2">Payment Mode</label>
                            <div className="grid grid-cols-2 gap-2">
                                {['Cash', 'UPI/QR', 'Bank Transfer', 'Due'].map(mode => (
                                    <button
                                        key={mode}
                                        onClick={() => setPaymentData(prev => ({ ...prev, paymentMode: mode }))}
                                        className={`py-2 px-3 rounded-xl text-[11px] font-bold border transition-all ${paymentData.paymentMode === mode
                                            ? 'bg-emerald-600 border-emerald-600 text-white shadow-lg shadow-emerald-100'
                                            : 'bg-[var(--bg-secondary)] border-[var(--card-border)] text-[var(--text-secondary)] hover:border-[var(--border-secondary)]'}`}
                                    >
                                        {mode}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {customerCreditBalance > 0 && (
                            <div className="p-4 bg-blue-50/50 border border-blue-100 rounded-2xl">
                                <div className="flex justify-between items-center mb-2">
                                    <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Available Credit</label>
                                    <span className="text-xs font-black text-blue-700">{fmt(customerCreditBalance)}</span>
                                </div>
                                <div className="relative">
                                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-400 font-bold">₹</span>
                                    <input
                                        type="number"
                                        placeholder="Amount to use from credit..."
                                        max={Math.min(customerCreditBalance, quotationToConvert?.amount || 0)}
                                        value={paymentData.creditsUsed || ''}
                                        onChange={e => {
                                            const val = Math.min(
                                                customerCreditBalance,
                                                quotationToConvert?.amount || 0,
                                                Number(e.target.value) || 0
                                            );
                                            setPaymentData(prev => ({
                                                ...prev,
                                                creditsUsed: val,
                                                amountPaid: prev.paymentMode === 'Due'
                                                    ? ''
                                                    : Math.max(0, (quotationToConvert?.amount || 0) - val).toString()
                                            }));
                                        }}
                                        className="w-full bg-white border border-blue-100 rounded-xl pl-8 pr-4 py-3 text-sm font-black text-blue-900 outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-400 transition-all"
                                    />
                                </div>
                                <p className="text-[9px] text-blue-500 mt-2 font-medium italic">* This will be deducted from customer credit wallet.</p>
                            </div>
                        )}

                        {paymentData.paymentMode !== 'Due' && (
                            <div>
                                <label className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest block mb-2">
                                    {paymentData.creditsUsed > 0 ? 'Remaining Cash/Online to Pay' : 'Amount Paid'}
                                </label>
                                <div className="relative">
                                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)] font-bold">₹</span>
                                    <input
                                        type="number"
                                        value={paymentData.amountPaid}
                                        onChange={e => setPaymentData(prev => ({ ...prev, amountPaid: e.target.value }))}
                                        className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl pl-8 pr-4 py-3 text-sm font-black text-[var(--text-primary)] outline-none focus:ring-4 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
                                    />
                                </div>
                                <p className="text-[10px] text-[var(--text-muted)] mt-2 italic">
                                    * Total Quotation: {fmt(quotationToConvert?.amount)}
                                    {paymentData.creditsUsed > 0 && ` | After Credit: ${fmt((quotationToConvert?.amount || 0) - paymentData.creditsUsed)}`}
                                </p>
                            </div>
                        )}

                        {(paymentData.paymentMode === 'UPI/QR' || paymentData.paymentMode === 'Bank Transfer') && (
                            <div>
                                <label className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest block mb-1">Payment Reference (TXN ID)</label>
                                <input
                                    type="text"
                                    placeholder="Optional reference..."
                                    value={paymentData.paymentRef}
                                    onChange={e => setPaymentData(prev => ({ ...prev, paymentRef: e.target.value }))}
                                    className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl px-4 py-3 text-sm font-bold text-[var(--text-primary)] outline-none focus:ring-4 focus:ring-[var(--primary)]/10 transition-all placeholder:font-medium placeholder:text-[var(--text-muted)]"
                                />
                            </div>
                        )}
                    </div>

                    <div className="flex gap-3">
                        <button
                            onClick={() => setShowConvertModal(false)}
                            className="flex-1 py-3 text-xs font-black text-[var(--text-muted)] uppercase tracking-widest hover:text-[var(--text-primary)] transition-colors"
                        >
                            Cancel
                        </button>
                        <Button
                            onClick={async () => {
                                setConverting(true);
                                try {
                                    const res = await fetch(`${API_URL}/invoices/${quotationToConvert.id}/convert`, {
                                        method: 'PATCH',
                                        headers: {
                                            'Content-Type': 'application/json',
                                            'Authorization': `Bearer ${getToken()}`
                                        },
                                        body: JSON.stringify({
                                            paymentMode: paymentData.paymentMode,
                                            amountPaid: paymentData.paymentMode === 'Due' ? 0 : Number(paymentData.amountPaid),
                                            creditsUsed: Number(paymentData.creditsUsed || 0),
                                            paymentRef: paymentData.paymentRef
                                        })
                                    });
                                    if (res.ok) {
                                        setShowConvertModal(false);
                                        // Refresh data
                                        const data = await apiCall('quotations', { startDate: dateRange.start, endDate: dateRange.end });
                                        setQuotationsData(data || []);
                                        setActiveTab('sales');
                                    } else {
                                        const err = await res.json().catch(() => ({}));
                                        const errorMessage = Array.isArray(err?.message)
                                            ? err.message.join(', ')
                                            : err?.message || 'Failed to convert quotation';
                                        const shortageText =
                                            Array.isArray(err?.shortages) && err.shortages.length > 0
                                                ? err.shortages
                                                    .slice(0, 3)
                                                    .map((row: any) => `${row?.itemName || row?.itemId} (${Number(row?.availableQty || 0).toFixed(2)}/${Number(row?.requiredQty || 0).toFixed(2)})`)
                                                    .join(', ')
                                                : '';
                                        alert(`${errorMessage}${shortageText ? `\nShortage: ${shortageText}` : ''}`);
                                    }
                                } catch (e) {
                                    console.error(e);
                                    alert('Unable to convert quotation right now.');
                                } finally {
                                    setConverting(false);
                                }
                            }}
                            disabled={converting}
                            className="flex-1 h-12 bg-emerald-600 text-white rounded-xl shadow-lg shadow-emerald-100 font-black uppercase tracking-widest text-xs"
                        >
                            {converting ? 'Converting...' : 'Confirm'}
                        </Button>
                    </div>
                </div>
            </PortalModal>
        </div>
    );
}


export default function ReportsPage() {
    return (
        <Suspense fallback={<div className="p-8 text-center text-gray-500">Loading...</div>}>
            <ReportsPageContent />
        </Suspense>
    );
}
