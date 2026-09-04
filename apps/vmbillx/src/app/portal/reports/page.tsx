'use client';

import { Button } from '@/components/ui/Button';
import React, { useCallback, useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { PortalModal } from '@/components/ui/PortalModal';
import { useSystemState } from '@/context/SystemStateContext';
import { useTenantCapabilities } from '@/context/TenantCapabilitiesContext';
import { ErrorState } from '@/components/system-states/ErrorState';
import { EmptyState } from '@/components/system-states/EmptyState';
import { ModuleLockedState } from '@/components/system-states/ModuleLockedState';
import {
    Eye,
    Upload,
    TrendingUp,
    TrendingDown,
    CheckCircle2,
    Calendar,
    FileSpreadsheet,
    MessageCircle,
    ArrowUpRight,
    ArrowDownRight
} from 'lucide-react';
import * as XLSX from 'xlsx';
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

function getDefaultMonthRange() {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const format = (d: Date) => {
        const offset = d.getTimezoneOffset() * 60000;
        return new Date(d.getTime() - offset).toISOString().split('T')[0];
    };
    return { start: format(start), end: format(end) };
}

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

    const [dateRange, setDateRange] = useState(getDefaultMonthRange);
    const [datePreset, setDatePreset] = useState<'THIS_MONTH' | 'LAST_MONTH' | 'FY' | 'CUSTOM'>('THIS_MONTH');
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
    const [selectedInvoice, setSelectedInvoice] = useState<any>(null);
    const [showInvoiceModal, setShowInvoiceModal] = useState(false);
    const [filterTaxMode, setFilterTaxMode] = useState<'ALL' | 'GST' | 'NON_GST'>('ALL');

    // GST Audit Export Modal
    const [showGstExportModal, setShowGstExportModal] = useState(false);
    const [gstExportMode, setGstExportMode] = useState<'monthly' | 'custom'>('monthly');
    const [gstExportMonth, setGstExportMonth] = useState(new Date().getMonth() + 1);
    const [gstExportYear, setGstExportYear] = useState(new Date().getFullYear());
    const [gstStartDate, setGstStartDate] = useState(dateRange.start);
    const [gstEndDate, setGstEndDate] = useState(dateRange.end);
    const [isExportingGst, setIsExportingGst] = useState(false);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
    const getToken = useCallback(() => localStorage.getItem('vmbillx_token') || localStorage.getItem('token'), []);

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
            return null;
        } catch (e) {
            return null;
        }
    }, [API_URL, getToken]);

    useEffect(() => {
        let isMounted = true;
        const load = async () => {
            setLoading(true);
            const params = { startDate: dateRange.start, endDate: dateRange.end };

            try {
                if (activeTab === 'dashboard') {
                    const data = await apiCall('dashboard', params);
                    if (isMounted) setDashboardData(data);
                } else if (activeTab === 'outstanding') {
                    const data = await apiCall('outstanding');
                    if (isMounted) setOutstandingData(data || []);
                } else if (activeTab === 'sales') {
                    const salesParams: Record<string, string> = { ...params };
                    if (filterTaxMode !== 'ALL') {
                        salesParams.taxMode = filterTaxMode;
                    }
                    const data = await apiCall('sales', salesParams);
                    if (isMounted) setSalesData((data || []).sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime()));
                } else if (activeTab === 'gst') {
                    if (isNonGstMode) {
                        if (isMounted) {
                            setActiveTab('dashboard');
                            router.replace('/portal/reports?tab=dashboard');
                        }
                    } else {
                        const data = await apiCall('gst', params);
                        if (isMounted) setGstData(data);
                    }
                } else if (activeTab === 'profit-loss') {
                    const data = await apiCall('profit-loss', params);
                    if (isMounted) setPlData(data);
                } else if (activeTab === 'gstr-1') {
                    const data = await apiCall('gstr-1', params);
                    if (isMounted) setGstr1Data(data);
                } else if (activeTab === 'gstr-9') {
                    const [startYear] = (dateRange.start || new Date().toISOString()).split('-');
                    const fyStart = `${startYear}-04-01`;
                    const fyEnd = `${parseInt(startYear) + 1}-03-31`;
                    const data = await apiCall('gstr-9', { startDate: fyStart, endDate: fyEnd });
                    if (isMounted) setGstr9Data(data);
                } else if (activeTab === 'hsn-summary') {
                    const data = await apiCall('hsn-summary', params);
                    if (isMounted) setHsnData(data);
                } else if (activeTab === 'ageing-summary') {
                    const data = await apiCall('receivables-ageing');
                    if (isMounted) setAgeingData(data);
                }
            } catch (err) {
                // safe fallback
            } finally {
                if (isMounted) setLoading(false);
            }
        };
        load();
        return () => { isMounted = false; };
    }, [activeTab, dateRange.start, dateRange.end, apiCall, isNonGstMode, router, filterTaxMode]);

    const handlePresetChange = (preset: 'THIS_MONTH' | 'LAST_MONTH' | 'FY' | 'CUSTOM') => {
        setDatePreset(preset);
        const now = new Date();
        const format = (d: Date) => {
            const offset = d.getTimezoneOffset() * 60000;
            return new Date(d.getTime() - offset).toISOString().split('T')[0];
        };

        if (preset === 'THIS_MONTH') {
            const start = new Date(now.getFullYear(), now.getMonth(), 1);
            const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
            setDateRange({ start: format(start), end: format(end) });
        } else if (preset === 'LAST_MONTH') {
            const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
            const end = new Date(now.getFullYear(), now.getMonth(), 0);
            setDateRange({ start: format(start), end: format(end) });
        } else if (preset === 'FY') {
            const fyStartYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
            const start = new Date(fyStartYear, 3, 1);
            const end = new Date(fyStartYear + 1, 2, 31);
            setDateRange({ start: format(start), end: format(end) });
        }
    };

    const handleTabChange = (tabId: string) => {
        setActiveTab(tabId);
        const params = new URLSearchParams(searchParams.toString());
        params.set('tab', tabId);
        router.replace(`/portal/reports?${params.toString()}`, { scroll: false });
    };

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
        if (!selectedInvoice) return;
        printElementById(REPORTS_INVOICE_PRINT_ROOT_ID, {
            title: `Invoice ${selectedInvoice?.number || ''}`,
        });
    };

    const handlePlainExport = () => {
        let rows: any[] = [];
        let filename = 'Report';

        if (activeTab === 'sales') {
            rows = salesData.map((r: any) => ({
                Date: new Date(r.date).toLocaleDateString('en-IN'),
                'Invoice #': r.number,
                Customer: r.customer,
                Status: r.status,
                'Amount (₹)': r.amount ?? r.grandTotal ?? 0,
                'Tax Mode': r.taxMode || 'GST',
            }));
            filename = 'Sales_Register';
        } else if (activeTab === 'outstanding') {
            rows = outstandingData.map((r: any) => ({
                Customer: r.name,
                Phone: r.phone,
                'Pending Invoices': r.invoices?.length ?? 0,
                'Total Due (₹)': r.totalDue ?? 0,
                'Balance to Collect (₹)': getNetPayable(r),
            }));
            filename = 'Outstanding_Receivables';
        } else if (activeTab === 'gst' && gstData) {
            rows = (gstData?.breakdown || []).map((item: any) => ({
                Rate: item.name,
                'Output Tax (₹)': item.outputTax ?? item.value ?? 0,
                'Input Tax (₹)': item.inputTax ?? 0,
                'Net Payable (₹)': Math.max(0, (item.outputTax ?? item.value ?? 0) - (item.inputTax ?? 0)),
            }));
            filename = 'GST_Summary';
        } else if (activeTab === 'dashboard' && dashboardData) {
            rows = [
                { Metric: 'Total Gross Sales', 'Value (₹)': dashboardData.totalSales },
                { Metric: 'Collections Received', 'Value (₹)': dashboardData.totalPaid },
                { Metric: 'Net Outstanding', 'Value (₹)': dashboardData.totalOutstanding },
            ];
            filename = 'Overview_Metrics';
        } else if (activeTab === 'profit-loss' && plData) {
            rows = [
                { Metric: 'Revenue', 'Value (₹)': plData.revenue },
                { Metric: 'Purchase Cost', 'Value (₹)': plData.purchaseExpenses },
                { Metric: 'Operating Expenses', 'Value (₹)': plData.operatingExpenses },
                { Metric: 'Net Profit', 'Value (₹)': plData.netProfit },
                { Metric: 'Net Margin %', 'Value (₹)': plData.netMargin },
            ];
            filename = 'Profit_Loss';
        }

        if (rows.length === 0) {
            appNotify('No records found to export for this view.', 'info');
            return;
        }

        const worksheet = XLSX.utils.json_to_sheet(rows);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Data');
        XLSX.writeFile(workbook, `${filename}_${dateRange.start}_to_${dateRange.end}.xlsx`);
        appNotify('Export downloaded successfully.', 'success');
    };

    const handleGstAuditExport = async () => {
        setIsExportingGst(true);
        try {
            const token = getToken();
            const query = new URLSearchParams();
            if (gstExportMode === 'monthly') {
                query.append('month', gstExportMonth.toString());
                query.append('year', gstExportYear.toString());
            } else {
                query.append('startDate', gstStartDate || dateRange.start);
                query.append('endDate', gstEndDate || dateRange.end);
            }

            // 1. Try Backend Download
            let downloadedViaApi = false;
            try {
                const res = await fetch(`${API_URL}/reports/gst-export?${query.toString()}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (res.ok) {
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
                    downloadedViaApi = true;
                }
            } catch (e) {
                // fall through to client-side synthesis
            }

            // 2. Client-Side Fallback Synthesizer
            if (!downloadedViaApi) {
                const salesRows = salesData.map(r => ({
                    'Date': new Date(r.date).toLocaleDateString('en-IN'),
                    'Invoice #': r.number,
                    'Customer': r.customer,
                    'Tax Mode': r.taxMode || 'GST',
                    'Gross Value (₹)': r.amount ?? r.grandTotal ?? 0,
                    'Status': r.status,
                }));
                const gstRows = (gstData?.breakdown || []).map((item: any) => ({
                    'Tax Slab': item.name,
                    'Output Tax (₹)': item.outputTax ?? item.value ?? 0,
                    'Input Tax (₹)': item.inputTax ?? 0,
                    'Net Payable (₹)': Math.max(0, (item.outputTax ?? item.value ?? 0) - (item.inputTax ?? 0)),
                }));

                const wb = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(salesRows.length ? salesRows : [{ Info: 'No sales records' }]), 'Sales Register');
                XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(gstRows.length ? gstRows : [{ Info: 'No tax rate breakdown' }]), 'Rate-wise GST');
                XLSX.writeFile(wb, `GST_Audit_Package_${dateRange.start}_to_${dateRange.end}.xlsx`);
            }

            setShowGstExportModal(false);
            appNotify('GST Audit Package downloaded successfully.', 'success');
        } catch (err: any) {
            appNotify('Failed to generate export file. Please retry.', 'error');
        } finally {
            setIsExportingGst(false);
        }
    };

    const toNumber = (val: unknown) => {
        const parsed = Number(val);
        return Number.isFinite(parsed) ? parsed : 0;
    };
    const fmt = (val: unknown) => `₹${toNumber(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const getSalesInvoiceAmount = (row: any) => {
        const directAmount = toNumber(row?.amount);
        if (directAmount > 0) return directAmount;
        const grandTotal = toNumber(row?.grandTotal);
        if (grandTotal > 0) return grandTotal;
        const paidPlusDue = toNumber(row?.amountPaid) + toNumber(row?.balanceDue);
        if (paidPlusDue > 0) return paidPlusDue;
        return 0;
    };
    const getNetPayable = (row: any) => {
        if (typeof row?.netDue === 'number' && Number.isFinite(row.netDue)) return row.netDue;
        const totalDue = Number(row?.totalDue || 0);
        const unappliedCredits = Number(row?.unappliedCredits || 0);
        const advanceCredits = Number(row?.advanceCredits || 0);
        const creditsToApply = unappliedCredits > 0 ? unappliedCredits : advanceCredits;
        return Math.max(0, totalDue - creditsToApply);
    };
    const getCreditsApplied = (row: any) => Math.min(Number(row?.totalDue ?? 0), Number(row?.unappliedCredits ?? row?.advanceCredits ?? 0));

    const handleOutstandingReminder = (row: any) => {
        const netPayable = getNetPayable(row);
        if (netPayable <= 0) return;
        const phone = String(row?.phone || '').replace(/\D/g, '');
        if (!phone) {
            appNotify('No phone number found for this customer.', 'error');
            return;
        }
        const message = `Dear ${row?.name || 'Customer'}, this is a gentle payment reminder. Your outstanding balance is ${fmt(netPayable)}. Please clear the payment at the earliest.`;
        window.open(`https://wa.me/91${phone.slice(-10)}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
    };

    if (state === 'ERROR') {
        return (
            <div className="flex min-h-[400px] items-center justify-center">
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

    const REPORT_TABS = [
        { id: 'dashboard', label: 'Overview' },
        { id: 'sales', label: 'Sales Register' },
        { id: 'outstanding', label: 'Receivables' },
        { id: 'ageing-summary', label: 'Ageing Matrix' },
        ...(isNonGstMode ? [] : [
            { id: 'gst', label: 'GST Summary' },
            { id: 'gstr-1', label: 'GSTR-1' },
            { id: 'gstr-9', label: 'GSTR-9' },
            { id: 'hsn-summary', label: 'HSN Summary' }
        ]),
        ...(canUseAdvancedReports ? [{ id: 'profit-loss', label: 'Profit & Loss' }] : []),
    ];

    const now = new Date();
    const isAfterApril = now.getMonth() >= 3;
    const currentFyStartYear = isAfterApril ? now.getFullYear() : now.getFullYear() - 1;
    const currentFyLabel = `FY ${String(currentFyStartYear).slice(-2)}-${String(currentFyStartYear + 1).slice(-2)}`;

    return (
        <div className="mx-auto w-full px-4 sm:px-6 py-6 pb-12">
            {/* 1. Header with Inline Date Filters & Action Buttons */}
            <header className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                <div>
                    <h1 className="text-[20px] font-semibold leading-6 text-gray-900">Financial Reports</h1>
                    <p className="mt-1 text-[13px] text-gray-500">
                        Detailed sales registers, receivables ageing, P&L statements, and statutory GST returns.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {/* Period Preset Pills */}
                    <div className="flex items-center rounded-md border border-gray-200 bg-white p-0.5 shadow-sm text-[12px]">
                        {[
                            { id: 'THIS_MONTH', label: 'This Month' },
                            { id: 'LAST_MONTH', label: 'Last Month' },
                            { id: 'FY', label: currentFyLabel },
                            { id: 'CUSTOM', label: 'Custom' },
                        ].map((preset) => (
                            <button
                                key={preset.id}
                                type="button"
                                onClick={() => handlePresetChange(preset.id as any)}
                                className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                                    datePreset === preset.id
                                        ? 'bg-teal-600 text-white font-semibold shadow-sm'
                                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                                }`}
                            >
                                {preset.label}
                            </button>
                        ))}
                    </div>

                    {/* Date Inputs */}
                    <div className="flex items-center rounded-md border border-gray-200 bg-white px-2.5 h-9 shadow-sm text-[12px] focus-within:border-teal-500 focus-within:ring-1 focus-within:ring-teal-500">
                        <Calendar size={13} className="text-teal-600 mr-1.5 shrink-0" />
                        <input
                            type="date"
                            value={dateRange.start}
                            className="w-[130px] h-7 bg-transparent border-0 p-0 text-[12px] font-medium text-gray-800 focus:outline-none focus:ring-0 [color-scheme:light] cursor-pointer"
                            onChange={(e) => {
                                setDatePreset('CUSTOM');
                                setDateRange(prev => ({ ...prev, start: e.target.value }));
                            }}
                        />
                        <span className="text-gray-400 font-medium px-1 text-[11px]">to</span>
                        <input
                            type="date"
                            value={dateRange.end}
                            className="w-[130px] h-7 bg-transparent border-0 p-0 text-[12px] font-medium text-gray-800 focus:outline-none focus:ring-0 [color-scheme:light] cursor-pointer"
                            onChange={(e) => {
                                setDatePreset('CUSTOM');
                                setDateRange(prev => ({ ...prev, end: e.target.value }));
                            }}
                        />
                    </div>

                    <Button
                        variant="outline"
                        size="sm"
                        className="h-9 rounded-md px-3 text-[12px] border-gray-200 bg-white text-gray-700 hover:bg-gray-50 shadow-sm shrink-0"
                        leftIcon={<Upload size={13} />}
                        onClick={handlePlainExport}
                    >
                        Export CSV
                    </Button>

                    <Button
                        variant="fresh"
                        size="sm"
                        className="h-9 rounded-md !bg-teal-600 px-3.5 text-[12px] font-medium text-white hover:!bg-teal-700 shadow-sm shrink-0"
                        leftIcon={<FileSpreadsheet size={14} />}
                        onClick={() => setShowGstExportModal(true)}
                    >
                        Audit Package
                    </Button>
                </div>
            </header>

            {/* 2. Navigation Tabs Bar with Proper Pill Container & Active State */}
            <div className="mb-6 flex items-center gap-1 overflow-x-auto rounded-lg border border-gray-200 bg-gray-100 p-1 shadow-sm" aria-label="Report Tabs">
                {REPORT_TABS.map((tab) => {
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => handleTabChange(tab.id)}
                            className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-[12px] font-medium transition-all ${
                                isActive
                                    ? 'bg-teal-600 text-white shadow-sm border-transparent font-semibold'
                                    : 'text-gray-600 hover:text-gray-900 hover:bg-white/50'
                            }`}
                        >
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            {/* 3. Content Views */}
            {loading ? (
                <div className="flex min-h-[380px] items-center justify-center">
                    <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-teal-600" />
                </div>
            ) : (
                <div className="space-y-6">
                    {/* View: Overview Dashboard */}
                    {activeTab === 'dashboard' && (
                        <div className="space-y-6">
                            {dashboardData ? (
                                <section aria-label="Reports Overview Metrics" className="grid gap-3 sm:grid-cols-3">
                                    <div className="flex min-h-[96px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm">
                                        <div className="flex items-center justify-between gap-3">
                                            <span className="text-[12px] font-medium text-gray-500">Total Gross Sales</span>
                                            <TrendingUp size={15} className="text-teal-600" />
                                        </div>
                                        <p className="text-[20px] font-semibold leading-tight tabular-nums text-gray-900 font-sans">
                                            {fmt(dashboardData.totalSales)}
                                        </p>
                                        <p className="text-[11px] text-gray-400">{dashboardData.invoiceCount || 0} Issued Invoices</p>
                                    </div>

                                    <div className="flex min-h-[96px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm">
                                        <div className="flex items-center justify-between gap-3">
                                            <span className="text-[12px] font-medium text-gray-500">Collections Received</span>
                                            <CheckCircle2 size={15} className="text-teal-600" />
                                        </div>
                                        <p className="text-[20px] font-semibold leading-tight tabular-nums text-gray-900 font-sans">
                                            {fmt(dashboardData.totalPaid)}
                                        </p>
                                        <p className="text-[11px] text-gray-400">Bank & Cash Settlements</p>
                                    </div>

                                    <div className="flex min-h-[96px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm">
                                        <div className="flex items-center justify-between gap-3">
                                            <span className="text-[12px] font-medium text-gray-500">Net Outstanding</span>
                                            <TrendingDown size={15} className="text-amber-600" />
                                        </div>
                                        <p className="text-[20px] font-semibold leading-tight tabular-nums text-gray-900 font-sans">
                                            {fmt(dashboardData.totalOutstanding)}
                                        </p>
                                        <p className="text-[11px] text-gray-400">Pending Customer Receivables</p>
                                    </div>
                                </section>
                            ) : (
                                <div className="rounded-lg border border-gray-200 bg-white p-12 text-center shadow-sm">
                                    <EmptyState title="No Records Found" message="Try selecting a different date interval." />
                                </div>
                            )}
                        </div>
                    )}

                    {/* View: Sales Register */}
                    {activeTab === 'sales' && (
                        <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 bg-gray-50/60 px-4 py-3">
                                <div>
                                    <h2 className="text-sm font-semibold text-gray-900">Sales Register</h2>
                                    <p className="text-[11px] text-gray-500">Outward tax supplies and invoice records</p>
                                </div>
                                <select
                                    value={filterTaxMode}
                                    onChange={(e) => setFilterTaxMode(e.target.value as any)}
                                    className="h-8 rounded-md border border-gray-200 bg-white px-2.5 text-[12px] font-medium text-gray-700 outline-none cursor-pointer"
                                >
                                    <option value="ALL">All Tax Regimes</option>
                                    <option value="GST">GST Only</option>
                                    <option value="NON_GST">Non-GST Only</option>
                                </select>
                            </div>

                            <div className="overflow-x-auto">
                                {salesData.length === 0 ? (
                                    <div className="p-12 text-center">
                                        <EmptyState title="No Sales Recorded" message="No sales documents found for the selected interval." />
                                    </div>
                                ) : (
                                    <table className="min-w-[700px] w-full text-left text-[12px]">
                                        <thead className="bg-gray-50 text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                                            <tr>
                                                <th className="px-4 py-2.5">Date</th>
                                                <th className="px-4 py-2.5">Invoice #</th>
                                                <th className="px-4 py-2.5">Customer</th>
                                                <th className="px-4 py-2.5">Status</th>
                                                <th className="px-4 py-2.5">Regime</th>
                                                <th className="px-4 py-2.5 text-right">Gross Amount</th>
                                                <th className="px-4 py-2.5 text-right">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100 text-gray-700">
                                            {salesData.map((r, i) => (
                                                <tr key={i} className="h-10 hover:bg-gray-50/80 transition-colors">
                                                    <td className="px-4 text-gray-500 whitespace-nowrap">{new Date(r.date).toLocaleDateString('en-IN')}</td>
                                                    <td className="px-4 font-medium text-gray-900 font-mono">{r.number}</td>
                                                    <td className="px-4 font-medium text-gray-900 truncate">{r.customer}</td>
                                                    <td className="px-4">
                                                        <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                                                            r.status === 'PAID'
                                                                ? 'border-teal-200 bg-teal-50 text-teal-700'
                                                                : r.status === 'PARTIAL'
                                                                    ? 'border-amber-200 bg-amber-50 text-amber-700'
                                                                    : 'border-gray-200 bg-gray-50 text-gray-600'
                                                        }`}>
                                                            {r.status}
                                                        </span>
                                                    </td>
                                                    <td className="px-4">
                                                        <span className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                                                            r.taxMode === 'NON_GST' ? 'border-amber-200 text-amber-700 bg-amber-50/50' : 'border-teal-200 text-teal-700 bg-teal-50/50'
                                                        }`}>
                                                            {r.taxMode || 'GST'}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 text-right font-medium tabular-nums text-gray-900">{fmt(getSalesInvoiceAmount(r))}</td>
                                                    <td className="px-4 text-right">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleViewInvoice(r.id)}
                                                            className="inline-flex items-center gap-1 text-[12px] font-medium text-teal-600 hover:text-teal-700"
                                                        >
                                                            <Eye size={13} /> View
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        </div>
                    )}

                    {/* View: Receivables (Outstanding) */}
                    {activeTab === 'outstanding' && (
                        <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                            <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50/60 px-4 py-3">
                                <div>
                                    <h2 className="text-sm font-semibold text-gray-900">Outstanding Balances</h2>
                                    <p className="text-[11px] text-gray-500">Pending collections from customer accounts</p>
                                </div>
                                <div className="text-right">
                                    <span className="text-[11px] text-gray-500 font-medium block">Total Receivables</span>
                                    <span className="text-[15px] font-semibold text-rose-700 font-sans tabular-nums">
                                        {fmt(outstandingData.reduce((sum, row) => sum + getNetPayable(row), 0))}
                                    </span>
                                </div>
                            </div>

                            <div className="overflow-x-auto">
                                {outstandingData.length === 0 ? (
                                    <div className="p-12 text-center">
                                        <EmptyState title="All Cleared" message="No pending receivables recorded in system." />
                                    </div>
                                ) : (
                                    <table className="min-w-[700px] w-full text-left text-[12px]">
                                        <thead className="bg-gray-50 text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                                            <tr>
                                                <th className="px-4 py-2.5">Customer Name</th>
                                                <th className="px-4 py-2.5">Phone</th>
                                                <th className="px-4 py-2.5">Invoices</th>
                                                <th className="px-4 py-2.5 text-right">Net Due</th>
                                                <th className="px-4 py-2.5 text-right">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100 text-gray-700">
                                            {outstandingData.map((r, i) => (
                                                <tr key={i} className="h-10 hover:bg-gray-50/80 transition-colors">
                                                    <td className="px-4 font-medium text-gray-900">{r.name}</td>
                                                    <td className="px-4 font-mono text-gray-500">{r.phone || '—'}</td>
                                                    <td className="px-4 text-gray-600">{r.invoices?.length || 0} Invoices</td>
                                                    <td className="px-4 text-right font-medium tabular-nums text-rose-700">
                                                        {fmt(getNetPayable(r))}
                                                        {getCreditsApplied(r) > 0 && (
                                                            <span className="block text-[10px] text-teal-600 font-normal">Credit: {fmt(getCreditsApplied(r))}</span>
                                                        )}
                                                    </td>
                                                    <td className="px-4 text-right">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleOutstandingReminder(r)}
                                                            className="inline-flex items-center gap-1.5 rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-medium text-teal-700 hover:bg-teal-100 transition-colors"
                                                        >
                                                            <MessageCircle size={12} /> WhatsApp
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        </div>
                    )}

                    {/* View: GST Summary */}
                    {activeTab === 'gst' && (
                        <div className="space-y-6">
                            {gstData ? (
                                <>
                                    <section aria-label="GST Summary Metrics" className="grid gap-3 sm:grid-cols-3">
                                        <div className="flex min-h-[96px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm">
                                            <div className="flex items-center justify-between gap-3">
                                                <span className="text-[12px] font-medium text-gray-500">Output Tax Liability</span>
                                                <TrendingUp size={15} className="text-teal-600" />
                                            </div>
                                            <p className="text-[20px] font-semibold leading-tight tabular-nums text-gray-900 font-sans">
                                                {fmt(toNumber(gstData.totalOutputTax || 0))}
                                            </p>
                                            <p className="text-[11px] text-gray-400">Tax collected on sales</p>
                                        </div>

                                        <div className="flex min-h-[96px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm">
                                            <div className="flex items-center justify-between gap-3">
                                                <span className="text-[12px] font-medium text-gray-500">Input Tax Credit (ITC)</span>
                                                <CheckCircle2 size={15} className="text-teal-600" />
                                            </div>
                                            <p className="text-[20px] font-semibold leading-tight tabular-nums text-gray-900 font-sans">
                                                {fmt(toNumber(gstData.totalInputTax || 0))}
                                            </p>
                                            <p className="text-[11px] text-gray-400">Claimable ITC on purchases</p>
                                        </div>

                                        <div className="flex min-h-[96px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm">
                                            <div className="flex items-center justify-between gap-3">
                                                <span className="text-[12px] font-medium text-gray-500">Net Tax Payable</span>
                                                <TrendingDown size={15} className="text-amber-600" />
                                            </div>
                                            <p className="text-[20px] font-semibold leading-tight tabular-nums text-gray-900 font-sans">
                                                {fmt(Math.max(0, Number(gstData.totalOutputTax || 0) - Number(gstData.totalInputTax || 0)))}
                                            </p>
                                            <p className="text-[11px] text-gray-400">Output Liability minus ITC</p>
                                        </div>
                                    </section>

                                    <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                                        <div className="border-b border-gray-100 bg-gray-50/60 px-4 py-3">
                                            <h3 className="text-sm font-semibold text-gray-900">Rate-wise GST Composition</h3>
                                        </div>
                                        <div className="overflow-x-auto">
                                            <table className="min-w-[700px] w-full text-left text-[12px]">
                                                <thead className="bg-gray-50 text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                                                    <tr>
                                                        <th className="px-4 py-2.5">Tax Slab</th>
                                                        <th className="px-4 py-2.5 text-right">Output Tax</th>
                                                        <th className="px-4 py-2.5 text-right">Input Tax (ITC)</th>
                                                        <th className="px-4 py-2.5 text-right">Net Tax Payable</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-100 text-gray-700">
                                                    {(gstData.breakdown || []).map((item: any, i: number) => (
                                                        <tr key={i} className="h-10 hover:bg-gray-50/80 transition-colors">
                                                            <td className="px-4 font-medium text-gray-900">{item.name}</td>
                                                            <td className="px-4 text-right font-medium tabular-nums text-gray-900">{fmt(Number(item.outputTax ?? item.value ?? 0))}</td>
                                                            <td className="px-4 text-right font-medium tabular-nums text-gray-600">{fmt(Number(item.inputTax ?? 0))}</td>
                                                            <td className="px-4 text-right font-semibold tabular-nums text-gray-900">
                                                                {fmt(Math.max(0, (item.outputTax ?? item.value ?? 0) - (item.inputTax ?? 0)))}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <div className="rounded-lg border border-gray-200 bg-white p-12 text-center shadow-sm">
                                    <EmptyState title="No GST Data" message="No taxable sales or purchases found in selected range." />
                                </div>
                            )}
                        </div>
                    )}

                    {/* View: Profit & Loss */}
                    {activeTab === 'profit-loss' && (
                        <div className="space-y-6">
                            {plData ? (
                                <>
                                    <section aria-label="P&L Snapshot" className="grid gap-3 sm:grid-cols-4">
                                        <div className="flex min-h-[96px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm">
                                            <span className="text-[12px] font-medium text-gray-500">Revenue</span>
                                            <p className="text-[20px] font-semibold leading-tight tabular-nums text-gray-900 font-sans">{fmt(Number(plData.revenue || 0))}</p>
                                            <p className="text-[11px] text-gray-400">Gross Sales Income</p>
                                        </div>
                                        <div className="flex min-h-[96px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm">
                                            <span className="text-[12px] font-medium text-gray-500">Purchase Costs</span>
                                            <p className="text-[20px] font-semibold leading-tight tabular-nums text-gray-900 font-sans">{fmt(Number(plData.purchaseExpenses || 0))}</p>
                                            <p className="text-[11px] text-gray-400">Cost of Goods Sold</p>
                                        </div>
                                        <div className="flex min-h-[96px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm">
                                            <span className="text-[12px] font-medium text-gray-500">Operating Expenses</span>
                                            <p className="text-[20px] font-semibold leading-tight tabular-nums text-gray-900 font-sans">{fmt(Number(plData.operatingExpenses || 0))}</p>
                                            <p className="text-[11px] text-gray-400">Indirect Operational Burn</p>
                                        </div>
                                        <div className="flex min-h-[96px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm">
                                            <span className="text-[12px] font-medium text-gray-500">Net Profit</span>
                                            <p className={`text-[20px] font-semibold leading-tight tabular-nums font-sans ${Number(plData.netProfit || 0) >= 0 ? 'text-teal-700' : 'text-rose-700'}`}>
                                                {fmt(Number(plData.netProfit || 0))}
                                            </p>
                                            <p className="text-[11px] text-gray-400">Net Margin: {Number(plData.netMargin || 0).toFixed(1)}%</p>
                                        </div>
                                    </section>

                                    <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden p-5 space-y-3 text-[13px]">
                                        <div className="flex justify-between py-2 border-b border-gray-100">
                                            <span className="font-medium text-gray-700">Total Operating Revenue</span>
                                            <span className="font-semibold text-gray-900 tabular-nums">{fmt(Number(plData.revenue || 0))}</span>
                                        </div>
                                        <div className="flex justify-between py-2 border-b border-gray-100">
                                            <span className="font-medium text-gray-700">Less: Inventory Purchases</span>
                                            <span className="font-semibold text-rose-600 tabular-nums">- {fmt(Number(plData.purchaseExpenses || 0))}</span>
                                        </div>
                                        <div className="flex justify-between py-2 border-b border-gray-100">
                                            <span className="font-medium text-gray-700">Less: General Operational Expenses</span>
                                            <span className="font-semibold text-rose-600 tabular-nums">- {fmt(Number(plData.operatingExpenses || 0))}</span>
                                        </div>
                                        <div className="flex justify-between pt-2">
                                            <span className="text-[13px] font-semibold text-gray-900">Bottom Line Net Profit</span>
                                            <span className={`text-[16px] font-semibold tabular-nums ${Number(plData.netProfit || 0) >= 0 ? 'text-teal-700' : 'text-rose-700'}`}>
                                                {fmt(Number(plData.netProfit || 0))}
                                            </span>
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <div className="rounded-lg border border-gray-200 bg-white p-12 text-center shadow-sm">
                                    <EmptyState title="P&L Snapshot Unavailable" message="No sales or expense data in this period." />
                                </div>
                            )}
                        </div>
                    )}

                    {/* View: Specialized Tab Components */}
                    {activeTab === 'gstr-1' && !isNonGstMode && <Gstr1Tab reportData={gstr1Data} loading={loading} />}
                    {activeTab === 'gstr-9' && !isNonGstMode && <Gstr9Tab reportData={gstr9Data} loading={loading} />}
                    {activeTab === 'hsn-summary' && !isNonGstMode && <HsnSummaryTab reportData={hsnData} loading={loading} />}
                    {activeTab === 'ageing-summary' && <AgeingSummaryTab reportData={ageingData} loading={loading} />}
                </div>
            )}

            {/* Modal: GST Audit Package Export */}
            {showGstExportModal && (
                <PortalModal isOpen={showGstExportModal} onClose={() => setShowGstExportModal(false)} title="Export GST Audit Package" size="md">
                    <div className="p-6 space-y-5">
                        <div className="rounded-md border border-teal-100 bg-teal-50/70 p-3.5 text-[12px] text-teal-900">
                            <p className="font-semibold mb-0.5">Multi-Sheet Comprehensive Audit Workbook (.xlsx)</p>
                            <p className="text-teal-700">Includes Sales Register, Purchase ITC Register, Rate-wise GST, and HSN Table.</p>
                        </div>

                        <div className="space-y-3">
                            <div className="flex items-center gap-2">
                                <label className="flex items-center gap-1.5 text-[13px] text-gray-700 font-medium cursor-pointer">
                                    <input
                                        type="radio"
                                        checked={gstExportMode === 'monthly'}
                                        onChange={() => setGstExportMode('monthly')}
                                        className="text-teal-600 focus:ring-teal-500"
                                    />
                                    Monthly Filing
                                </label>
                                <label className="flex items-center gap-1.5 text-[13px] text-gray-700 font-medium ml-4 cursor-pointer">
                                    <input
                                        type="radio"
                                        checked={gstExportMode === 'custom'}
                                        onChange={() => setGstExportMode('custom')}
                                        className="text-teal-600 focus:ring-teal-500"
                                    />
                                    Custom Range
                                </label>
                            </div>

                            {gstExportMode === 'monthly' ? (
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-[11px] font-medium text-gray-500 block mb-1">Month</label>
                                        <select
                                            value={gstExportMonth}
                                            onChange={e => setGstExportMonth(Number(e.target.value))}
                                            className="h-9 w-full rounded-md border border-gray-200 px-2.5 text-[13px] outline-none"
                                        >
                                            {['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].map((m, i) => (
                                                <option key={m} value={i + 1}>{m}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-[11px] font-medium text-gray-500 block mb-1">Year</label>
                                        <select
                                            value={gstExportYear}
                                            onChange={e => setGstExportYear(Number(e.target.value))}
                                            className="h-9 w-full rounded-md border border-gray-200 px-2.5 text-[13px] outline-none"
                                        >
                                            {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i).map(y => (
                                                <option key={y} value={y}>{y}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            ) : (
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-[11px] font-medium text-gray-500 block mb-1">Start Date</label>
                                        <input
                                            type="date"
                                            value={gstStartDate}
                                            onChange={e => setGstStartDate(e.target.value)}
                                            className="h-9 w-full rounded-md border border-gray-200 px-2.5 text-[13px] outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[11px] font-medium text-gray-500 block mb-1">End Date</label>
                                        <input
                                            type="date"
                                            value={gstEndDate}
                                            onChange={e => setGstEndDate(e.target.value)}
                                            className="h-9 w-full rounded-md border border-gray-200 px-2.5 text-[13px] outline-none"
                                        />
                                    </div>
                                </div>
                            )}
                        </div>

                        <Button
                            variant="fresh"
                            size="sm"
                            className="w-full h-9 rounded-md !bg-teal-600 text-white hover:!bg-teal-700 shadow-sm"
                            onClick={handleGstAuditExport}
                            disabled={isExportingGst}
                            leftIcon={<FileSpreadsheet size={15} />}
                        >
                            {isExportingGst ? 'Generating Excel Package...' : 'Download Excel Package'}
                        </Button>
                    </div>
                </PortalModal>
            )}

            {/* Modal: Invoice Preview */}
            <PortalModal isOpen={showInvoiceModal} onClose={() => setShowInvoiceModal(false)} size="xl" title={`Invoice Preview: ${selectedInvoice?.number || ''}`}>
                <div className="p-6 space-y-4">
                    <div
                        id={REPORTS_INVOICE_PRINT_ROOT_ID}
                        className="max-h-[70vh] overflow-y-auto rounded-lg border border-gray-200 bg-white p-4 shadow-inner"
                    >
                        {selectedInvoice && <OriginalInvoiceDocument invoice={selectedInvoice} />}
                    </div>
                    <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                        <Button
                            variant="outline"
                            size="sm"
                            className="h-9 text-[13px]"
                            onClick={() => setShowInvoiceModal(false)}
                        >
                            Close
                        </Button>
                        <Button
                            variant="fresh"
                            size="sm"
                            className="h-9 !bg-teal-600 text-white hover:!bg-teal-700"
                            onClick={handlePrintSelectedInvoice}
                        >
                            Print PDF
                        </Button>
                    </div>
                </div>
            </PortalModal>
        </div>
    );
}

export default function ReportsPage() {
    return (
        <Suspense fallback={<div className="flex min-h-[420px] items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-teal-600" /></div>}>
            <ReportsPageContent />
        </Suspense>
    );
}
