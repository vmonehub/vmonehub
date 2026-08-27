'use client';
import React, { useState, useEffect, Suspense, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useSystemState } from '@/context/SystemStateContext';
import { useTenantCapabilities } from '@/context/TenantCapabilitiesContext';
import { ErrorState } from '@/components/system-states/ErrorState';
import { ModuleLockedState } from '@/components/system-states/ModuleLockedState';
import { EmptyState } from '@/components/system-states/EmptyState';
import { PremiumKpiCard } from '@/components/dashboard/premium';
import { 
    BookOpen, 
    FolderArchive, 
    ArrowUpRight, 
    ArrowDownRight, 
    Activity, 
    CalendarDays, 
    Download, 
    Filter, 
    FileText, 
    BarChart3, 
    Receipt, 
    Scale, 
    Search,
    TrendingUp,
    TrendingDown,
    ShieldCheck,
    Landmark,
    PieChart,
    ChevronDown,
    Plus,
    Info
} from 'lucide-react';
import { Button } from '@/components/ui/Button';

const ACCOUNT_TAB_LIST = [
    'chart-of-accounts',
    'journal-entries',
    'general-ledger',
    'profit-loss',
    'balance-sheet',
    'trial-balance',
    'cash-flow',
] as const;

const ACCOUNT_TABS = new Set<string>(ACCOUNT_TAB_LIST);

function AccountsPageContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { hasCapability, loadingCapabilities } = useTenantCapabilities();
    const { state, showServerError, resetState } = useSystemState();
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

    const [dateRange, setDateRange] = useState({ start: '', end: '' });
    const [loading, setLoading] = useState(false);
    
    // Data States
    const [accountsData, setAccountsData] = useState<any[]>([]);
    const [journalData, setJournalData] = useState<any[]>([]);
    const [trialBalanceData, setTrialBalanceData] = useState<any>(null);
    const [profitLossData, setProfitLossData] = useState<any>(null);
    const [balanceSheetData, setBalanceSheetData] = useState<any>(null);
    const [cashFlowData, setCashFlowData] = useState<any>(null);
    const [generalLedgerData, setGeneralLedgerData] = useState<any>(null);
    const [selectedLedgerAccountId, setSelectedLedgerAccountId] = useState('');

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
            console.error(e);
            return null;
        }
    }, [API_URL, getToken]);

    useEffect(() => {
        const load = async () => {
            setLoading(true);
            const params = { startDate: dateRange.start, endDate: dateRange.end };

            try {
                if (activeTab === 'chart-of-accounts') {
                    const data = await accountingApiCall('chart-of-accounts');
                    if (data) setAccountsData(data);
                } else if (activeTab === 'journal-entries') {
                    const data = await accountingApiCall('journal-entries', params);
                    if (data) setJournalData(data);
                } else if (activeTab === 'trial-balance') {
                    const data = await accountingApiCall('trial-balance', { endDate: dateRange.end });
                    if (data) setTrialBalanceData(data);
                } else if (activeTab === 'profit-loss') {
                    const data = await accountingApiCall('profit-loss', params);
                    if (data) setProfitLossData(data);
                } else if (activeTab === 'balance-sheet') {
                    const data = await accountingApiCall('balance-sheet', { endDate: dateRange.end });
                    if (data) setBalanceSheetData(data);
                } else if (activeTab === 'cash-flow') {
                    const data = await accountingApiCall('cash-flow', params);
                    if (data) setCashFlowData(data);
                } else if (activeTab === 'general-ledger') {
                    let accs = accountsData;
                    if (!accs.length) {
                        accs = await accountingApiCall('chart-of-accounts') || [];
                        setAccountsData(accs);
                    }
                    const accountId = selectedLedgerAccountId || accs?.[0]?.id;
                    if (accountId) {
                        if (accountId !== selectedLedgerAccountId) setSelectedLedgerAccountId(accountId);
                        const data = await accountingApiCall('general-ledger', { accountId, ...params });
                        if (data) setGeneralLedgerData(data);
                    }
                }
            } catch (err) {
                // UI Mock failover handled implicitly by empty lists / null states
            }
            setLoading(false);
        };
        load();
    }, [activeTab, dateRange, selectedLedgerAccountId, accountingApiCall, accountsData]);

    const fmt = (val: number) => `₹ ${(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    if (state === 'ERROR') {
        return <div className="h-full flex items-center justify-center -mt-20"><ErrorState onRetry={() => resetState()} /></div>;
    }
    if (!loadingCapabilities && (!canUseReports || !canUseAdvancedReports)) {
        return <ModuleLockedState moduleName="Accounts & Deep Reports" reason="Requires Advanced Accounting Pack upgrade." />;
    }

    return (
        <div className="flex flex-col h-full animate-fade-in relative z-10 w-full overflow-hidden pb-12">
            
            {/* Sticky Glass Header */}
            <div className="bg-background/80 backdrop-blur-xl border border-border rounded-xl p-5 mx-8 mt-8 shadow-xl shadow-black/[0.02] flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div>
                    <h1 className="text-sm font-black text-[var(--text-primary)] uppercase tracking-[0.25em]">Accounting Command</h1>
                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-[var(--text-muted)])] mt-1.5 flex items-center gap-2">
                        <Activity size={12} className="text-emerald-500" /> Double-Entry Ledger & Financial Synthesis
                    </p>
                </div>
                
                <div className="flex flex-wrap items-center gap-4">
                    <div className="flex items-center gap-1.5 bg-[var(--card-bg)] border border-[var(--card-border)] rounded-lg h-[34px] px-3">
                        <CalendarDays size={14} className="text-[var(--text-muted)]" />
                        <div className="flex items-center gap-2">
                            <input 
                                type="date" 
                                className="bg-transparent border-none text-[10px] font-bold uppercase focus:ring-0 outline-none text-[var(--text-primary)] cursor-pointer" 
                                value={dateRange.start}
                                onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))} 
                            />
                            <span className="text-[var(--text-muted)] font-black text-caption">TO</span>
                            <input 
                                type="date" 
                                className="bg-transparent border-none text-[10px] font-bold uppercase focus:ring-0 outline-none text-[var(--text-primary)] cursor-pointer" 
                                value={dateRange.end}
                                onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))} 
                            />
                        </div>
                    </div>
                    
                    <div className="flex items-center gap-2">
                        <Button 
                            variant="cosmos" 
                            className="text-xs font-bold uppercase tracking-wider gap-2 h-9 px-4 rounded-lg shadow-sm"
                            leftIcon={<Plus size={16} />}
                        >
                            New Entry
                        </Button>
                        <Button 
                            variant="fresh" 
                            className="text-xs font-bold uppercase tracking-wider gap-2 h-9 px-4 rounded-lg shadow-sm"
                            leftIcon={<Download size={16} />}
                        >
                            Snapshot
                        </Button>
                    </div>
                </div>
            </div>

            {/* Sub-Navigation (Tab Bar) */}
            <div className="mx-8 mt-6 flex items-center gap-1.5 p-1.5 bg-[var(--bg-secondary)] border border-[var(--card-border)] rounded-lg overflow-x-auto hide-scrollbar">
                {ACCOUNT_TAB_LIST.map(tab => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`flex items-center px-3 py-2 rounded-md text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition-all ${
                            activeTab === tab 
                                ? 'bg-slate-900 text-white shadow-lg shadow-slate-900/20' 
                                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-background hover:shadow-sm'
                        }`}
                    >
                        {tab.replace(/-/g, ' ')}
                    </button>
                ))}
            </div>

            <div className="flex-1 overflow-auto px-8 pt-8 pb-12 custom-scrollbar">
                <div className="max-w-[1600px] mx-auto">
                    
                    {loading ? (
                         <div className="flex flex-col items-center justify-center p-32 gap-5 bg-background rounded-xl border border-border shadow-xl shadow-black/[0.02]">
                            <div className="relative">
                                <div className="animate-spin rounded-xl h-16 w-16 border-t-2 border-slate-900"></div>
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <Activity className="text-[var(--text-primary)] animate-pulse" size={24} />
                                </div>
                            </div>
                            <span className="text-caption font-black text-[var(--text-primary)] animate-pulse uppercase tracking-[0.3em]">Synthesizing Ledgers...</span>
                         </div>
                    ) : (
                        <div className="animate-fade-in space-y-8">

                            {/* Chart of Accounts */}
                            {activeTab === 'chart-of-accounts' && (
                                <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                                    <div className="p-5 border-b border-border flex justify-between items-center bg-surface/50">
                                        <div>
                                            <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase">Canonical Chart of Accounts</h3>
                                            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-[var(--text-muted)])] mt-1">Institutional Ledger Hierarchy</p>
                                        </div>
                                        <div className="relative w-64">
                                            <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                                            <input 
                                                type="text" 
                                                placeholder="SEARCH ACCOUNTS..." 
                                                className="w-full bg-background border border-border rounded-xl pl-10 pr-4 py-2.5 text-caption font-black uppercase focus:ring-4 focus:ring-slate-500/5 outline-none"
                                            />
                                        </div>
                                    </div>
                                    <div className="overflow-x-auto min-h-[400px]">
                                        <table className="w-full text-left border-collapse">
                                            <thead>
                                                <tr className="border-b border-border bg-surface/30">
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Code</th>
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Entity Name</th>
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Category</th>
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Sub-Type</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {accountsData.length > 0 ? accountsData.map((act) => (
                                                    <tr key={act.id} className="group border-b border-border last:border-0 hover:bg-surface transition-all">
                                                        <td className="p-5 font-black text-[var(--text-primary)] font-mono text-sm tracking-tight">{act.code}</td>
                                                        <td className="p-5">
                                                            <p className="text-xs font-black text-[var(--text-primary)] uppercase">{act.name}</p>
                                                            <p className="text-caption font-bold text-[var(--text-muted)] uppercase mt-1">Level 1 Objective</p>
                                                        </td>
                                                        <td className="p-5">
                                                            <span className="px-3 py-1 rounded-xl bg-slate-100 text-caption font-black text-slate-600 uppercase tracking-widest">
                                                                {act.category}
                                                            </span>
                                                        </td>
                                                        <td className="p-5">
                                                            <div className="flex items-center gap-2 text-[var(--text-muted)]">
                                                                <FolderArchive size={12} />
                                                                <span className="text-[10px] font-bold uppercase tracking-[0.12em]">{act.type}</span>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                )) : (
                                                    <tr>
                                                        <td colSpan={4} className="p-32 text-center">
                                                            <EmptyState title="No Ledger Entities Found" message="Configure your accounting structure in enterprise settings." />
                                                        </td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}

                            {/* Profit & Loss */}
                            {activeTab === 'profit-loss' && profitLossData && (
                                <div className="space-y-8">
                                    <section className="grid gap-5 sm:grid-cols-3">
                                        <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                                            <PremiumKpiCard label="Cumulative Revenue" value={fmt(profitLossData.totalIncome)} tone="teal" meta="Operating Performance" icon={<TrendingUp size={24} className="text-teal-500" />} />
                                        </div>
                                        <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                                            <PremiumKpiCard label="Burn / Expenses" value={fmt(profitLossData.totalExpenses)} tone="neutral" meta="Direct & Indirect Cost" icon={<TrendingDown size={24} className="text-rose-500" />} />
                                        </div>
                                        <div className="bg-background rounded-xl p-5 border border-border shadow-xl shadow-black/[0.02]">
                                            <PremiumKpiCard label="Bottom Line" value={fmt(profitLossData.netProfit)} tone="gradient" meta={`Net Margin: ${profitLossData.netMarginPercent}%`} icon={<ShieldCheck size={24} className="text-indigo-500" />} />
                                        </div>
                                    </section>
                                    
                                    <div className="grid lg:grid-cols-2 gap-5">
                                        <div className="bg-background rounded-xl border border-border shadow-xl shadow-black/[0.02] overflow-hidden">
                                            <div className="px-8 py-6 border-b border-border flex items-center justify-between bg-teal-50/50">
                                                <h3 className="font-black text-teal-900 text-sm uppercase tracking-tight flex items-center gap-2"><ArrowUpRight size={18} className="text-teal-500" /> Revenue Verticals</h3>
                                            </div>
                                            <div className="p-5 space-y-6">
                                                {profitLossData.income.map((row: any) => (
                                                    <div key={row.accountId} className="flex justify-between items-center border-b border-slate-100 pb-4 last:border-0 group">
                                                        <div>
                                                            <p className="text-caption font-black text-[var(--text-primary)] uppercase tracking-tight">{row.name}</p>
                                                            <p className="text-caption font-bold text-[var(--text-muted)] uppercase font-mono mt-1">{row.code}</p>
                                                        </div>
                                                        <span className="font-mono text-xs font-black text-[var(--text-primary)] group-hover:text-teal-600 transition-colors">{fmt(row.amount)}</span>
                                                    </div>
                                                ))}
                                                {profitLossData.income.length === 0 && <div className="text-center text-[var(--text-muted)] py-8 font-black text-caption uppercase tracking-widest italic opacity-50">Zero Revenue Events</div>}
                                            </div>
                                        </div>

                                        <div className="bg-background rounded-xl border border-border shadow-xl shadow-black/[0.02] overflow-hidden">
                                            <div className="px-8 py-6 border-b border-border flex items-center justify-between bg-rose-50/50">
                                                <h3 className="font-black text-rose-900 text-sm uppercase tracking-tight flex items-center gap-2"><ArrowDownRight size={18} className="text-rose-500" /> Expense Clusters</h3>
                                            </div>
                                            <div className="p-5 space-y-6">
                                                {profitLossData.expenses.map((row: any) => (
                                                    <div key={row.accountId} className="flex justify-between items-center border-b border-slate-100 pb-4 last:border-0 group">
                                                         <div>
                                                            <p className="text-caption font-black text-[var(--text-primary)] uppercase tracking-tight">{row.name}</p>
                                                            <p className="text-caption font-bold text-[var(--text-muted)] uppercase font-mono mt-1">{row.code}</p>
                                                        </div>
                                                        <span className="font-mono text-xs font-black text-[var(--text-primary)] group-hover:text-rose-600 transition-colors">{fmt(row.amount)}</span>
                                                    </div>
                                                ))}
                                                {profitLossData.expenses.length === 0 && <div className="text-center text-[var(--text-muted)] py-8 font-black text-caption uppercase tracking-widest italic opacity-50">No Expenditure Logged</div>}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Trial Balance */}
                            {activeTab === 'trial-balance' && trialBalanceData && (
                                <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                                    <div className="p-5 border-b border-border flex justify-between items-center bg-surface/50">
                                        <div className="flex items-center gap-3">
                                            <div className="p-3 bg-background rounded-xl shadow-sm border border-slate-100">
                                                <Scale size={20} className="text-orange-500" />
                                            </div>
                                            <div>
                                                <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase">Equilibrium Analysis</h3>
                                                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-[var(--text-muted)])] mt-1">Trial Balance Reconciliation</p>
                                            </div>
                                        </div>
                                        <div className={`text-caption font-black h-[42px] px-5 rounded-xl border tracking-widest uppercase items-center flex gap-2 ${trialBalanceData.isBalanced ? 'bg-success/10 border-emerald-100 text-success' : 'bg-rose-50 border-rose-100 text-rose-600'}`}>
                                            <ShieldCheck size={14} /> {trialBalanceData.isBalanced ? 'AUDIT RECONCILIATION PASSED' : 'OUT-OF-BALANCE DETECTED'}
                                        </div>
                                    </div>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse min-h-[400px]">
                                            <thead>
                                                <tr className="border-b border-border bg-surface/30">
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">Economic Category</th>
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right">Debit Assets / Exp</th>
                                                    <th className="p-5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] text-right">Credit Liab / Equity</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {trialBalanceData.rows.map((row: any) => (
                                                    <tr key={row.accountId} className="group border-b border-border last:border-0 hover:bg-surface transition-all font-mono">
                                                        <td className="p-5">
                                                            <div className="text-xs font-black text-[var(--text-primary)] uppercase font-sans tracking-tight">{row.name}</div>
                                                            <div className="text-caption text-[var(--text-muted)] font-black uppercase mt-1">{row.code} — {row.type}</div>
                                                        </td>
                                                        <td className="p-5 text-right font-black text-xs text-[var(--text-primary)] tracking-tight">{row.debit > 0 ? fmt(row.debit) : '—'}</td>
                                                        <td className="p-5 text-right font-black text-xs text-[var(--text-primary)] tracking-tight">{row.credit > 0 ? fmt(row.credit) : '—'}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                            <tfoot className="bg-slate-900">
                                                <tr className="font-black">
                                                    <td className="p-5 uppercase tracking-[0.3em] text-caption text-white/50">Combined Aggregates</td>
                                                    <td className="p-5 text-right font-mono text-base text-white tracking-tighter">{fmt(trialBalanceData.totalDebit)}</td>
                                                    <td className="p-5 text-right font-mono text-base text-white tracking-tighter">{fmt(trialBalanceData.totalCredit)}</td>
                                                </tr>
                                            </tfoot>
                                        </table>
                                    </div>
                                </div>
                            )}

                            {/* Balance Sheet */}
                            {activeTab === 'balance-sheet' && balanceSheetData && (
                                <div className="space-y-8">
                                    <div className="grid lg:grid-cols-2 gap-5">
                                        {/* Assets */}
                                        <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                                            <div className="px-8 py-6 border-b border-border flex items-center justify-between bg-success/10/50">
                                                <h3 className="font-black text-emerald-900 text-sm uppercase tracking-tight flex items-center gap-2"><Landmark size={18} /> Assets Portfolio</h3>
                                                <span className="font-mono font-black text-success text-lg tracking-tighter">{fmt(balanceSheetData.totalAssets)}</span>
                                            </div>
                                            <div className="p-5 space-y-6 min-h-[500px]">
                                                {balanceSheetData.assets.map((item: any) => (
                                                    <div key={item.code} className="flex justify-between items-center border-b border-slate-100 pb-4 last:border-0 group">
                                                        <span className="text-caption font-black text-[var(--text-primary)] uppercase tracking-tight">{item.name}</span>
                                                        <span className="font-mono text-xs font-black text-[var(--text-primary)] transition-all group-hover:scale-105">{fmt(item.amount)}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Liabilities & Equity */}
                                        <div className="space-y-8">
                                            <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                                                <div className="px-8 py-6 border-b border-border flex items-center justify-between bg-rose-50/50">
                                                    <h3 className="font-black text-rose-900 text-sm uppercase tracking-tight">Obligations</h3>
                                                    <span className="font-mono font-black text-rose-600 text-lg tracking-tighter">{fmt(balanceSheetData.totalLiabilities)}</span>
                                                </div>
                                                <div className="p-5 space-y-5">
                                                    {balanceSheetData.liabilities.map((item: any) => (
                                                        <div key={item.code} className="flex justify-between border-b border-slate-100 border-dashed pb-3 last:border-0 group">
                                                            <span className="text-caption font-black text-[var(--text-primary)] uppercase tracking-widest">{item.name}</span>
                                                            <span className="font-mono text-caption font-black group-hover:text-rose-600 transition-colors">{fmt(item.amount)}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>

                                            <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                                                <div className="px-8 py-6 border-b border-border flex items-center justify-between bg-indigo-50/50">
                                                    <h3 className="font-black text-indigo-900 text-sm uppercase tracking-tight">Shareholders Equity</h3>
                                                    <span className="font-mono font-black text-indigo-600 text-lg tracking-tighter">{fmt(balanceSheetData.totalEquity)}</span>
                                                </div>
                                                <div className="p-5 space-y-5">
                                                    {balanceSheetData.equity.map((item: any) => (
                                                        <div key={item.code} className="flex justify-between border-b border-slate-100 border-dashed pb-3 last:border-0 group">
                                                            <span className={`text-[10px] font-bold uppercase tracking-[0.12em] ${item.code === 'CURR-PNL' ? 'text-teal-600 animate-pulse' : 'text-[var(--text-primary)]'}`}>{item.name} {item.code === 'CURR-PNL' && '— LIVE'}</span>
                                                            <span className="font-mono text-caption font-black">{fmt(item.amount)}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="p-5 bg-slate-900 rounded-xl shadow-2xl flex flex-col md:flex-row md:items-center justify-between gap-5 overflow-hidden relative">
                                        <div className="absolute top-0 right-0 p-6 opacity-[0.03] rotate-12 -mr-16 -mt-16 bg-background rounded-xl"></div>
                                        <div className="relative z-10 text-center md:text-left">
                                            <span className="text-caption font-black text-[var(--text-muted)] uppercase tracking-[0.4em] block mb-2">Aggregated Summary</span>
                                            <h3 className="text-xl font-black text-white tracking-tight uppercase">Net Capital Employed</h3>
                                        </div>
                                        <div className="relative z-10 flex flex-col items-center md:items-end">
                                             <span className="text-caption font-black text-indigo-400 uppercase tracking-widest mb-1">TOTAL LIABILITIES + EQUITY</span>
                                             <span className="text-3xl font-black text-white tracking-tighter font-mono">{fmt(balanceSheetData.liabilitiesPlusEquity)}</span>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Journal Entries */}
                            {activeTab === 'journal-entries' && (
                                <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                                    <div className="p-5 border-b border-border bg-surface/50 flex justify-between items-center">
                                         <div>
                                            <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase">Sequence of Record</h3>
                                            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-[var(--text-muted)])] mt-1">Double-Entry Journal Logs</p>
                                        </div>
                                        <Button variant="fresh" className="text-xs font-bold uppercase tracking-wider gap-2 h-9 px-4 rounded-lg shadow-sm" leftIcon={<Plus size={14} />}>Add Entry</Button>
                                    </div>
                                    <div className="overflow-x-auto min-h-[400px]">
                                        <table className="w-full text-left border-collapse min-w-[1000px]">
                                            <thead>
                                                <tr className="bg-surface/30 border-b border-border font-black text-[var(--text-muted)] text-caption uppercase tracking-widest">
                                                    <th className="p-5">Chronology / Ref</th>
                                                    <th className="p-5">Description & Attribution</th>
                                                    <th className="p-5">State</th>
                                                    <th className="p-5 text-right">Debit Balance</th>
                                                    <th className="p-5 text-right">Credit Balance</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {journalData.map((journal: any) => (
                                                    <React.Fragment key={journal.id}>
                                                        <tr className="bg-surface/20">
                                                            <td className="p-5 font-black text-[var(--text-primary)] text-xs">
                                                                <div>{new Date(journal.date).toLocaleDateString('en-IN')}</div>
                                                                <div className="text-caption text-teal-600 font-mono mt-1 uppercase tracking-tight">ID: {journal.reference}</div>
                                                            </td>
                                                            <td className="p-5 italic text-[var(--text-muted)] font-medium text-xs tracking-tight line-clamp-2 max-w-sm">{journal.narration}</td>
                                                            <td className="p-5">
                                                                <span className="inline-flex px-3 py-1 rounded-xl text-caption font-black bg-success/10 text-success border border-emerald-100 uppercase tracking-widest animate-pulse">
                                                                    {journal.status}
                                                                </span>
                                                            </td>
                                                            <td colSpan={2}></td>
                                                        </tr>
                                                        {journal.lines.map((line: any) => (
                                                            <tr key={line.id} className="border-b border-border last:border-0 hover:bg-surface transition-subtle">
                                                                <td className="p-4 pl-12">
                                                                    <div className="flex items-center gap-3">
                                                                         <div className={`w-1.5 h-1.5 rounded-xl ${line.debit > 0 ? 'bg-indigo-400' : 'bg-slate-300'}`}></div>
                                                                         <div>
                                                                            <p className="text-caption font-black text-[var(--text-primary)] uppercase tracking-tight">{line.account?.name}</p>
                                                                            <p className="text-caption font-bold text-[var(--text-muted)] font-mono mt-1">{line.account?.code}</p>
                                                                         </div>
                                                                    </div>
                                                                </td>
                                                                <td colSpan={2}></td>
                                                                <td className="p-4 text-right font-mono text-xs font-black text-[var(--text-primary)]">{line.debit > 0 ? fmt(line.debit) : '—'}</td>
                                                                <td className="p-4 text-right font-mono text-xs font-black text-[var(--text-primary)]">{line.credit > 0 ? fmt(line.credit) : '—'}</td>
                                                            </tr>
                                                        ))}
                                                    </React.Fragment>
                                                ))}
                                                {journalData.length === 0 && (
                                                    <tr>
                                                        <td colSpan={5} className="p-32 text-center">
                                                            <EmptyState title="No Records Available" message="Start by posting your first manual journal entry." />
                                                        </td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}

                            {/* General Ledger */}
                            {activeTab === 'general-ledger' && generalLedgerData && (
                                <div className="space-y-8">
                                    <div className="p-5 bg-background rounded-xl border border-border shadow-xl shadow-black/[0.02] flex flex-col md:flex-row md:items-center justify-between gap-5">
                                        <div className="flex-1 max-w-sm">
                                            <label className="text-caption font-black text-[var(--text-muted)] uppercase tracking-widest mb-2 block">SELECTED ENTITY</label>
                                            <div className="relative group">
                                                <select 
                                                    value={selectedLedgerAccountId} 
                                                    onChange={(e) => setSelectedLedgerAccountId(e.target.value)}
                                                    className="w-full bg-surface border border-border rounded-xl h-[42px] px-5 text-xs font-black uppercase appearance-none focus:ring-4 focus:ring-slate-900/5 outline-none cursor-pointer group-hover:border-border-hover transition-all"
                                                >
                                                    {accountsData.map(a => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
                                                </select>
                                                <ChevronDown size={14} className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                                            </div>
                                        </div>
                                        <div className="flex gap-4">
                                            <div className="bg-slate-900 border border-slate-800 h-[42px] px-6 rounded-xl shadow-lg shadow-slate-900/10">
                                                <p className="text-caption text-[var(--text-muted)] font-black uppercase tracking-[0.2em] mb-1">OPENING BALANCE</p>
                                                <p className="font-mono text-lg font-black text-white">{fmt(generalLedgerData.openingBalance)}</p>
                                            </div>
                                            <div className="bg-emerald-600 border border-emerald-500 h-[42px] px-6 rounded-xl shadow-lg shadow-emerald-600/10">
                                                <p className="text-caption text-emerald-100 font-black uppercase tracking-[0.2em] mb-1">REAL-TIME CLOSING</p>
                                                <p className="font-mono text-lg font-black text-white">{fmt(generalLedgerData.closingBalance)}</p>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="bg-background rounded-xl border border-border overflow-hidden shadow-xl shadow-black/[0.02]">
                                        <div className="overflow-x-auto min-h-[400px]">
                                            <table className="w-full text-left border-collapse border-spacing-0">
                                                <thead>
                                                    <tr className="bg-surface/30 border-b border-border text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                                                        <th className="p-5">Date</th>
                                                        <th className="p-5">Account Ref</th>
                                                        <th className="p-5">Narration Cluster</th>
                                                        <th className="p-5 text-right">Debit</th>
                                                        <th className="p-5 text-right">Credit</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {generalLedgerData.entries.map((ent: any) => (
                                                        <tr key={ent.id} className="group border-b border-border last:border-0 hover:bg-surface transition-all font-mono">
                                                            <td className="p-5 font-sans text-xs font-black text-[var(--text-primary)] uppercase">
                                                                {new Date(ent.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                                            </td>
                                                            <td className="p-5 text-xs font-black text-success">{ent.reference}</td>
                                                            <td className="p-5 text-xs font-medium text-[var(--text-muted)] font-sans tracking-tight leading-relaxed max-w-sm">{ent.narration}</td>
                                                            <td className="p-5 text-right text-xs font-black text-[var(--text-primary)] tracking-tight">{ent.debit > 0 ? fmt(ent.debit) : '—'}</td>
                                                            <td className="p-5 text-right text-xs font-black text-[var(--text-primary)] tracking-tight">{ent.credit > 0 ? fmt(ent.credit) : '—'}</td>
                                                        </tr>
                                                    ))}
                                                    {generalLedgerData.entries.length === 0 && (
                                                        <tr>
                                                            <td colSpan={5} className="p-32 text-center">
                                                                <div className="flex flex-col items-center gap-4 opacity-40">
                                                                    <BookOpen size={48} />
                                                                    <p className="text-caption font-black uppercase tracking-[0.3em]">Institutional Records Vacant</p>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Cash Flow */}
                            {(activeTab === 'cash-flow') && (
                                <div className="bg-background rounded-xl p-24 border border-border shadow-xl shadow-black/[0.02] text-center flex flex-col items-center gap-5">
                                    <div className="w-24 h-24 bg-surface rounded-xl flex items-center justify-center border border-dashed border-border">
                                        <PieChart size={40} className="text-slate-300" />
                                    </div>
                                    <div>
                                        <h3 className="text-lg font-bold text-[var(--text-primary)] uppercase tracking-tight mb-2">Cash Flow Synthesis Engine</h3>
                                        <p className="text-caption font-black text-[var(--text-muted)] uppercase tracking-widest max-w-sm mx-auto leading-relaxed">
                                            The cash flow analysis algorithm is processing your double-entry historical data. 
                                            Profit & Loss and Trial Balance are currently available for immediate audit.
                                        </p>
                                    </div>
                                    <Button variant="cosmos" className="px-10 h-11 text-caption font-black uppercase tracking-[0.2em]" onClick={() => setActiveTab('profit-loss')}>Review Bottom Line</Button>
                                </div>
                            )}

                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

export default function AccountsPage() {
    return (
        <Suspense fallback={<div className="h-full flex items-center justify-center animate-pulse"><div className="w-10 h-10 border-4 border-slate-900 border-t-transparent rounded-xl animate-spin"></div></div>}>
            <AccountsPageContent />
        </Suspense>
    );
}
