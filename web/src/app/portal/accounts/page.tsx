'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { GlassTable } from '@/components/ui/GlassTable';
import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useSystemState } from '@/context/SystemStateContext';
import { useTenantCapabilities } from '@/context/TenantCapabilitiesContext';
import { ErrorState } from '@/components/system-states/ErrorState';
import { EmptyState } from '@/components/system-states/EmptyState';
import { ModuleLockedState } from '@/components/system-states/ModuleLockedState';

const ACCOUNT_TAB_LIST = [
    'chart-of-accounts',
    'journal-entries',
    'general-ledger',
    'trial-balance',
    'balance-sheet',
    'cash-flow',
    'bank-reconciliation',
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
            router.replace(`/portal/reports?tab=${tab}`);
            return;
        }
        setActiveTab(tab);
    }, [searchParams, router]);

    const [dateRange, setDateRange] = useState({ start: '', end: '' });
    const [loading, setLoading] = useState(false);
    const [accountsData, setAccountsData] = useState<any[]>([]);
    const [journalData, setJournalData] = useState<any[]>([]);
    const [trialBalanceData, setTrialBalanceData] = useState<any>(null);
    const [balanceSheetData, setBalanceSheetData] = useState<any>(null);
    const [cashFlowData, setCashFlowData] = useState<any>(null);
    const [generalLedgerData, setGeneralLedgerData] = useState<any>(null);
    const [bankReconciliationData, setBankReconciliationData] = useState<any>(null);
    const [selectedLedgerAccountId, setSelectedLedgerAccountId] = useState('');
    const [selectedBankAccountId, setSelectedBankAccountId] = useState('');

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
    const getToken = () => localStorage.getItem('token');

    const accountingApiCall = async (endpoint: string, params: any = {}) => {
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
            return null;
        } catch (e) {
            console.error(e);
            showServerError();
            return null;
        }
    };

    useEffect(() => {
        const load = async () => {
            setLoading(true);
            const params = { startDate: dateRange.start, endDate: dateRange.end };

            if (activeTab === 'chart-of-accounts') {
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
    }, [activeTab, dateRange, selectedLedgerAccountId, selectedBankAccountId]);

    const fmt = (val: number) => `₹ ${(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const accountDescriptions: Record<string, string> = {
        'chart-of-accounts': 'Maintain your account heads for double-entry bookkeeping.',
        'journal-entries': 'Posted voucher entries with debit/credit lines.',
        'general-ledger': 'Account-wise ledger movement and running balance.',
        'trial-balance': 'Debit and credit summary as of selected date.',
        'balance-sheet': 'Assets, liabilities and equity position.',
        'cash-flow': 'Cash and bank movement by account.',
        'bank-reconciliation': 'Reconcile bank statement with books.'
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
                moduleName="Accounts"
                reason="Your plan does not include reports access. Upgrade to unlock accounts reports."
            />
        );
    }

    if (!loadingCapabilities && !canUseAdvancedReports) {
        return (
            <ModuleLockedState
                moduleName="Accounts"
                reason="Requires Reports Pro Pack or advanced plan."
            />
        );
    }

    return (
        <div className="p-2 h-full flex flex-col space-y-4">
            <div className="rounded-2xl border p-5 md:p-6 admin-card-hover" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--card-bg)' }}>
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                    <div>
                        <h1 className="text-responsive-2xl font-bold admin-section-title" style={{ color: 'var(--primary)' }}>Accounts</h1>
                        <p className="text-responsive-sm admin-section-subtitle">Accounting books and reconciliation.</p>
                    </div>

                    <div className="flex gap-2 w-full sm:w-auto flex-wrap">
                        <input
                            type="date"
                            className="border text-xs p-2 rounded flex-1 sm:flex-none outline-none focus:ring-1 focus:ring-[var(--primary)]"
                            style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--input-border)', color: 'var(--text-primary)' }}
                            onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                        />
                        <input
                            type="date"
                            className="border text-xs p-2 rounded flex-1 sm:flex-none outline-none focus:ring-1 focus:ring-[var(--primary)]"
                            style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--input-border)', color: 'var(--text-primary)' }}
                            onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                        />
                        <Button variant="fresh" className="w-full sm:w-auto tap-target">Export</Button>
                    </div>
                </div>
            </div>

            <div className="flex gap-2 md:gap-4 border-b border-[var(--card-border)] mb-6 overflow-x-auto scroll-wrapper">
                {ACCOUNT_TAB_LIST.map(tab => (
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

            <GlassCard className="p-4 mb-4 border border-[var(--card-border)]">
                <div className="text-xs uppercase tracking-wider font-semibold text-[var(--text-muted)]">Detailed Account View</div>
                <div className="mt-2 text-sm text-[var(--text-secondary)]">
                    {accountDescriptions[activeTab] || 'Accounting details.'}
                </div>
            </GlassCard>

            <div className="flex-1 overflow-auto animate-fade-in">
                {loading && (
                    <div className="flex items-center justify-center p-20">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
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
        </div>
    );
}

export default function AccountsPage() {
    return (
        <Suspense fallback={<div className="p-8 text-center text-gray-500">Loading...</div>}>
            <AccountsPageContent />
        </Suspense>
    );
}
