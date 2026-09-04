'use client';

import React, { useState, useEffect, Suspense, useCallback, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useSystemState } from '@/context/SystemStateContext';
import { useTenantCapabilities } from '@/context/TenantCapabilitiesContext';
import { ErrorState } from '@/components/system-states/ErrorState';
import { ModuleLockedState } from '@/components/system-states/ModuleLockedState';
import { EmptyState } from '@/components/system-states/EmptyState';
import { 
    ArrowUpRight, 
    ArrowDownRight, 
    Calendar, 
    Plus,
    Search,
    TrendingUp,
    TrendingDown,
    ShieldCheck,
    Landmark,
    PieChart,
    ChevronDown,
    CheckCircle2,
    Scale
} from 'lucide-react';
import { Button } from '@/components/ui/Button';

const ACCOUNT_TAB_LIST = [
    { id: 'chart-of-accounts', label: 'Chart of Accounts' },
    { id: 'journal-entries', label: 'Journal Entries' },
    { id: 'general-ledger', label: 'General Ledger' },
    { id: 'profit-loss', label: 'Profit & Loss' },
    { id: 'balance-sheet', label: 'Balance Sheet' },
    { id: 'trial-balance', label: 'Trial Balance' },
    { id: 'cash-flow', label: 'Cash Flow' },
] as const;

const ACCOUNT_TABS = new Set<string>(ACCOUNT_TAB_LIST.map(t => t.id));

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

const DEFAULT_CHART_OF_ACCOUNTS = [
    { id: 'acc-1000', code: '1000', name: 'Cash on Hand', category: 'ASSET', type: 'CURRENT_ASSET' },
    { id: 'acc-1010', code: '1010', name: 'Bank Operating Account', category: 'ASSET', type: 'BANK' },
    { id: 'acc-1200', code: '1200', name: 'Accounts Receivable', category: 'ASSET', type: 'CURRENT_ASSET' },
    { id: 'acc-1500', code: '1500', name: 'Inventory Asset', category: 'ASSET', type: 'CURRENT_ASSET' },
    { id: 'acc-2000', code: '2000', name: 'Accounts Payable', category: 'LIABILITY', type: 'CURRENT_LIABILITY' },
    { id: 'acc-2200', code: '2200', name: 'GST Output Liability', category: 'LIABILITY', type: 'DUTIES_TAXES' },
    { id: 'acc-3000', code: '3000', name: 'Owner Equity & Capital', category: 'EQUITY', type: 'EQUITY' },
    { id: 'acc-4000', code: '4000', name: 'Direct Sales Revenue', category: 'INCOME', type: 'OPERATING_REVENUE' },
    { id: 'acc-5000', code: '5000', name: 'Cost of Goods Sold', category: 'EXPENSE', type: 'DIRECT_EXPENSE' },
    { id: 'acc-6000', code: '6000', name: 'Operating & Admin Expenses', category: 'EXPENSE', type: 'INDIRECT_EXPENSE' },
];

function AccountsPageContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { hasCapability, loadingCapabilities } = useTenantCapabilities();
    const { state, resetState } = useSystemState();
    const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'chart-of-accounts');
    const canUseReports = hasCapability('reports_basic');
    const canUseAdvancedReports = hasCapability('reports_advanced');

    useEffect(() => {
        const tab = searchParams.get('tab');
        if (!tab) return;
        if (!ACCOUNT_TABS.has(tab)) {
            setActiveTab('chart-of-accounts');
            return;
        }
        setActiveTab(tab);
    }, [searchParams]);

    const [dateRange, setDateRange] = useState(getDefaultMonthRange);
    const [loading, setLoading] = useState(false);
    const [accountSearch, setAccountSearch] = useState('');
    
    // Data States
    const [accountsData, setAccountsData] = useState<any[]>(DEFAULT_CHART_OF_ACCOUNTS);
    const [journalData, setJournalData] = useState<any[]>([]);
    const [trialBalanceData, setTrialBalanceData] = useState<any>(null);
    const [profitLossData, setProfitLossData] = useState<any>(null);
    const [balanceSheetData, setBalanceSheetData] = useState<any>(null);
    const [generalLedgerData, setGeneralLedgerData] = useState<any>(null);
    const [selectedLedgerAccountId, setSelectedLedgerAccountId] = useState('acc-1000');

    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
    const getToken = useCallback(() => localStorage.getItem('vmbillx_token') || localStorage.getItem('token'), []);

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
            return null;
        } catch (e) {
            return null;
        }
    }, [API_URL, getToken]);

    // Initial Load of Chart of Accounts
    const accountsLoadedRef = useRef(false);
    useEffect(() => {
        if (accountsLoadedRef.current) return;
        accountsLoadedRef.current = true;
        accountingApiCall('chart-of-accounts').then((data) => {
            if (Array.isArray(data) && data.length > 0) {
                setAccountsData(data);
                if (data[0]?.id) setSelectedLedgerAccountId(data[0].id);
            }
        });
    }, [accountingApiCall]);

    // Load Data per Tab
    useEffect(() => {
        let isMounted = true;
        const load = async () => {
            setLoading(true);
            const params = { startDate: dateRange.start, endDate: dateRange.end };

            try {
                if (activeTab === 'chart-of-accounts') {
                    const data = await accountingApiCall('chart-of-accounts');
                    if (isMounted && data && Array.isArray(data) && data.length > 0) {
                        setAccountsData(data);
                    }
                } else if (activeTab === 'journal-entries') {
                    const data = await accountingApiCall('journal-entries', params);
                    if (isMounted) setJournalData(data || []);
                } else if (activeTab === 'trial-balance') {
                    const data = await accountingApiCall('trial-balance', { endDate: dateRange.end });
                    if (isMounted) setTrialBalanceData(data);
                } else if (activeTab === 'profit-loss') {
                    const data = await accountingApiCall('profit-loss', params);
                    if (isMounted) setProfitLossData(data);
                } else if (activeTab === 'balance-sheet') {
                    const data = await accountingApiCall('balance-sheet', { endDate: dateRange.end });
                    if (isMounted) setBalanceSheetData(data);
                } else if (activeTab === 'general-ledger') {
                    const targetAccountId = selectedLedgerAccountId || accountsData[0]?.id || 'acc-1000';
                    const data = await accountingApiCall('general-ledger', { accountId: targetAccountId, ...params });
                    if (isMounted) {
                        if (data) {
                            setGeneralLedgerData(data);
                        } else {
                            // sensible fallback state so loader never hangs
                            const selectedAcc = accountsData.find(a => a.id === targetAccountId) || accountsData[0];
                            setGeneralLedgerData({
                                account: selectedAcc,
                                openingBalance: 0,
                                closingBalance: 0,
                                entries: []
                            });
                        }
                    }
                }
            } catch (err) {
                // fail safe
            } finally {
                if (isMounted) setLoading(false);
            }
        };
        load();
        return () => { isMounted = false; };
    }, [activeTab, dateRange.start, dateRange.end, selectedLedgerAccountId, accountingApiCall]);

    const handleTabChange = (tabId: string) => {
        setActiveTab(tabId);
        const params = new URLSearchParams(searchParams.toString());
        params.set('tab', tabId);
        router.replace(`/portal/accounts?${params.toString()}`, { scroll: false });
    };

    const fmt = (val: number) => `₹${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const filteredAccounts = accountsData.filter((a) => {
        if (!accountSearch.trim()) return true;
        const needle = accountSearch.toLowerCase();
        return (
            (a.name || '').toLowerCase().includes(needle) ||
            (a.code || '').toLowerCase().includes(needle) ||
            (a.category || '').toLowerCase().includes(needle)
        );
    });

    if (state === 'ERROR') {
        return (
            <div className="flex min-h-[400px] items-center justify-center">
                <ErrorState onRetry={() => resetState()} />
            </div>
        );
    }
    if (!loadingCapabilities && (!canUseReports || !canUseAdvancedReports)) {
        return <ModuleLockedState moduleName="Accounts & Deep Reports" reason="Requires Advanced Accounting Pack upgrade." />;
    }

    return (
        <div className="mx-auto w-full px-4 sm:px-6 py-6 pb-12">
            {/* 1. Header */}
            <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                    <h1 className="text-[20px] font-semibold leading-6 text-gray-900">Accounts & Ledgers</h1>
                    <p className="mt-1 text-[13px] text-gray-500">
                        Double-entry chart of accounts, general ledger balances, and financial statements.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {/* Clean Date Filter */}
                    {activeTab !== 'chart-of-accounts' && (
                        <div className="flex items-center rounded-md border border-gray-200 bg-white px-2.5 h-9 shadow-sm text-[12px] focus-within:border-teal-500 focus-within:ring-1 focus-within:ring-teal-500">
                            <Calendar size={13} className="text-teal-600 mr-1.5 shrink-0" />
                            <input 
                                type="date" 
                                className="w-[130px] h-7 bg-transparent border-0 p-0 text-[12px] font-medium text-gray-800 focus:outline-none focus:ring-0 [color-scheme:light] cursor-pointer"
                                value={dateRange.start}
                                onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))} 
                            />
                            <span className="text-gray-400 font-medium px-1 text-[11px]">to</span>
                            <input 
                                type="date" 
                                className="w-[130px] h-7 bg-transparent border-0 p-0 text-[12px] font-medium text-gray-800 focus:outline-none focus:ring-0 [color-scheme:light] cursor-pointer"
                                value={dateRange.end}
                                onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))} 
                            />
                        </div>
                    )}

                    <Button
                        variant="fresh"
                        size="sm"
                        className="h-9 rounded-md !bg-teal-600 px-3.5 text-[12px] font-medium text-white hover:!bg-teal-700 shadow-sm shrink-0"
                        leftIcon={<Plus size={14} />}
                        onClick={() => handleTabChange('journal-entries')}
                    >
                        New Journal Entry
                    </Button>
                </div>
            </header>

            {/* 2. Navigation Tabs Bar with Proper Pill Container & Active State */}
            <div className="mb-6 flex items-center gap-1 overflow-x-auto rounded-lg border border-gray-200 bg-gray-100 p-1 shadow-sm" aria-label="Accounting Tabs">
                {ACCOUNT_TAB_LIST.map((tab) => {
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
                    {/* View: Chart of Accounts */}
                    {activeTab === 'chart-of-accounts' && (
                        <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 bg-gray-50/60 px-4 py-3">
                                <div>
                                    <h2 className="text-sm font-semibold text-gray-900">Chart of Accounts</h2>
                                    <p className="text-[11px] text-gray-500">Master listing of all ledger accounts and classifications</p>
                                </div>
                                <div className="relative w-full sm:w-64">
                                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                    <input 
                                        type="text" 
                                        placeholder="Search accounts or code..." 
                                        value={accountSearch}
                                        onChange={(e) => setAccountSearch(e.target.value)}
                                        className="h-8 w-full rounded-md border border-gray-200 bg-white pl-9 pr-3 text-[12px] text-gray-900 placeholder:text-gray-400 focus:border-teal-500 outline-none"
                                    />
                                </div>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="min-w-[700px] w-full text-left text-[12px]">
                                    <thead className="bg-gray-50 text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                                        <tr>
                                            <th className="px-4 py-2.5">Account Code</th>
                                            <th className="px-4 py-2.5">Account Name</th>
                                            <th className="px-4 py-2.5">Primary Category</th>
                                            <th className="px-4 py-2.5">Account Sub-Type</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 text-gray-700">
                                        {filteredAccounts.length > 0 ? (
                                            filteredAccounts.map((act) => (
                                                <tr key={act.id || act.code} className="h-10 hover:bg-gray-50/80 transition-colors">
                                                    <td className="px-4 font-mono font-medium text-gray-900">{act.code}</td>
                                                    <td className="px-4 font-medium text-gray-900">{act.name}</td>
                                                    <td className="px-4">
                                                        <span className="inline-flex rounded-full border border-gray-200 bg-gray-50 px-2 py-0.5 text-[10px] font-medium text-gray-700">
                                                            {act.category}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 text-gray-500">{act.type || '—'}</td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan={4} className="p-12 text-center text-gray-500">
                                                    <EmptyState
                                                        title="No Accounts Found"
                                                        message="No ledger accounts matching the search query."
                                                    />
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* View: Profit & Loss */}
                    {activeTab === 'profit-loss' && (
                        <div className="space-y-6">
                            {profitLossData ? (
                                <>
                                    <section aria-label="P&L Summary" className="grid gap-3 sm:grid-cols-3">
                                        <div className="flex min-h-[96px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm">
                                            <div className="flex items-center justify-between gap-3">
                                                <span className="text-[12px] font-medium text-gray-500">Total Income</span>
                                                <TrendingUp size={15} className="text-teal-600" />
                                            </div>
                                            <p className="text-[20px] font-semibold leading-tight tabular-nums text-gray-900 font-sans">
                                                {fmt(profitLossData.totalIncome)}
                                            </p>
                                            <p className="text-[11px] text-gray-400">Gross operating revenue</p>
                                        </div>

                                        <div className="flex min-h-[96px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm">
                                            <div className="flex items-center justify-between gap-3">
                                                <span className="text-[12px] font-medium text-gray-500">Total Expenses</span>
                                                <TrendingDown size={15} className="text-rose-600" />
                                            </div>
                                            <p className="text-[20px] font-semibold leading-tight tabular-nums text-gray-900 font-sans">
                                                {fmt(profitLossData.totalExpenses)}
                                            </p>
                                            <p className="text-[11px] text-gray-400">Direct & indirect expenditure</p>
                                        </div>

                                        <div className="flex min-h-[96px] flex-col justify-between rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm">
                                            <div className="flex items-center justify-between gap-3">
                                                <span className="text-[12px] font-medium text-gray-500">Net Profit</span>
                                                <ShieldCheck size={15} className="text-teal-600" />
                                            </div>
                                            <p className={`text-[20px] font-semibold leading-tight tabular-nums font-sans ${
                                                Number(profitLossData.netProfit || 0) >= 0 ? 'text-teal-700' : 'text-rose-700'
                                            }`}>
                                                {fmt(profitLossData.netProfit)}
                                            </p>
                                            <p className="text-[11px] text-gray-400">
                                                Net Margin: {profitLossData.netMarginPercent ?? '0'}%
                                            </p>
                                        </div>
                                    </section>

                                    <div className="grid lg:grid-cols-2 gap-6">
                                        {/* Income Breakdown */}
                                        <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                                            <div className="flex items-center justify-between border-b border-gray-100 bg-teal-50/40 px-4 py-3">
                                                <h3 className="text-sm font-semibold text-teal-900 flex items-center gap-1.5">
                                                    <ArrowUpRight size={15} className="text-teal-600" /> Income Verticals
                                                </h3>
                                                <span className="text-[13px] font-semibold text-teal-900 tabular-nums">
                                                    {fmt(profitLossData.totalIncome)}
                                                </span>
                                            </div>
                                            <div className="p-4 divide-y divide-gray-100 text-[12px]">
                                                {(profitLossData.income || []).map((row: any) => (
                                                    <div key={row.accountId || row.name} className="flex justify-between items-center py-2">
                                                        <div>
                                                            <p className="font-medium text-gray-900">{row.name}</p>
                                                            <p className="text-[10px] text-gray-400 font-mono">{row.code}</p>
                                                        </div>
                                                        <span className="font-medium tabular-nums text-gray-900">{fmt(row.amount)}</span>
                                                    </div>
                                                ))}
                                                {(profitLossData.income || []).length === 0 && (
                                                    <p className="py-6 text-center text-gray-400 text-[12px]">No income logged for this period.</p>
                                                )}
                                            </div>
                                        </div>

                                        {/* Expenses Breakdown */}
                                        <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                                            <div className="flex items-center justify-between border-b border-gray-100 bg-rose-50/40 px-4 py-3">
                                                <h3 className="text-sm font-semibold text-rose-900 flex items-center gap-1.5">
                                                    <ArrowDownRight size={15} className="text-rose-600" /> Expense Clusters
                                                </h3>
                                                <span className="text-[13px] font-semibold text-rose-900 tabular-nums">
                                                    {fmt(profitLossData.totalExpenses)}
                                                </span>
                                            </div>
                                            <div className="p-4 divide-y divide-gray-100 text-[12px]">
                                                {(profitLossData.expenses || []).map((row: any) => (
                                                    <div key={row.accountId || row.name} className="flex justify-between items-center py-2">
                                                        <div>
                                                            <p className="font-medium text-gray-900">{row.name}</p>
                                                            <p className="text-[10px] text-gray-400 font-mono">{row.code}</p>
                                                        </div>
                                                        <span className="font-medium tabular-nums text-gray-900">{fmt(row.amount)}</span>
                                                    </div>
                                                ))}
                                                {(profitLossData.expenses || []).length === 0 && (
                                                    <p className="py-6 text-center text-gray-400 text-[12px]">No expenses logged for this period.</p>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <div className="rounded-lg border border-gray-200 bg-white p-12 text-center shadow-sm">
                                    <EmptyState title="No Profit & Loss Data" message="Record sales and expenses to generate a statement." />
                                </div>
                            )}
                        </div>
                    )}

                    {/* View: Trial Balance */}
                    {activeTab === 'trial-balance' && (
                        <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                            {trialBalanceData ? (
                                <>
                                    <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50/60 px-4 py-3">
                                        <div className="flex items-center gap-2">
                                            <Scale size={15} className="text-gray-500" />
                                            <div>
                                                <h2 className="text-sm font-semibold text-gray-900">Trial Balance Reconciliation</h2>
                                                <p className="text-[11px] text-gray-500">Summary of total debits and credits across all ledger accounts</p>
                                            </div>
                                        </div>
                                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                                            trialBalanceData.isBalanced
                                                ? 'border-teal-200 bg-teal-50 text-teal-700'
                                                : 'border-red-200 bg-red-50 text-red-700'
                                        }`}>
                                            <CheckCircle2 size={12} />
                                            {trialBalanceData.isBalanced ? 'Balanced' : 'Unbalanced'}
                                        </span>
                                    </div>

                                    <div className="overflow-x-auto">
                                        <table className="min-w-[700px] w-full text-left text-[12px]">
                                            <thead className="bg-gray-50 text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                                                <tr>
                                                    <th className="px-4 py-2.5">Account</th>
                                                    <th className="px-4 py-2.5">Classification</th>
                                                    <th className="px-4 py-2.5 text-right">Debit Balance</th>
                                                    <th className="px-4 py-2.5 text-right">Credit Balance</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100 text-gray-700">
                                                {(trialBalanceData.rows || []).map((row: any) => (
                                                    <tr key={row.accountId || row.name} className="h-10 hover:bg-gray-50/80 transition-colors">
                                                        <td className="px-4 font-medium text-gray-900">{row.name}</td>
                                                        <td className="px-4 text-gray-500 font-mono text-[11px]">{row.code} — {row.type}</td>
                                                        <td className="px-4 text-right font-medium tabular-nums text-gray-900">
                                                            {row.debit > 0 ? fmt(row.debit) : '—'}
                                                        </td>
                                                        <td className="px-4 text-right font-medium tabular-nums text-gray-900">
                                                            {row.credit > 0 ? fmt(row.credit) : '—'}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                            <tfoot className="border-t-2 border-gray-200 bg-gray-50 font-semibold text-gray-900 text-[12px]">
                                                <tr>
                                                    <td colSpan={2} className="px-4 py-2.5 uppercase tracking-wider text-[11px]">Total Balance</td>
                                                    <td className="px-4 py-2.5 text-right tabular-nums">{fmt(trialBalanceData.totalDebit)}</td>
                                                    <td className="px-4 py-2.5 text-right tabular-nums">{fmt(trialBalanceData.totalCredit)}</td>
                                                </tr>
                                            </tfoot>
                                        </table>
                                    </div>
                                </>
                            ) : (
                                <div className="p-12 text-center">
                                    <EmptyState title="Trial Balance Unavailable" message="No posted entries recorded in system." />
                                </div>
                            )}
                        </div>
                    )}

                    {/* View: Balance Sheet */}
                    {activeTab === 'balance-sheet' && (
                        <div className="space-y-6">
                            {balanceSheetData ? (
                                <>
                                    <div className="grid lg:grid-cols-2 gap-6">
                                        {/* Assets */}
                                        <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                                            <div className="flex items-center justify-between border-b border-gray-100 bg-teal-50/40 px-4 py-3">
                                                <h3 className="text-sm font-semibold text-teal-900 flex items-center gap-1.5">
                                                    <Landmark size={15} /> Total Assets
                                                </h3>
                                                <span className="text-[13px] font-semibold text-teal-900 tabular-nums">
                                                    {fmt(balanceSheetData.totalAssets)}
                                                </span>
                                            </div>
                                            <div className="p-4 divide-y divide-gray-100 text-[12px]">
                                                {(balanceSheetData.assets || []).map((item: any) => (
                                                    <div key={item.code} className="flex justify-between items-center py-2">
                                                        <span className="font-medium text-gray-900">{item.name}</span>
                                                        <span className="font-medium tabular-nums text-gray-900">{fmt(item.amount)}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Liabilities & Equity */}
                                        <div className="space-y-6">
                                            <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                                                <div className="flex items-center justify-between border-b border-gray-100 bg-amber-50/40 px-4 py-3">
                                                    <h3 className="text-sm font-semibold text-amber-900">Total Liabilities</h3>
                                                    <span className="text-[13px] font-semibold text-amber-900 tabular-nums">
                                                        {fmt(balanceSheetData.totalLiabilities)}
                                                    </span>
                                                </div>
                                                <div className="p-4 divide-y divide-gray-100 text-[12px]">
                                                    {(balanceSheetData.liabilities || []).map((item: any) => (
                                                        <div key={item.code} className="flex justify-between items-center py-2">
                                                            <span className="font-medium text-gray-900">{item.name}</span>
                                                            <span className="font-medium tabular-nums text-gray-900">{fmt(item.amount)}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>

                                            <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                                                <div className="flex items-center justify-between border-b border-gray-100 bg-purple-50/40 px-4 py-3">
                                                    <h3 className="text-sm font-semibold text-purple-900">Equity & Reserves</h3>
                                                    <span className="text-[13px] font-semibold text-purple-900 tabular-nums">
                                                        {fmt(balanceSheetData.totalEquity)}
                                                    </span>
                                                </div>
                                                <div className="p-4 divide-y divide-gray-100 text-[12px]">
                                                    {(balanceSheetData.equity || []).map((item: any) => (
                                                        <div key={item.code} className="flex justify-between items-center py-2">
                                                            <span className="font-medium text-gray-900">{item.name}</span>
                                                            <span className="font-medium tabular-nums text-gray-900">{fmt(item.amount)}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Reconciliation Card */}
                                    <div className="rounded-lg border border-gray-200 bg-gray-900 p-4 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                        <div>
                                            <p className="text-[11px] text-gray-400 font-medium">Balance Sheet Status</p>
                                            <h4 className="text-[14px] font-semibold mt-0.5">Assets = Liabilities + Equity</h4>
                                        </div>
                                        <div className="text-right">
                                            <span className="text-[11px] text-gray-400 block">Total Obligations + Equity</span>
                                            <span className="text-[16px] font-semibold font-mono">{fmt(balanceSheetData.liabilitiesPlusEquity)}</span>
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <div className="rounded-lg border border-gray-200 bg-white p-12 text-center shadow-sm">
                                    <EmptyState title="Balance Sheet Unavailable" message="No accounting data available to generate balance sheet." />
                                </div>
                            )}
                        </div>
                    )}

                    {/* View: Journal Entries */}
                    {activeTab === 'journal-entries' && (
                        <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                            <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50/60 px-4 py-3">
                                <div>
                                    <h2 className="text-sm font-semibold text-gray-900">Journal Entries Log</h2>
                                    <p className="text-[11px] text-gray-500">Sequential double-entry records</p>
                                </div>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="min-w-[700px] w-full text-left text-[12px]">
                                    <thead className="bg-gray-50 text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                                        <tr>
                                            <th className="px-4 py-2.5">Date & Reference</th>
                                            <th className="px-4 py-2.5">Account Lines</th>
                                            <th className="px-4 py-2.5">Narration</th>
                                            <th className="px-4 py-2.5 text-right">Debit</th>
                                            <th className="px-4 py-2.5 text-right">Credit</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 text-gray-700">
                                        {journalData.length > 0 ? (
                                            journalData.map((journal: any) => (
                                                <React.Fragment key={journal.id}>
                                                    <tr className="bg-gray-50/40">
                                                        <td className="px-4 py-2 font-medium text-gray-900">
                                                            {new Date(journal.date).toLocaleDateString('en-IN')}
                                                            <span className="block font-mono text-[10px] text-gray-400 font-normal">
                                                                Ref: {journal.reference || '—'}
                                                            </span>
                                                        </td>
                                                        <td colSpan={2} className="px-4 py-2 text-[12px] text-gray-600">
                                                            {journal.narration || 'General Journal Entry'}
                                                        </td>
                                                        <td colSpan={2} className="px-4 py-2 text-right">
                                                            <span className="inline-flex rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-medium text-teal-700">
                                                                {journal.status || 'POSTED'}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                    {(journal.lines || []).map((line: any) => (
                                                        <tr key={line.id} className="hover:bg-gray-50/80">
                                                            <td className="px-4 py-1.5 text-gray-400 text-[11px]">↳</td>
                                                            <td className="px-4 py-1.5 font-medium text-gray-800">
                                                                {line.account?.name}
                                                                <span className="ml-2 font-mono text-[10px] text-gray-400 font-normal">{line.account?.code}</span>
                                                            </td>
                                                            <td className="px-4 py-1.5 text-gray-500">{line.narration || '—'}</td>
                                                            <td className="px-4 py-1.5 text-right font-medium tabular-nums text-gray-900">
                                                                {line.debit > 0 ? fmt(line.debit) : '—'}
                                                            </td>
                                                            <td className="px-4 py-1.5 text-right font-medium tabular-nums text-gray-900">
                                                                {line.credit > 0 ? fmt(line.credit) : '—'}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </React.Fragment>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan={5} className="p-12 text-center text-gray-500">
                                                    <EmptyState title="No Journal Entries" message="No manual or automated journal records in selected range." />
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* View: General Ledger */}
                    {activeTab === 'general-ledger' && (
                        <div className="space-y-6">
                            {/* Account Selector + Opening/Closing Balances in one clean card */}
                            <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div className="flex-1 ">
                                    <label className="text-[11px] font-medium text-gray-500 block mb-1">Select Ledger Account</label>
                                    <div className="relative">
                                        <select 
                                            value={selectedLedgerAccountId} 
                                            onChange={(e) => setSelectedLedgerAccountId(e.target.value)}
                                            className="h-9 w-full rounded-md border border-gray-200 bg-white px-3 pr-8 text-[13px] font-medium text-gray-900 outline-none focus:border-teal-500 cursor-pointer appearance-none shadow-sm"
                                        >
                                            {accountsData.map(a => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
                                        </select>
                                        <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                    </div>
                                </div>

                                {generalLedgerData && (
                                    <div className="flex items-center gap-2">
                                        <div className="rounded-md border border-gray-200 bg-gray-50 px-3.5 py-1.5 text-right">
                                            <span className="text-[10px] text-gray-500 font-medium block">Opening Balance</span>
                                            <span className="text-[13px] font-semibold text-gray-900 font-sans tabular-nums">{fmt(generalLedgerData.openingBalance || 0)}</span>
                                        </div>
                                        <div className="rounded-md border border-teal-200 bg-teal-50/70 px-3.5 py-1.5 text-right">
                                            <span className="text-[10px] text-teal-700 font-medium block">Closing Balance</span>
                                            <span className="text-[13px] font-semibold text-teal-900 font-sans tabular-nums">{fmt(generalLedgerData.closingBalance || 0)}</span>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Ledger Entries Table */}
                            <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                                <div className="overflow-x-auto">
                                    <table className="min-w-[700px] w-full text-left text-[12px]">
                                        <thead className="bg-gray-50 text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                                            <tr>
                                                <th className="px-4 py-2.5">Date</th>
                                                <th className="px-4 py-2.5">Reference</th>
                                                <th className="px-4 py-2.5">Narration</th>
                                                <th className="px-4 py-2.5 text-right">Debit</th>
                                                <th className="px-4 py-2.5 text-right">Credit</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100 text-gray-700">
                                            {generalLedgerData && (generalLedgerData.entries || []).length > 0 ? (
                                                generalLedgerData.entries.map((ent: any) => (
                                                    <tr key={ent.id} className="h-10 hover:bg-gray-50/80 transition-colors">
                                                        <td className="px-4 text-gray-500 whitespace-nowrap">
                                                            {new Date(ent.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                                        </td>
                                                        <td className="px-4 font-mono font-medium text-teal-600">{ent.reference || '—'}</td>
                                                        <td className="px-4 text-gray-700 truncate">{ent.narration || '—'}</td>
                                                        <td className="px-4 text-right font-medium tabular-nums text-gray-900">{ent.debit > 0 ? fmt(ent.debit) : '—'}</td>
                                                        <td className="px-4 text-right font-medium tabular-nums text-gray-900">{ent.credit > 0 ? fmt(ent.credit) : '—'}</td>
                                                    </tr>
                                                ))
                                            ) : (
                                                <tr>
                                                    <td colSpan={5} className="p-12 text-center text-gray-500">
                                                        <EmptyState title="No Ledger Entries" message="No posted activity found for the selected account in this date range." />
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* View: Cash Flow */}
                    {activeTab === 'cash-flow' && (
                        <div className="rounded-lg border border-gray-200 bg-white p-12 shadow-sm text-center">
                            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-md bg-teal-50 text-teal-600 mb-3">
                                <PieChart size={20} />
                            </div>
                            <h3 className="text-[15px] font-semibold text-gray-900">Cash Flow Statement</h3>
                            <p className="mx-auto mt-1 text-[12px] text-gray-500">
                                Comprehensive cash flow statement generated automatically from posted double-entry journals and bank account feeds.
                            </p>
                            <Button
                                variant="outline"
                                size="sm"
                                className="mt-4 h-9 rounded-md px-3 text-[12px] border-gray-200"
                                onClick={() => handleTabChange('profit-loss')}
                            >
                                View Profit & Loss
                            </Button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

export default function AccountsPage() {
    return (
        <Suspense fallback={<div className="flex min-h-[420px] items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-teal-600" /></div>}>
            <AccountsPageContent />
        </Suspense>
    );
}
