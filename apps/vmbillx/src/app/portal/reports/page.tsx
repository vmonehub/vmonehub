'use client';
// Refreshed-Design-Sync-v1
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { GlassTable } from '@/components/ui/GlassTable';
import { PremiumKpiCard } from '@/components/dashboard/premium';
import React, { useCallback, useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { PortalModal } from '@/components/ui/PortalModal';
import { useSystemState } from '@/context/SystemStateContext';
import { useTenantCapabilities } from '@/context/TenantCapabilitiesContext';
import { ErrorState } from '@/components/system-states/ErrorState';
import { EmptyState } from '@/components/system-states/EmptyState';
import { ModuleLockedState } from '@/components/system-states/ModuleLockedState';
import { Eye, X, Upload, FileSpreadsheet, TrendingUp, TrendingDown, ShieldCheck, Activity, CheckCircle2, Receipt } from 'lucide-react';
import { printElementById } from '@/utils/print';
import { OriginalInvoiceDocument } from '@/components/invoices/OriginalInvoiceDocument';
import { appNotify } from '@/lib/appDialog';
import { useTaxMode } from '@/hooks/useTaxMode';
import Gstr9Tab from '@/components/portal/reports/Gstr9Tab';
import HsnSummaryTab from '@/components/portal/reports/HsnSummaryTab';
import AgeingSummaryTab from '@/components/portal/reports/AgeingSummaryTab';
import Gstr1Tab from '@/components/portal/reports/Gstr1Tab';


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
        if (tab === 'quotations') {
            router.replace('/portal/billing/list');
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

    // Data States
    const [dashboardData, setDashboardData] = useState<any>(null);
    const [outstandingData, setOutstandingData] = useState<any[]>([]);
    const [salesData, setSalesData] = useState<any[]>([]);
    const [gstData, setGstData] = useState<any>(null);
    const [plData, setPlData] = useState<any>(null);
    const [gstr1Data, setGstr1Data] = useState<any>(null);
    const [gstr9Data, setGstr9Data] = useState<any>(null);
    const [hsnData, setHsnData] = useState<any>(null);
    const [ageingData, setAgeingData] = useState<any>(null);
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

    // GST Audit Export State
    const [showGstExportModal, setShowGstExportModal] = useState(false);
    const [gstExportMode, setGstExportMode] = useState<'monthly' | 'custom'>('monthly');
    const [gstExportMonth, setGstExportMonth] = useState(new Date().getMonth() + 1);
    const [gstExportYear, setGstExportYear] = useState(new Date().getFullYear());
    const [gstStartDate, setGstStartDate] = useState('');
    const [gstEndDate, setGstEndDate] = useState('');
    const [isExportingGst, setIsExportingGst] = useState(false);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
    const getToken = useCallback(() => localStorage.getItem('vmbillx_token') || localStorage.getItem('token'), []);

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
            } else if (activeTab === 'gstr-1') {
                const data = await apiCall('gstr-1', params);
                setGstr1Data(data);
            } else if (activeTab === 'gstr-9') {
                const [startYear] = (dateRange.start || new Date().toISOString()).split('-');
                const fyStart = `${startYear}-04-01`;
                const fyEnd = `${parseInt(startYear) + 1}-03-31`;
                const data = await apiCall('gstr-9', { startDate: fyStart, endDate: fyEnd });
                setGstr9Data(data);
            } else if (activeTab === 'hsn-summary') {
                const data = await apiCall('hsn-summary', params);
                setHsnData(data);
            } else if (activeTab === 'ageing-summary') {
                const data = await apiCall('receivables-ageing');
                setAgeingData(data);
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
    }, [activeTab, dateRange, selectedLedgerAccountId, selectedBankAccountId, API_URL, getToken, apiCall, accountingApiCall, showServerError, isNonGstMode, router, filterTaxMode]);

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

    const handlePlainExport = () => {
        let rows: any[] = [];
        let filename = 'report';

        if (activeTab === 'sales') {
            rows = salesData.map((r: any) => ({
                Date: new Date(r.date).toLocaleDateString('en-IN'),
                'Invoice #': r.number,
                Customer: r.customer,
                Status: r.status,
                'Amount (₹)': r.amount ?? r.grandTotal ?? 0,
                'Tax Mode': r.taxMode || 'GST',
            }));
            filename = 'Sales_Report';
        } else if (activeTab === 'outstanding') {
            rows = outstandingData.map((r: any) => ({
                Customer: r.name,
                Phone: r.phone,
                'Pending Invoices': r.invoices?.length ?? 0,
                'Total Due (₹)': r.totalDue ?? 0,
                'Balance to Collect (₹)': getNetPayable(r),
            }));
            filename = 'Outstanding_Report';
        } else if (activeTab === 'gst') {
            rows = (gstData?.breakdown || []).map((item: any) => ({
                Rate: item.name,
                'Output Tax (₹)': item.outputTax ?? item.value ?? 0,
                'Input Tax (₹)': item.inputTax ?? 0,
                'Net Payable (₹)': Math.max(0, (item.outputTax ?? item.value ?? 0) - (item.inputTax ?? 0)),
            }));
            filename = 'GST_Summary';
        } else if (activeTab === 'dashboard' && dashboardData) {
            rows = [
                { Metric: 'Total Sales', 'Value (₹)': dashboardData.totalSales },
                { Metric: 'Total Received', 'Value (₹)': dashboardData.totalPaid },
                { Metric: 'Net Outstanding', 'Value (₹)': dashboardData.totalOutstanding },
            ];
            filename = 'Dashboard_Summary';
        } else if (activeTab === 'profit-loss' && plData) {
            rows = [
                { Metric: 'Revenue', 'Value (₹)': plData.revenue },
                { Metric: 'Purchase Expense', 'Value (₹)': plData.purchaseExpenses },
                { Metric: 'Operating Expense', 'Value (₹)': plData.operatingExpenses },
                { Metric: 'Net Profit', 'Value (₹)': plData.netProfit },
                { Metric: 'Net Margin %', 'Value (₹)': plData.netMargin },
            ];
            filename = 'Profit_Loss';
        } else if (activeTab === 'gstr-1' && gstr1Data) {
            const b2bRows = (gstr1Data.b2bTable || []).map((r: any) => ({
                Type: 'B2B',
                'Recipient GSTIN': r.ctin,
                'Invoice No': r.inum,
                Date: r.idt,
                'Taxable Value': r.txval,
                IGST: r.iamt,
                CGST: r.camt,
                SGST: r.samt,
            }));
            const b2clRows = (gstr1Data.b2clTable || []).map((r: any) => ({
                Type: 'B2CL',
                'Recipient GSTIN': 'URP',
                'Invoice No': r.inum,
                Date: r.idt,
                'Taxable Value': r.txval,
                IGST: r.iamt,
                CGST: 0,
                SGST: 0,
            }));
            const b2csRows = (gstr1Data.b2csTable || []).map((r: any) => ({
                Type: 'B2CS',
                'Recipient GSTIN': 'URP',
                'Invoice No': 'AGGREGATED',
                Date: '-',
                'Taxable Value': r.txval,
                IGST: r.iamt,
                CGST: r.camt,
                SGST: r.samt,
            }));
            rows = [...b2bRows, ...b2clRows, ...b2csRows];
            filename = 'GSTR1_Full_Report';
        } else if (activeTab === 'gstr-9' && gstr9Data) {
            const outward = [
                { Section: 'OUTWARD: B2B Supplies', Value: gstr9Data.outwardSupplies?.b2b || 0 },
                { Section: 'OUTWARD: B2C Supplies', Value: gstr9Data.outwardSupplies?.b2c || 0 },
                { Section: 'OUTWARD: Nil Rated/Exempted', Value: gstr9Data.outwardSupplies?.nilRated || 0 },
                { Section: 'OUTWARD: Total Annual Turnover', Value: gstr9Data.outwardSupplies?.totalTurnover || 0 },
            ];
            const inward = [
                { Section: 'INWARD: B2B Inward (ITC)', Value: gstr9Data.itcClaimed?.b2b || 0 },
                { Section: 'INWARD: Import of Goods', Value: gstr9Data.itcClaimed?.imports || 0 },
                { Section: 'INWARD: Total ITC Claimed', Value: gstr9Data.itcClaimed?.total || 0 },
            ];
            const tax = [
                { Section: 'TAX: IGST Payable', Value: gstr9Data.taxPayable?.igst || 0 },
                { Section: 'TAX: CGST Payable', Value: gstr9Data.taxPayable?.cgst || 0 },
                { Section: 'TAX: SGST Payable', Value: gstr9Data.taxPayable?.sgst || 0 },
            ];
            rows = [...outward, ...inward, ...tax];
            filename = 'GSTR9_Annual_Full_Report';
        }

        if (rows.length === 0) {
            appNotify('No data to export for this view.', 'info');
            return;
        }

        const headers = Object.keys(rows[0]);
        const csvLines = [
            headers.join(','),
            ...rows.map(row =>
                headers.map(h => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(',')
            ),
        ];
        const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${filename}_${dateRange.start || 'all'}_to_${dateRange.end || 'today'}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        appNotify('Report exported as CSV.', 'success');
    };

    const handleGstAuditExport = async () => {
        try {
            if (gstExportMode === 'custom' && (!gstStartDate || !gstEndDate)) {
                appNotify('Please select both start and end date for custom range.', 'error');
                return;
            }
            setIsExportingGst(true);
            const token = getToken();
            const query = new URLSearchParams();
            if (gstExportMode === 'monthly') {
                query.append('month', gstExportMonth.toString());
                query.append('year', gstExportYear.toString());
            } else {
                query.append('startDate', gstStartDate);
                query.append('endDate', gstEndDate);
            }
            const res = await fetch(`${API_URL}/reports/gst-export?${query.toString()}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error((err as any).message || 'Failed to export GST Audit data');
            }
            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = gstExportMode === 'monthly'
                ? `GST_Audit_${gstExportMonth}_${gstExportYear}.xlsx`
                : `GST_Audit_${gstStartDate}_to_${gstEndDate}.xlsx`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
            setShowGstExportModal(false);
            appNotify('GST Audit Package downloaded successfully.', 'success');
        } catch (err: any) {
            appNotify(err.message || 'Export failed. Please retry.', 'error');
        } finally {
            setIsExportingGst(false);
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
        <div className="flex flex-col h-full animate-fade-in relative z-10 w-full overflow-hidden pb-12 bg-surface">
            <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-md border-b border-border px-8 py-5 flex items-center justify-between">
                <div>
                    <h1 className="text-lg font-bold text-[var(--text-primary)] tracking-tight">Financial Reports</h1>
                    <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-caption font-bold text-primary uppercase tracking-wider bg-primary/10 px-2 py-0.5 rounded-xl">Analytics</span>
                        <div className="h-1 w-1 rounded-full bg-emerald-500 animate-pulse" />
                        <span className="text-caption font-black text-success uppercase tracking-widest">Real-time Data Active</span>
                    </div>
                </div>
                
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2 bg-surface p-1.5 rounded-xl border border-border shadow-inner">
                        <select
                            defaultValue="CUSTOM"
                            className="bg-transparent border-none text-[10px] font-bold uppercase tracking-[0.12em] px-4 focus:ring-0 outline-none cursor-pointer"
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
                            <option value="CUSTOM">Custom Interval</option>
                            <option value="TODAY">Today Only</option>
                            <option value="ONE_WEEK">Last 7 Days</option>
                            <option value="LAST_WEEK">Last Week</option>
                        </select>
                        <div className="w-[1px] h-4 bg-slate-200 mx-1" />
                        <div className="flex items-center gap-1 px-3">
                             <input
                                type="date"
                                value={dateRange.start || ''}
                                className="bg-transparent border-none text-caption font-bold uppercase focus:ring-0 outline-none w-[160px] cursor-pointer"
                                onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                            />
                            <span className="text-caption opacity-20 font-black">→</span>
                            <input
                                type="date"
                                value={dateRange.end || ''}
                                className="bg-transparent border-none text-caption font-bold uppercase focus:ring-0 outline-none w-[160px] cursor-pointer"
                                onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                            />
                        </div>
                    </div>

                    <button
                        onClick={handlePlainExport}
                        className="h-[42px] px-6 bg-background border border-border rounded-xl text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] hover:bg-surface active:scale-95 transition-all flex items-center justify-center gap-2 shadow-sm"
                    >
                        <Upload size={14} /> Export CSV
                    </button>

                    {activeTab === 'gst' && (
                        <button
                            onClick={() => setShowGstExportModal(true)}
                            className="h-[42px] px-6 bg-primary text-white border-none rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm hover:opacity-90 active:scale-95 transition-all flex items-center justify-center gap-2"
                        >
                            <FileSpreadsheet size={14} /> Audit Package
                        </button>
                    )}
                </div>
            </header>

            {/* Tabs - Scrollable on mobile */}
            <div className="px-8 mt-6">
                <div className="flex bg-[var(--bg-secondary)] border border-[var(--card-border)] rounded-lg p-1 gap-1 overflow-x-auto no-scrollbar shadow-xl shadow-black/[0.02]">
                    {[
                        'dashboard',
                        'sales',
                        'outstanding',
                        'ageing-summary',
                        ...(isNonGstMode ? [] : ['gst', 'gstr-1', 'gstr-9', 'hsn-summary']),
                        ...(canUseAdvancedReports ? ['profit-loss'] : []),
                    ].map(tab => (
                        <button
                            key={tab}
                            onClick={() => setActiveTab(tab)}
                            className={`whitespace-nowrap px-4 py-2 text-[10px] font-bold uppercase tracking-[0.12em] rounded-xl transition-all flex items-center gap-2 ${activeTab === tab 
                                ? 'bg-primary text-white shadow-xl shadow-[var(--primary)]/20' 
                                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-surface'}`}
                        >
                            {tab.replace('-', ' ')}
                        </button>
                    ))}
                </div>
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-auto animate-fade-in">
                {loading && (
                    <div className="flex items-center justify-center p-6">
                        <div className="animate-spin rounded-xl h-12 w-12 border-b-2 border-indigo-600"></div>
                    </div>
                )}

                {!loading && activeTab === 'dashboard' && (
                    <div className="px-8 mt-8 space-y-8">
                        {!dashboardData ? (
                            <div className="bg-background rounded-xl p-6 border border-border shadow-xl shadow-black/[0.02] flex items-center justify-center">
                                <EmptyState title="No Data Found" message="Try changing the date range." />
                            </div>
                        ) : (
                            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                                <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02] transition-all hover:shadow-indigo-500/5">
                                    <PremiumKpiCard
                                        label="Total Gross Sales"
                                        value={fmt(dashboardData.totalSales)}
                                        meta={`${dashboardData.invoiceCount} Generated Invoices`}
                                        tone="gradient"
                                        icon={<TrendingUp size={24} className="text-indigo-500" />}
                                    />
                                </div>
                                <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02] transition-all hover:shadow-emerald-500/5">
                                    <PremiumKpiCard
                                        label="Revenue Collected"
                                        value={fmt(dashboardData.totalPaid)}
                                        meta="Bank & Cash Inflow"
                                        tone="emerald"
                                        icon={<CheckCircle2 size={24} className="text-emerald-500" />}
                                    />
                                </div>
                                <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02] transition-all hover:shadow-amber-500/5">
                                    <PremiumKpiCard
                                        label="Net Outstanding"
                                        value={fmt(dashboardData.totalOutstanding)}
                                        meta="After Advance Adjustment"
                                        tone="danger"
                                        icon={<TrendingDown size={24} className="text-amber-500" />}
                                    />
                                </div>
                            </section>
                        )}
                    </div>
                )}

                {!loading && activeTab === 'sales' && (
                    <div className="px-8 mt-8 space-y-8">
                        <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                            <div className="p-5 border-b border-border flex justify-between items-center bg-surface/50">
                                <div>
                                    <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase">Sales Register</h3>
                                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-[var(--text-muted)])] mt-1">Detailed Outward Supplies Breakdown</p>
                                </div>
                                <select
                                    className="bg-background border border-border text-[10px] font-bold uppercase tracking-[0.12em] rounded-xl h-[42px] px-5 focus:outline-none focus:ring-4 focus:ring-primary/5 focus:border-primary transition-all"
                                    value={filterTaxMode}
                                    onChange={(e) => setFilterTaxMode(e.target.value as any)}
                                >
                                    <option value="ALL">All Tax Regimes</option>
                                    <option value="GST">GST Only</option>
                                    <option value="NON_GST">Non-GST Only</option>
                                </select>
                            </div>
                            
                            <div className="overflow-x-auto min-h-[400px]">
                                {salesData.length === 0 ? (
                                    <div className="p-6 flex justify-center"><EmptyState title="No Sales Found" message="Try searching with a wider date range." /></div>
                                ) : (
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="border-b border-border bg-surface/30">
                                                <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Date</th>
                                                <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Invoice #</th>
                                                <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Customer</th>
                                                <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Status</th>
                                                <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right">Tax Mode</th>
                                                <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right">Gross Amount</th>
                                                <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right font-black">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {salesData.map((r, i) => (
                                                <tr key={i} className="group border-b border-border last:border-0 hover:bg-surface transition-all">
                                                    <td className="p-5 text-sm font-bold text-[var(--text-muted)] font-mono">{new Date(r.date).toLocaleDateString('en-IN')}</td>
                                                    <td className="p-5 text-sm font-black text-[var(--text-primary)] font-mono">{r.number}</td>
                                                    <td className="p-5 text-sm font-bold text-[var(--text-primary)]">{r.customer}</td>
                                                    <td className="p-5">
                                                        <span className={`px-3 py-1 rounded-xl text-caption font-black tracking-widest uppercase ${
                                                            r.status === 'PAID' ? 'bg-emerald-500/10 text-success' : 
                                                            r.status === 'PARTIAL' ? 'bg-amber-500/10 text-amber-600' : 'bg-slate-100 text-[var(--text-muted)]'
                                                        }`}>
                                                            {r.status}
                                                        </span>
                                                    </td>
                                                    <td className="p-5 text-right">
                                                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-[0.12em] border ${
                                                            r.taxMode === 'NON_GST' ? 'border-amber-500/30 text-amber-600' : 'border-blue-500/30 text-primary'
                                                        }`}>
                                                            {r.taxMode || 'GST'}
                                                        </span>
                                                    </td>
                                                    <td className="p-5 text-right font-black text-[var(--text-primary)] font-mono">{fmt(getSalesInvoiceAmount(r))}</td>
                                                    <td className="p-5 text-right">
                                                        <button
                                                            onClick={() => handleViewInvoice(r.id)}
                                                            className="px-4 py-1.5 border border-border rounded-xl text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] hover:bg-success/10 hover:text-success hover:border-emerald-200 transition-all flex items-center gap-2 ml-auto"
                                                        >
                                                            <Eye size={14} /> Quick View
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {!loading && activeTab === 'outstanding' && (
                    <div className="px-8 mt-8 space-y-8">
                        <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                            <div className="p-5 border-b border-border flex justify-between items-center bg-surface/50">
                                <div>
                                    <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase">Outstanding Balances</h3>
                                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-[var(--text-muted)])] mt-1">Total pending receivables from customers</p>
                                </div>
                                <div className="text-right">
                                    <span className="text-caption font-black text-[var(--text-muted)] uppercase tracking-widest block mb-1">Total Receivables</span>
                                    <span className="text-xl font-black text-rose-600 tracking-tighter">{fmt(outstandingData.reduce((sum, row) => sum + getNetPayable(row), 0))}</span>
                                </div>
                            </div>
                            
                            <div className="overflow-x-auto min-h-[400px]">
                                {outstandingData.length === 0 ? (
                                    <div className="p-6 flex justify-center"><EmptyState title="All Clear" message="No pending amounts found for this period." /></div>
                                ) : (
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="border-b border-border bg-surface/30">
                                                <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Customer Name</th>
                                                <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Contact</th>
                                                <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Invoices</th>
                                                <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right">Net Collection</th>
                                                <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right font-black">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {outstandingData.map((r, i) => (
                                                <tr key={i} className="group border-b border-border last:border-0 hover:bg-surface transition-all">
                                                    <td className="p-5 text-sm font-black text-[var(--text-primary)]">{r.name}</td>
                                                    <td className="p-5 text-sm font-bold text-[var(--text-muted)] font-mono">{r.phone}</td>
                                                    <td className="p-5 text-sm font-bold text-[var(--text-primary)]">{r.invoices?.length || 0} Records</td>
                                                    <td className="p-5 text-right">
                                                        <div className="font-black text-rose-600 font-mono">{fmt(getNetPayable(r))}</div>
                                                        <div className="text-caption font-black text-success uppercase tracking-widest">Applied: {fmt(getCreditsApplied(r))}</div>
                                                    </td>
                                                    <td className="p-5 text-right">
                                                        <button
                                                            onClick={() => handleOutstandingReminder(r)}
                                                            className="h-[42px] px-5 bg-primary text-white text-[10px] font-bold uppercase tracking-[0.12em] rounded-xl shadow-lg shadow-[var(--primary)]/10 hover:scale-105 transition-all"
                                                        >
                                                            Send Reminder
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {!loading && activeTab === 'gst' && (
                    <div className="px-8 mt-8 space-y-8">
                        {!gstData ? (
                            <div className="p-6 bg-background rounded-xl border border-border flex justify-center shadow-xl shadow-black/[0.02]">
                                <EmptyState title="No GST Data" message="No taxable transactions found for the selected period." />
                            </div>
                        ) : (
                            <>
                                <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                                    <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02] transition-all hover:shadow-indigo-500/5">
                                        <PremiumKpiCard
                                            label="Output Liability"
                                            value={fmt(toNumber(gstData.totalOutputTax || 0))}
                                            meta="Tax collected on Sales"
                                            tone="gradient"
                                            icon={<TrendingUp size={24} className="text-indigo-500" />}
                                        />
                                    </div>
                                    <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02] transition-all hover:shadow-emerald-500/5">
                                        <PremiumKpiCard
                                            label="Input Tax Credit"
                                            value={fmt(toNumber(gstData.totalInputTax || 0))}
                                            meta="Eligible Purchase ITC"
                                            tone="emerald"
                                            icon={<CheckCircle2 size={24} className="text-emerald-500" />}
                                        />
                                    </div>
                                    <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02] transition-all hover:shadow-amber-500/5">
                                        <PremiumKpiCard
                                            label="Net Tax Payable"
                                            value={fmt(Math.max(0, Number(gstData.totalOutputTax || 0) - Number(gstData.totalInputTax || 0)))}
                                            meta="Output Liability - ITC"
                                            tone="danger"
                                            icon={<TrendingDown size={24} className="text-amber-500" />}
                                        />
                                    </div>
                                </section>

                                <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                                    <div className="p-5 border-b border-border flex justify-between items-center bg-surface/50">
                                        <div>
                                            <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase">Rate-wise Breakdown</h3>
                                            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-[var(--text-muted)])] mt-1">Detailed GST composition by Tax Slab</p>
                                        </div>
                                    </div>
                                    <div className="overflow-x-auto">
                                        {(gstData.breakdown || []).length === 0 ? (
                                            <div className="p-6 flex justify-center"><EmptyState title="No Records" message="Rate-wise data unavailable." /></div>
                                        ) : (
                                            <table className="w-full text-left border-collapse">
                                                <thead>
                                                    <tr className="border-b border-border bg-surface/30">
                                                        <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Tax Slab</th>
                                                        <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right">Output Tax</th>
                                                        <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right">Input Tax</th>
                                                        <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right">Net Payable</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {(gstData.breakdown || []).map((item: any, i: number) => (
                                                        <tr key={i} className="group border-b border-border last:border-0 hover:bg-surface transition-all">
                                                            <td className="p-5 text-sm font-black text-[var(--text-primary)]">{item.name}</td>
                                                            <td className="p-5 text-sm font-bold text-[var(--text-muted)] text-right font-mono">{fmt(Number(item.outputTax ?? item.value ?? 0))}</td>
                                                            <td className="p-5 text-sm font-bold text-[var(--text-muted)] text-right font-mono">{fmt(Number(item.inputTax ?? 0))}</td>
                                                            <td className="p-5 text-sm font-black text-[var(--text-primary)] text-right font-mono">{fmt(Math.max(0, (item.outputTax ?? item.value ?? 0) - (item.inputTax ?? 0)))}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        )}
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                )}

                        {/* GST Audit Export Modal */}
                        {showGstExportModal && (
                            <PortalModal isOpen={showGstExportModal} onClose={() => setShowGstExportModal(false)}>
                                <div className="bg-background rounded-xl border border-border shadow-2xl shadow-black/10 overflow-hidden w-full max-w-md animate-scale-in">
                                    {/* Header */}
                                    <div className="p-5 border-b border-slate-100 bg-surface/50 flex justify-between items-center">
                                        <div>
                                            <h2 className="text-sm font-black text-[var(--text-primary)] uppercase tracking-[0.2em]">Institutional Export</h2>
                                            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-[var(--text-muted)])] mt-1.5 flex items-center gap-2">
                                                <ShieldCheck size={12} className="text-emerald-500" /> GST Audit Synthesis Engine
                                            </p>
                                        </div>
                                        <button onClick={() => setShowGstExportModal(false)} className="p-2 rounded-xl hover:bg-background hover:shadow-sm text-[var(--text-muted)] hover:text-rose-500 transition-all">
                                            <X size={20} />
                                        </button>
                                    </div>

                                    <div className="p-5 space-y-8">
                                        {/* Pack Content Info */}
                                        <div className="p-5 bg-surface rounded-xl border border-slate-100 flex items-start gap-4">
                                            <div className="p-3 bg-background rounded-xl shadow-sm border border-border/50 text-indigo-600">
                                                <FileSpreadsheet size={18} />
                                            </div>
                                            <div>
                                                <span className="text-caption font-black text-[var(--text-muted)] uppercase tracking-widest block mb-1">Package Payload</span>
                                                <p className="text-caption font-bold text-[var(--text-primary)] uppercase leading-relaxed tracking-tight">
                                                    9 Specialized Sheets: Sales · Purchases · ITC · RCM · Reverse Ledger · Reconciliation
                                                </p>
                                            </div>
                                        </div>

                                        {/* Selection HUD */}
                                        <div className="space-y-6">
                                            <div className="flex bg-slate-100 p-1.5 rounded-xl border border-border shadow-inner">
                                                {(['monthly', 'custom'] as const).map(mode => (
                                                    <button
                                                        key={mode}
                                                        onClick={() => setGstExportMode(mode)}
                                                        className={`flex-1 py-3 rounded-xl text-[10px] font-bold uppercase tracking-[0.12em] transition-all duration-300 ${
                                                            gstExportMode === mode 
                                                                ? 'bg-slate-900 text-white shadow-lg shadow-black/20' 
                                                                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                                                        }`}
                                                    >
                                                        {mode === 'monthly' ? 'Interval: Phase' : 'Interval: Custom'}
                                                    </button>
                                                ))}
                                            </div>

                                            {gstExportMode === 'monthly' ? (
                                                <div className="grid grid-cols-2 gap-4">
                                                    <div className="space-y-2">
                                                        <label className="text-caption font-black text-[var(--text-muted)] uppercase tracking-widest ml-4">Phase (Month)</label>
                                                        <div className="relative group">
                                                            <select
                                                                value={gstExportMonth}
                                                                onChange={e => setGstExportMonth(Number(e.target.value))}
                                                                className="w-full bg-surface border border-border rounded-xl pl-5 pr-10 py-3 text-caption font-black uppercase appearance-none focus:ring-4 focus:ring-slate-500/5 outline-none transition-all group-hover:border-border-hover"
                                                            >
                                                                {['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].map((m, i) => (
                                                                    <option key={m} value={i + 1}>{m}</option>
                                                                ))}
                                                            </select>
                                                            <TrendingUp size={14} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-300 pointer-events-none" />
                                                        </div>
                                                    </div>
                                                    <div className="space-y-2">
                                                        <label className="text-caption font-black text-[var(--text-muted)] uppercase tracking-widest ml-4">Period (Year)</label>
                                                        <div className="relative group">
                                                            <select
                                                                value={gstExportYear}
                                                                onChange={e => setGstExportYear(Number(e.target.value))}
                                                                className="w-full bg-surface border border-border rounded-xl pl-5 pr-10 py-3 text-caption font-black uppercase appearance-none focus:ring-4 focus:ring-slate-500/5 outline-none transition-all group-hover:border-border-hover"
                                                            >
                                                                {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i).map(y => (
                                                                    <option key={y} value={y}>{y}</option>
                                                                ))}
                                                            </select>
                                                            <Activity size={14} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-300 pointer-events-none" />
                                                        </div>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="grid grid-cols-2 gap-4">
                                                    <div className="space-y-2">
                                                        <label className="text-caption font-black text-[var(--text-muted)] uppercase tracking-widest ml-4">Origin Date</label>
                                                        <input 
                                                            type="date" 
                                                            value={gstStartDate} 
                                                            onChange={e => setGstStartDate(e.target.value)}
                                                            className="w-full bg-surface border border-border rounded-xl h-[42px] px-5 text-caption font-black uppercase focus:ring-4 focus:ring-slate-500/5 outline-none transition-all hover:border-border-hover"
                                                        />
                                                    </div>
                                                    <div className="space-y-2">
                                                        <label className="text-caption font-black text-[var(--text-muted)] uppercase tracking-widest ml-4">Target Date</label>
                                                        <input 
                                                            type="date" 
                                                            value={gstEndDate} 
                                                            onChange={e => setGstEndDate(e.target.value)}
                                                            className="w-full bg-surface border border-border rounded-xl h-[42px] px-5 text-caption font-black uppercase focus:ring-4 focus:ring-slate-500/5 outline-none transition-all hover:border-border-hover"
                                                        />
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        <Button
                                            variant="fresh"
                                            className="w-full h-14 rounded-xl shadow-xl shadow-emerald-500/20 text-caption font-black uppercase tracking-[0.3em] flex items-center justify-center gap-3"
                                            onClick={handleGstAuditExport}
                                            disabled={isExportingGst}
                                            leftIcon={isExportingGst ? <Activity className="animate-spin" size={16} /> : <FileSpreadsheet size={16} />}
                                        >
                                            {isExportingGst ? 'Synthesizing...' : 'Generate Audit Package'}
                                        </Button>
                                    </div>
                                </div>
                            </PortalModal>
                        )}
                          {!loading && activeTab === 'profit-loss' && (
                    <div className="px-8 mt-8 space-y-8">
                        {!plData ? (
                            <div className="p-6 bg-background rounded-xl border border-border flex justify-center shadow-xl shadow-black/[0.02]">
                                <EmptyState title="No Financial Data" message="Not enough data to calculate P&L snapshot." />
                            </div>
                        ) : (
                            <>
                                <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                                    <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                                        <PremiumKpiCard label="Revenue" value={fmt(Number(plData.revenue || 0))} meta="Gross Operating Income" tone="gradient" icon={<TrendingUp size={24} className="text-indigo-500" />} />
                                    </div>
                                    <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                                        <PremiumKpiCard label="Purchase Costs" value={fmt(Number(plData.purchaseExpenses || 0))} meta="Cost of Goods Sold" tone="neutral" icon={<FileSpreadsheet size={24} className="text-[var(--text-muted)]" />} />
                                    </div>
                                    <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                                        <PremiumKpiCard label="Operating Exp" value={fmt(Number(plData.operatingExpenses || 0))} meta="Indirect / Admin Costs" tone="neutral" icon={<X size={24} className="text-rose-500" />} />
                                    </div>
                                    <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                                        <PremiumKpiCard 
                                            label="Net Profit" 
                                            value={fmt(Number(plData.netProfit || 0))} 
                                            meta={`${Number(plData.netMargin || 0).toFixed(1)}% Net Margin`} 
                                            tone={Number(plData.netProfit || 0) >= 0 ? "emerald" : "danger"} 
                                            icon={Number(plData.netProfit || 0) >= 0 ? <TrendingUp size={24} className="text-emerald-500" /> : <TrendingDown size={24} className="text-rose-500" />} 
                                        />
                                    </div>
                                </section>

                                <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                                    <div className="p-5 border-b border-border flex justify-between items-center bg-surface/50">
                                        <div>
                                            <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase">P&L Detailed Breakdown</h3>
                                            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-[var(--text-muted)])] mt-1">Income statement for the selected period</p>
                                        </div>
                                    </div>
                                    <div className="p-5 space-y-6">
                                        <div className="flex items-center justify-between">
                                            <span className="text-caption font-black text-[var(--text-muted)] uppercase tracking-widest">Total Operating Revenue</span>
                                            <span className="text-lg font-black text-[var(--text-primary)] font-mono">{fmt(Number(plData.revenue || 0))}</span>
                                        </div>
                                        <div className="flex items-center justify-between">
                                            <span className="text-caption font-black text-[var(--text-muted)] uppercase tracking-widest">Less: Purchase Inventory Costs</span>
                                            <span className="text-lg font-bold text-rose-600 font-mono">- {fmt(Number(plData.purchaseExpenses || 0))}</span>
                                        </div>
                                        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                                            <span className="text-caption font-black text-[var(--text-muted)] uppercase tracking-widest">Less: Administrative & Indirect Expenses</span>
                                            <span className="text-lg font-bold text-rose-600 font-mono">- {fmt(Number(plData.operatingExpenses || 0))}</span>
                                        </div>
                                        <div className="flex items-center justify-between pt-2">
                                            <span className="text-caption font-black text-[var(--text-primary)] uppercase tracking-widest">Total Combined Expenses</span>
                                            <span className="text-lg font-black text-[var(--text-primary)] font-mono">{fmt(Number(plData.expenses || 0))}</span>
                                        </div>
                                        <div className="flex items-center justify-between bg-surface p-5 rounded-xl mt-4 shadow-inner">
                                            <div>
                                                <span className="text-caption font-black text-[var(--text-primary)] uppercase tracking-[0.2em] block mb-1">Bottom Line Net Profit</span>
                                                <span className="text-3xl font-black tracking-tighter" style={{ color: Number(plData.netProfit || 0) >= 0 ? '#10B981' : '#EF4444' }}>
                                                    {fmt(Number(plData.netProfit || 0))}
                                                </span>
                                            </div>
                                            <div className="text-right">
                                                <span className="text-caption font-black text-[var(--text-muted)] uppercase tracking-widest block mb-1">Net Margin %</span>
                                                <span className={`text-xl font-black ${Number(plData.netMargin || 0) >= 0 ? 'text-success' : 'text-rose-600'} flex items-center gap-2 justify-end`}>
                                                    {Number(plData.netMargin || 0) >= 0 ? <TrendingUp size={20} /> : <TrendingDown size={20} />}
                                                    {Number(plData.netMargin || 0).toFixed(2)}%
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                )}

                {!loading && activeTab === 'gstr-1' && !isNonGstMode && <Gstr1Tab reportData={gstr1Data} loading={loading} />}

                {!loading && activeTab === 'gstr-9' && !isNonGstMode && <Gstr9Tab reportData={gstr9Data} loading={loading} />}

                {!loading && activeTab === 'hsn-summary' && !isNonGstMode && <HsnSummaryTab reportData={hsnData} loading={loading} />}

                {!loading && activeTab === 'ageing-summary' && <AgeingSummaryTab reportData={ageingData} loading={loading} />}


                {!loading && activeTab === 'chart-of-accounts' && (
                    <div className="px-8 mt-8 space-y-8">
                        <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                            <div className="p-5 border-b border-border flex justify-between items-center bg-surface/50">
                                <div>
                                    <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase">Chart of Accounts</h3>
                                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-[var(--text-muted)])] mt-1">Master list of all ledger accounts</p>
                                </div>
                                <span className="h-[42px] px-4 bg-slate-100 rounded-xl text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">{accountsData.length} Active Accounts</span>
                            </div>
                            
                            <div className="overflow-x-auto min-h-[400px]">
                                {accountsData.length === 0 ? (
                                    <div className="p-6 flex justify-center"><EmptyState title="No Accounts" message="Create chart of accounts to start." /></div>
                                ) : (
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="border-b border-border bg-surface/30">
                                                <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Code</th>
                                                <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Account Name</th>
                                                <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Type</th>
                                                <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Category</th>
                                                <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right">Flags</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {accountsData.map((r, i) => (
                                                <tr key={i} className="group border-b border-border last:border-0 hover:bg-surface transition-all">
                                                    <td className="p-5 text-sm font-black text-indigo-600 font-mono tracking-tight">{r.code}</td>
                                                    <td className="p-5 text-sm font-black text-[var(--text-primary)]">{r.name}</td>
                                                    <td className="p-5">
                                                        <span className="px-3 py-1 bg-slate-100 rounded-xl text-caption font-black tracking-widest uppercase text-[var(--text-muted)]">{r.type}</span>
                                                    </td>
                                                    <td className="p-5 text-sm font-bold text-[var(--text-muted)]">{r.category}</td>
                                                    <td className="p-5 text-right">
                                                        <div className="flex justify-end gap-2">
                                                            {r.isSystem && <span className="px-2 py-0.5 bg-rose-50 text-rose-600 text-[8px] font-black uppercase rounded">System</span>}
                                                            {r.isBankAccount && <span className="px-2 py-0.5 bg-success/10 text-success text-[8px] font-black uppercase rounded">Bank</span>}
                                                            {r.isCashAccount && <span className="px-2 py-0.5 bg-amber-50 text-amber-600 text-[8px] font-black uppercase rounded">Cash</span>}
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {!loading && activeTab === 'journal-entries' && (
                    <div className="px-8 mt-8 space-y-8">
                        <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                            <div className="p-5 border-b border-border flex justify-between items-center bg-surface/50">
                                <div>
                                    <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase">Journal Register</h3>
                                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-[var(--text-muted)])] mt-1">Audit log of all double-entry transactions</p>
                                </div>
                            </div>
                            
                            <div className="overflow-x-auto min-h-[400px]">
                                {journalData.length === 0 ? (
                                    <div className="p-6 flex justify-center"><EmptyState title="No Journals" message="No vouchers posted for this period." /></div>
                                ) : (
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="border-b border-border bg-surface/30">
                                                <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Date</th>
                                                <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Voucher #</th>
                                                <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Source</th>
                                                <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Narration</th>
                                                <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right">Debit</th>
                                                <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right">Credit</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {journalData.map((r, i) => (
                                                <tr key={i} className="group border-b border-border last:border-0 hover:bg-surface transition-all">
                                                    <td className="p-5 text-sm font-bold text-[var(--text-muted)] font-mono">{new Date(r.date).toLocaleDateString()}</td>
                                                    <td className="p-5 text-sm font-black text-indigo-600 font-mono tracking-tight">{r.voucherNo}</td>
                                                    <td className="p-5 text-sm font-black text-[var(--text-primary)] uppercase tracking-widest text-caption">{r.sourceType}</td>
                                                    <td className="p-5 text-sm font-bold text-[var(--text-muted)] max-w-xs truncate">{r.narration}</td>
                                                    <td className="p-5 text-right font-black text-success font-mono">{fmt((r.lines || []).reduce((sum: number, line: any) => sum + Number(line.debit || 0), 0))}</td>
                                                    <td className="p-5 text-right font-black text-rose-600 font-mono">{fmt((r.lines || []).reduce((sum: number, line: any) => sum + Number(line.credit || 0), 0))}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {!loading && activeTab === 'general-ledger' && (
                    <div className="px-8 mt-8 space-y-8">
                        <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02] flex items-center justify-between">
                            <div className="flex items-center gap-5">
                                <div className="p-4 bg-indigo-50 rounded-xl">
                                    <FileSpreadsheet size={24} className="text-indigo-500" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase">General Ledger Explorer</h3>
                                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-[var(--text-muted)])] mt-1">Transaction history per account</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-[var(--text-muted)])]">Select Ledger</label>
                                <select
                                    value={selectedLedgerAccountId}
                                    onChange={(e) => setSelectedLedgerAccountId(e.target.value)}
                                    className="bg-surface border border-border rounded-xl h-[42px] px-4.5 text-caption font-black text-[var(--text-primary)] focus:ring-4 focus:ring-indigo-500/5 outline-none transition-all cursor-pointer min-w-[240px]"
                                >
                                    <option value="">-- Choose Account --</option>
                                    {accountsData.map((account) => (
                                        <option key={account.id} value={account.id}>
                                            {account.code} · {account.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {!generalLedgerData ? (
                            <div className="p-6 bg-background rounded-xl border border-border flex justify-center shadow-xl shadow-black/[0.02]">
                                <EmptyState title="Account Required" message="Select a ledger from the dropdown above to view entries." />
                            </div>
                        ) : (
                            <>
                                <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
                                    <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                                        <PremiumKpiCard label="Opening Balance" value={fmt(Number(generalLedgerData.openingBalance || 0))} meta="B/F Balance" tone="neutral" icon={<ShieldCheck size={24} className="text-[var(--text-muted)]" />} />
                                    </div>
                                    <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                                        <PremiumKpiCard label="Total Inflow" value={fmt(Number(generalLedgerData.totalDebit || 0))} meta="Debit Transactions" tone="emerald" icon={<TrendingUp size={24} className="text-emerald-500" />} />
                                    </div>
                                    <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                                        <PremiumKpiCard label="Total Outflow" value={fmt(Number(generalLedgerData.totalCredit || 0))} meta="Credit Transactions" tone="danger" icon={<TrendingDown size={24} className="text-rose-500" />} />
                                    </div>
                                </section>

                                <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                                    <div className="p-5 border-b border-border flex justify-between items-center bg-surface/50">
                                        <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase">Ledger Entries</h3>
                                        <div className="text-right">
                                            <span className="text-caption font-black text-[var(--text-muted)] uppercase tracking-widest block mb-1">Closing Balance</span>
                                            <span className="text-xl font-black text-indigo-600 tracking-tighter">{fmt(Number(generalLedgerData.closingBalance ?? (Number(generalLedgerData.openingBalance || 0) + Number(generalLedgerData.totalDebit || 0) - Number(generalLedgerData.totalCredit || 0))))}</span>
                                        </div>
                                    </div>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse">
                                            <thead>
                                                <tr className="border-b border-border bg-surface/30">
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Date</th>
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Voucher</th>
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Narration</th>
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right">Debit</th>
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right">Credit</th>
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right font-black">Running Bal.</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {(generalLedgerData.entries || []).map((r: any, i: number) => (
                                                    <tr key={i} className="group border-b border-border last:border-0 hover:bg-surface transition-all">
                                                        <td className="p-5 text-sm font-bold text-[var(--text-muted)] font-mono">{new Date(r.date).toLocaleDateString()}</td>
                                                        <td className="p-5 text-sm font-black text-indigo-600 font-mono tracking-tight">{r.voucherNo}</td>
                                                        <td className="p-5 text-sm font-bold text-[var(--text-muted)] max-w-xs truncate">{r.narration}</td>
                                                        <td className="p-5 text-right font-bold text-success font-mono">{fmt(Number(r.debit || 0))}</td>
                                                        <td className="p-5 text-right font-bold text-rose-600 font-mono">{fmt(Number(r.credit || 0))}</td>
                                                        <td className="p-5 text-right font-black text-[var(--text-primary)] font-mono">{fmt(Number(r.runningBalance || 0))}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                )}

                {!loading && activeTab === 'trial-balance' && (
                    <div className="px-8 mt-8 space-y-8">
                        {!trialBalanceData ? (
                            <div className="p-6 bg-background rounded-xl border border-border flex justify-center shadow-xl shadow-black/[0.02]">
                                <EmptyState title="No Financial Movement" message="Post journal entries to generate trial balance." />
                            </div>
                        ) : (
                            <>
                                <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                    <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                                        <PremiumKpiCard label="Total Debit" value={fmt(Number(trialBalanceData.totalDebit || 0))} meta="Sum of all debit balances" tone="emerald" icon={<TrendingUp size={24} className="text-emerald-500" />} />
                                    </div>
                                    <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                                        <PremiumKpiCard label="Total Credit" value={fmt(Number(trialBalanceData.totalCredit || 0))} meta="Sum of all credit balances" tone="danger" icon={<TrendingDown size={24} className="text-rose-500" />} />
                                    </div>
                                </section>

                                <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                                    <div className="p-5 border-b border-border flex justify-between items-center bg-surface/50">
                                        <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase">Accounts Summary</h3>
                                        <div className={`flex items-center gap-2 h-[42px] px-4 rounded-xl text-[10px] font-bold uppercase tracking-[0.12em] ${Math.abs(Number(trialBalanceData.totalDebit || 0) - Number(trialBalanceData.totalCredit || 0)) < 0.01 ? 'bg-success/10 text-success' : 'bg-rose-50 text-rose-600'}`}>
                                            {Math.abs(Number(trialBalanceData.totalDebit || 0) - Number(trialBalanceData.totalCredit || 0)) < 0.01 ? '✓ Balanced' : '⚠ Unbalanced'}
                                        </div>
                                    </div>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse">
                                            <thead>
                                                <tr className="border-b border-border bg-surface/30">
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Code</th>
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Account Name</th>
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Type</th>
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right">Debit Balance</th>
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right">Credit Balance</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {(trialBalanceData.rows || []).map((r: any, i: number) => (
                                                    <tr key={i} className="group border-b border-border last:border-0 hover:bg-surface transition-all">
                                                        <td className="p-5 text-sm font-black text-indigo-600 font-mono tracking-tight">{r.code}</td>
                                                        <td className="p-5 text-sm font-black text-[var(--text-primary)]">{r.name}</td>
                                                        <td className="p-5 text-caption font-black text-[var(--text-muted)] uppercase tracking-widest">{r.type}</td>
                                                        <td className="p-5 text-right font-bold text-success font-mono">{Number(r.debit) > 0 ? fmt(r.debit) : '-'}</td>
                                                        <td className="p-5 text-right font-bold text-rose-600 font-mono">{Number(r.credit) > 0 ? fmt(r.credit) : '-'}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                )}

                {!loading && activeTab === 'balance-sheet' && (
                    <div className="px-8 mt-8 space-y-8">
                        {!balanceSheetData ? (
                            <div className="p-6 bg-background rounded-xl border border-border flex justify-center shadow-xl shadow-black/[0.02]">
                                <EmptyState title="No Financial snapshot" message="No posted accounting entries yet." />
                            </div>
                        ) : (
                            <>
                                <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
                                    <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                                        <PremiumKpiCard label="Total Assets" value={fmt(Number(balanceSheetData.totalAssets || 0))} meta="Fixed & Current Assets" tone="emerald" icon={<ShieldCheck size={24} className="text-emerald-500" />} />
                                    </div>
                                    <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                                        <PremiumKpiCard label="Total Liabilities" value={fmt(Number(balanceSheetData.totalLiabilities || 0))} meta="Borrowings & Payables" tone="danger" icon={<TrendingDown size={24} className="text-rose-500" />} />
                                    </div>
                                    <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                                        <PremiumKpiCard label="Total Equity" value={fmt(Number(balanceSheetData.totalEquity || 0))} meta="Capital & Profits" tone="gradient" icon={<TrendingUp size={24} className="text-indigo-500" />} />
                                    </div>
                                </section>

                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                                    {/* Left Side: Assets */}
                                    <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                                        <div className="p-5 border-b border-border bg-success/10/30 flex justify-between items-center">
                                            <h3 className="text-sm font-black text-emerald-700 uppercase tracking-tight">Assets</h3>
                                            <span className="text-lg font-black text-emerald-700 font-mono">{fmt(Number(balanceSheetData.totalAssets || 0))}</span>
                                        </div>
                                        <div className="p-5 space-y-4">
                                            {(balanceSheetData.assets || []).map((row: any) => (
                                                <div key={row.code} className="flex justify-between items-center p-4 rounded-xl hover:bg-surface transition-all group">
                                                    <div>
                                                        <span className="text-caption font-black text-indigo-500 font-mono block uppercase tracking-widest">{row.code}</span>
                                                        <span className="text-sm font-black text-[var(--text-primary)]">{row.name}</span>
                                                    </div>
                                                    <span className="text-sm font-black text-[var(--text-primary)] font-mono">{fmt(Number(row.amount || 0))}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Right Side: Liabilities + Equity */}
                                    <div className="space-y-8">
                                        <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                                            <div className="p-5 border-b border-border bg-rose-50/30 flex justify-between items-center">
                                                <h3 className="text-sm font-black text-rose-700 uppercase tracking-tight">Liabilities</h3>
                                                <span className="text-lg font-black text-rose-700 font-mono">{fmt(Number(balanceSheetData.totalLiabilities || 0))}</span>
                                            </div>
                                            <div className="p-5 space-y-4">
                                                {(balanceSheetData.liabilities || []).map((row: any) => (
                                                    <div key={row.code} className="flex justify-between items-center p-4 rounded-xl hover:bg-surface transition-all group">
                                                        <div>
                                                            <span className="text-caption font-black text-rose-500 font-mono block uppercase tracking-widest">{row.code}</span>
                                                            <span className="text-sm font-black text-[var(--text-primary)]">{row.name}</span>
                                                        </div>
                                                        <span className="text-sm font-black text-[var(--text-primary)] font-mono">{fmt(Number(row.amount || 0))}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                                            <div className="p-5 border-b border-border bg-indigo-50/30 flex justify-between items-center">
                                                <h3 className="text-sm font-black text-indigo-700 uppercase tracking-tight">Equity</h3>
                                                <span className="text-lg font-black text-indigo-700 font-mono">{fmt(Number(balanceSheetData.totalEquity || 0))}</span>
                                            </div>
                                            <div className="p-5 space-y-4">
                                                {(balanceSheetData.equity || []).map((row: any) => (
                                                    <div key={row.code} className="flex justify-between items-center p-4 rounded-xl hover:bg-surface transition-all group">
                                                        <div>
                                                            <span className="text-caption font-black text-indigo-500 font-mono block uppercase tracking-widest">{row.code}</span>
                                                            <span className="text-sm font-black text-[var(--text-primary)]">{row.name}</span>
                                                        </div>
                                                        <span className="text-sm font-black text-[var(--text-primary)] font-mono">{fmt(Number(row.amount || 0))}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                )}

                {!loading && activeTab === 'cash-flow' && (
                    <div className="px-8 mt-8 space-y-8">
                        {!cashFlowData ? (
                            <div className="p-6 bg-background rounded-xl border border-border flex justify-center shadow-xl shadow-black/[0.02]">
                                <EmptyState title="No Cash Movement" message="No cash/bank accounting movement in selected period." />
                            </div>
                        ) : (
                            <>
                                <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
                                    <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                                        <PremiumKpiCard label="Total Inflow" value={fmt(Number(cashFlowData.totalInflow || 0))} meta="Receipts & Credits" tone="emerald" icon={<TrendingUp size={24} className="text-emerald-500" />} />
                                    </div>
                                    <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                                        <PremiumKpiCard label="Total Outflow" value={fmt(Number(cashFlowData.totalOutflow || 0))} meta="Payments & Debits" tone="danger" icon={<TrendingDown size={24} className="text-rose-500" />} />
                                    </div>
                                    <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                                        <PremiumKpiCard label="Net Movement" value={fmt(Number(cashFlowData.netCashFlow || 0))} meta="Surplus / Deficit" tone={Number(cashFlowData.netCashFlow || 0) >= 0 ? "emerald" : "danger"} icon={<Activity size={24} className="text-indigo-500" />} />
                                    </div>
                                </section>

                                <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                                    <div className="p-5 border-b border-border flex justify-between items-center bg-surface/50">
                                        <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase">Account-wise Cash Flow</h3>
                                    </div>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse">
                                            <thead>
                                                <tr className="border-b border-border bg-surface/30">
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Code</th>
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Bank / Cash Account</th>
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right">Inflow</th>
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right">Outflow</th>
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right font-black">Net Change</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {(cashFlowData.byAccount || []).map((r: any, i: number) => (
                                                    <tr key={i} className="group border-b border-border last:border-0 hover:bg-surface transition-all">
                                                        <td className="p-5 text-sm font-black text-indigo-600 font-mono tracking-tight">{r.code}</td>
                                                        <td className="p-5 text-sm font-black text-[var(--text-primary)]">{r.name}</td>
                                                        <td className="p-5 text-right font-bold text-success font-mono">{fmt(Number(r.inflow || 0))}</td>
                                                        <td className="p-5 text-right font-bold text-rose-600 font-mono">{fmt(Number(r.outflow || 0))}</td>
                                                        <td className="p-5 text-right font-black text-[var(--text-primary)] font-mono">{fmt(Number(r.net || 0))}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                )}

                {!loading && activeTab === 'bank-reconciliation' && (
                    <div className="px-8 mt-8 space-y-8">
                        <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02] flex items-center justify-between">
                            <div className="flex items-center gap-5">
                                <div className="p-4 bg-success/10 rounded-xl">
                                    <Activity size={24} className="text-emerald-500" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase">Bank Reconciliation</h3>
                                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-[var(--text-muted)])] mt-1">Verify book balance against statement</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-[var(--text-muted)])]">Bank Account</label>
                                <select
                                    value={selectedBankAccountId}
                                    onChange={(e) => setSelectedBankAccountId(e.target.value)}
                                    className="bg-surface border border-border rounded-xl h-[42px] px-4.5 text-caption font-black text-[var(--text-primary)] focus:ring-4 focus:ring-indigo-500/5 outline-none transition-all cursor-pointer min-w-[240px]"
                                >
                                    <option value="">-- Choose Account --</option>
                                    {accountsData.filter(a => a.isBankAccount || a.isCashAccount).map((account) => (
                                        <option key={account.id} value={account.id}>
                                            {account.code} · {account.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {!bankReconciliationData ? (
                            <div className="p-6 bg-background rounded-xl border border-border flex justify-center shadow-xl shadow-black/[0.02]">
                                <EmptyState title="Selection Required" message="Select a bank account above to view reconciliation data." />
                            </div>
                        ) : (
                            <>
                                <section className="grid grid-cols-1 md:grid-cols-4 gap-5">
                                    <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                                        <PremiumKpiCard label="Statement Net" value={fmt(Number(bankReconciliationData.statement?.net || 0))} meta="As per physical statement" tone="neutral" icon={<FileSpreadsheet size={24} className="text-[var(--text-muted)]" />} />
                                    </div>
                                    <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                                        <PremiumKpiCard label="Books Net" value={fmt(Number(bankReconciliationData.books?.net || 0))} meta="As per accounting books" tone="neutral" icon={<ShieldCheck size={24} className="text-[var(--text-muted)]" />} />
                                    </div>
                                    <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                                        <PremiumKpiCard label="Difference" value={fmt(Number(bankReconciliationData.difference || 0))} meta="Variance to reconcile" tone={Number(bankReconciliationData.difference || 0) === 0 ? "emerald" : "danger"} icon={<Activity size={24} className="text-indigo-500" />} />
                                    </div>
                                    <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                                        <PremiumKpiCard label="Unreconciled" value={String(bankReconciliationData.unreconciledCount || 0)} meta="Pending entries" tone="neutral" icon={<X size={24} className="text-rose-400" />} />
                                    </div>
                                </section>

                                <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                                    <div className="p-5 border-b border-border bg-surface/50">
                                        <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase">Unreconciled Entries</h3>
                                    </div>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse">
                                            <thead>
                                                <tr className="border-b border-border bg-surface/30">
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Date</th>
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Direction</th>
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Reference</th>
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Narration</th>
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right font-black">Amount</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {(bankReconciliationData.unreconciledEntries || []).map((r: any, i: number) => (
                                                    <tr key={i} className="group border-b border-border last:border-0 hover:bg-surface transition-all">
                                                        <td className="p-5 text-sm font-bold text-[var(--text-muted)] font-mono">{new Date(r.txnDate).toLocaleDateString()}</td>
                                                        <td className="p-5">
                                                            <span className={`px-3 py-1 rounded-xl text-caption font-black tracking-widest uppercase ${r.direction === 'IN' ? 'bg-emerald-500/10 text-success' : 'bg-rose-500/10 text-rose-600'}`}>{r.direction}</span>
                                                        </td>
                                                        <td className="p-5 text-sm font-black text-indigo-600 font-mono tracking-tight">{r.reference}</td>
                                                        <td className="p-5 text-sm font-bold text-[var(--text-muted)] max-w-xs truncate">{r.narration}</td>
                                                        <td className="p-5 text-right font-black text-[var(--text-primary)] font-mono">{fmt(Number(r.amount || 0))}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                )}
            </div>

            {/* Invoice Details Modal */}
            <PortalModal isOpen={showInvoiceModal} onClose={() => setShowInvoiceModal(false)}>
                <div className="relative w-full md:max-w-5xl my-auto p-4 sm:p-5">
                    <div className="bg-background rounded-xl shadow-2xl border border-border overflow-hidden flex flex-col max-h-[90vh]">
                        {/* Modal Header */}
                        <div className="px-10 py-8 border-b border-border flex justify-between items-center bg-surface/50">
                            <div>
                                <div className="flex items-center gap-3 mb-1">
                                    <h2 className="font-black text-xl text-[var(--text-primary)] uppercase tracking-tight">Invoice Document</h2>
                                    <span className="px-3 py-1 bg-indigo-600 text-white text-caption font-black rounded-xl uppercase tracking-widest">{selectedInvoice?.type || 'Sales'}</span>
                                </div>
                                <p className="text-caption text-[var(--text-muted)] font-black tracking-[0.2em] uppercase">Document Ref: {selectedInvoice?.number}</p>
                            </div>
                            <button 
                                onClick={() => setShowInvoiceModal(false)} 
                                className="p-3 hover:bg-rose-50 text-[var(--text-muted)] hover:text-rose-500 rounded-xl transition-all"
                            >
                                <X size={24} />
                            </button>
                        </div>

                        {/* Modal Content */}
                        <div
                            id={REPORTS_INVOICE_PRINT_ROOT_ID}
                            className="p-5 overflow-y-auto custom-scrollbar flex-1 bg-surface/30"
                        >
                            <div className="bg-background shadow-sm border border-border rounded-xl p-5 min-h-full">
                                {selectedInvoice && <OriginalInvoiceDocument invoice={selectedInvoice} />}
                            </div>
                        </div>

                        {/* Modal Footer */}
                        <div className="px-10 py-8 bg-background border-t border-border flex justify-end gap-4">
                            <button
                                onClick={() => setShowInvoiceModal(false)}
                                className="px-8 py-3 text-sm font-black text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-all uppercase tracking-widest"
                            >
                                Close Preview
                            </button>
                            <Button
                                variant="cosmos"
                                className="px-10 py-4 shadow-xl shadow-blue-500/20"
                                leftIcon={<Upload size={18} />}
                                onClick={handlePrintSelectedInvoice}
                            >
                                Export / Print PDF
                            </Button>
                        </div>
                    </div>
                </div>
            </PortalModal>

        </div>
    );
}


export default function ReportsPage() {
    return (
        <Suspense fallback={<div className="p-5 text-center text-[var(--text-muted)]">Loading...</div>}>
            <ReportsPageContent />
        </Suspense>
    );
}
