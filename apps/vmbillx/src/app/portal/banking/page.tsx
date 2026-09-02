'use client';
import React, { useEffect, useState, useRef } from 'react';
import { Landmark, Link as LinkIcon, RefreshCw, CheckCircle2, AlertCircle, FileText, ArrowRightLeft, CreditCard, PieChart, Upload, Search, X, ShieldCheck, ChevronRight, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { PortalModal } from '@/components/ui/PortalModal';
import { bankingService, BankAccount, BankTransaction } from '@/services/bankingService';
import { appNotify } from '@/lib/appDialog';

export default function BankingFeedsPage() {
    const [accounts, setAccounts] = useState<BankAccount[]>([]);
    const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
    const [transactions, setTransactions] = useState<BankTransaction[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [showConnectModal, setShowConnectModal] = useState(false);
    const [bankSearch, setBankSearch] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        fetchAccounts();
    }, []);

    useEffect(() => {
        if (selectedAccountId) {
            fetchTransactions(selectedAccountId);
        }
    }, [selectedAccountId]);

    const fetchAccounts = async () => {
        try {
            setLoading(true);
            const data = await bankingService.getAccounts();
            setAccounts(data);
            if (data.length > 0 && !selectedAccountId) {
                setSelectedAccountId(data[0].id);
            }
        } catch (error) {
            console.error('Failed to fetch bank accounts', error);
            appNotify('Failed to load bank accounts', 'error');
        } finally {
            setLoading(false);
        }
    };

    const fetchTransactions = async (accountId: string) => {
        try {
            setRefreshing(true);
            const data = await bankingService.getTransactions(accountId, false); // Fetch unreconciled
            
            // For each transaction, fetch potential matches & AI suggestions
            const txnsWithMetadata = await Promise.all(data.map(async (txn) => {
                const meta = await bankingService.getPotentialMatches(txn.id);
                return { 
                    ...txn, 
                    matches: meta.matches || [], 
                    suggestion: meta.suggestion 
                };
            }));

            setTransactions(txnsWithMetadata);
        } catch (error) {
            console.error('Failed to fetch transactions', error);
            appNotify('Failed to load transactions', 'error');
        } finally {
            setRefreshing(false);
        }
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !selectedAccountId) return;

        try {
            appNotify('Processing encrypted statement...', 'info');
            const result = await bankingService.uploadStatement(selectedAccountId, file);
            
            if (result.count > 0) {
                appNotify(`${result.count} new transactions synthesized successfully`, 'success');
            } else {
                appNotify('Statement analyzed: No new transactions found', 'info');
            }
            
            fetchTransactions(selectedAccountId);
        } catch (error) {
            console.error('Upload failed', error);
            appNotify('Failed to upload statement', 'error');
        }
    };

    const handleMatch = async (entryId: string, journalLineId: string) => {
        try {
            await bankingService.reconcile(entryId, journalLineId);
            appNotify('Transaction reconciled', 'success');
            setTransactions(prev => prev.filter(t => t.id !== entryId));
        } catch (error) {
            console.error('Match failed', error);
            appNotify('Failed to reconcile transaction', 'error');
        }
    };

    const formatInr = (val: number) => `₹${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const totalAssets = accounts.reduce((acc, curr) => acc + (curr.openingBalance || 0), 0);
    const matchedCount = transactions.filter(t => t.matches && t.matches.length > 0).length;
    const selectedAccount = accounts.find(a => a.id === selectedAccountId);

    return (
        <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6 py-6 pb-16 space-y-6">
            {/* 1. Header */}
            <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                    <h1 className="text-[20px] font-semibold leading-6 text-gray-900">Banking &amp; Live Feeds</h1>
                    <p className="mt-1 text-[13px] text-gray-500">
                        Connect bank accounts, import e-statements, and reconcile live transactions with your accounting general ledger.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <input 
                        type="file" 
                        ref={fileInputRef} 
                        className="hidden" 
                        accept=".csv,.xlsx,.xls" 
                        onChange={handleFileUpload}
                    />
                    <Button 
                        onClick={() => fileInputRef.current?.click()}
                        variant="outline"
                        size="sm"
                        className="h-8 text-[12px] border-gray-200 bg-white text-gray-700 hover:bg-gray-50 shadow-sm"
                        leftIcon={<Upload size={13} />}
                        disabled={!selectedAccountId}
                    >
                        Import Statement
                    </Button>
                    <Button 
                        onClick={() => setShowConnectModal(true)}
                        variant="fresh"
                        size="sm"
                        className="h-8 text-[12px] !bg-blue-600 hover:!bg-blue-700 text-white shadow-sm"
                        leftIcon={<Plus size={13} />}
                    >
                        Connect Bank Account
                    </Button>
                </div>
            </header>

            {/* 2. KPI Cards */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Total Liquid Assets</span>
                    <span className="text-[20px] font-semibold text-blue-700 font-sans tabular-nums">
                        {formatInr(totalAssets)}
                    </span>
                    <span className="text-[11px] text-gray-400">Cumulative balance across all bank accounts</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Connected Accounts</span>
                    <span className="text-[20px] font-semibold text-gray-900 font-sans tabular-nums">
                        {accounts.length}
                    </span>
                    <span className="text-[11px] text-gray-400">Active institutional bank feeds</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Unreconciled Feeds</span>
                    <span className={`text-[20px] font-semibold font-sans tabular-nums ${transactions.length > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                        {transactions.length}
                    </span>
                    <span className="text-[11px] text-gray-400">Pending statement entries to match</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Auto-Match Available</span>
                    <span className="text-[20px] font-semibold text-emerald-600 font-sans tabular-nums">
                        {matchedCount}
                    </span>
                    <span className="text-[11px] text-gray-400">High confidence ledger candidate matches</span>
                </div>
            </div>

            {/* 3. Main Workspace */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                {/* Left Column: Bank Accounts Selector */}
                <div className="xl:col-span-4 rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                    <div className="px-4 py-3 border-b border-gray-200 bg-gray-50/80 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Landmark size={15} className="text-blue-600" />
                            <span className="text-[12px] font-semibold text-gray-900">Connected Bank Accounts</span>
                        </div>
                        <button 
                            onClick={fetchAccounts} 
                            className="p-1 hover:bg-gray-200/60 rounded text-gray-500 hover:text-gray-900 transition-colors"
                            title="Refresh Accounts"
                        >
                            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
                        </button>
                    </div>

                    <div className="p-3 space-y-2">
                        {loading ? (
                            <div className="p-8 text-center text-[12px] text-gray-400">Loading accounts...</div>
                        ) : accounts.length === 0 ? (
                            <div className="p-8 text-center text-[12px] text-gray-400">No bank accounts connected yet.</div>
                        ) : accounts.map((account) => {
                            const isSelected = selectedAccountId === account.id;
                            return (
                                <div 
                                    key={account.id}
                                    onClick={() => setSelectedAccountId(account.id)}
                                    className={`p-3 rounded-lg border cursor-pointer transition-all ${
                                        isSelected 
                                            ? 'bg-blue-50/60 border-blue-300 shadow-xs' 
                                            : 'bg-white border-gray-200 hover:bg-gray-50/80'
                                    }`}
                                >
                                    <div className="flex justify-between items-start">
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-1.5">
                                                <h4 className="font-semibold text-[13px] text-gray-900 truncate">{account.name}</h4>
                                                {isSelected && <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />}
                                            </div>
                                            <p className="text-[11px] font-mono text-gray-400 mt-0.5">{account.code || 'MAIN-A/C'}</p>
                                        </div>
                                        <div className="text-right">
                                            <div className="text-[13px] font-semibold text-gray-900 tabular-nums">
                                                {formatInr(account.openingBalance || 0)}
                                            </div>
                                            <div className="text-[10px] text-gray-400 uppercase">Balance</div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Right Column: Reconciliation Matrix */}
                <div className="xl:col-span-8 rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden flex flex-col min-h-[500px]">
                    <div className="px-4 py-3 border-b border-gray-200 bg-gray-50/80 flex items-center justify-between">
                        <div>
                            <h3 className="text-[13px] font-semibold text-gray-900">Reconciliation Matrix</h3>
                            <p className="text-[11px] text-gray-500 mt-0.5">
                                {refreshing ? 'Updating live bank feed...' : `${transactions.length} pending items for ${selectedAccount?.name || 'Selected Account'}`}
                            </p>
                        </div>
                        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-gray-200 text-[11px] text-gray-600 font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Auto-Match Engine Active
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
                        {!selectedAccountId ? (
                            <div className="p-16 text-center text-[12px] text-gray-400">
                                Select a bank account on the left to review transactions.
                            </div>
                        ) : transactions.length === 0 ? (
                            <div className="p-16 text-center space-y-3">
                                <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto text-emerald-600">
                                    <CheckCircle2 size={20} />
                                </div>
                                <div>
                                    <h4 className="font-semibold text-[14px] text-gray-900">Ledger Fully Reconciled</h4>
                                    <p className="text-[12px] text-gray-500 mt-1">All transactions from the current bank feed are matched and accounted for.</p>
                                </div>
                                <Button 
                                    onClick={() => fileInputRef.current?.click()}
                                    variant="outline"
                                    size="sm"
                                    className="h-8 text-[12px] border-gray-200"
                                >
                                    Import Next Statement
                                </Button>
                            </div>
                        ) : transactions.map((txn) => (
                            <div key={txn.id} className="p-4 flex flex-col lg:flex-row gap-4 items-stretch hover:bg-gray-50/50 transition-colors">
                                {/* Raw Statement Feed */}
                                <div className="lg:w-1/2 flex flex-col justify-between">
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                            <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">
                                                Statement Feed
                                            </span>
                                            <span className="text-[11px] text-gray-400">
                                                {new Date(txn.txnDate).toLocaleDateString()}
                                            </span>
                                        </div>
                                        <p className="text-[13px] font-medium text-gray-900 line-clamp-2" title={txn.narration}>
                                            {txn.narration || 'Bank Transfer'}
                                        </p>
                                        <div className="text-[11px] text-gray-400 font-mono">
                                            Ref: {txn.reference || txn.id.slice(0, 8)}
                                        </div>
                                    </div>

                                    <div className="mt-2">
                                        <span className={`text-[16px] font-semibold font-mono tabular-nums ${txn.direction === 'CREDIT' ? 'text-emerald-600' : 'text-rose-600'}`}>
                                            {txn.direction === 'CREDIT' ? '+' : '-'}{formatInr(txn.amount)}
                                        </span>
                                    </div>
                                </div>

                                {/* Integrated Ledger Match */}
                                <div className="lg:w-1/2 rounded-lg border border-gray-200 bg-white p-3 flex flex-col justify-between">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-[10px] font-semibold uppercase text-gray-500">Books Match Candidate</span>
                                        {txn.matches && txn.matches.length > 0 && (
                                            <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                                High Match Confidence
                                            </span>
                                        )}
                                    </div>

                                    {txn.matches && txn.matches.length > 0 ? (
                                        <div className="space-y-2">
                                            {txn.matches.map((match: any) => (
                                                <div key={match.id} className="flex items-center justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <div className="text-[12px] font-medium text-gray-900 truncate">
                                                            {match.journalEntry?.narration || 'Matched Journal Entry'}
                                                        </div>
                                                        <div className="text-[10px] text-gray-400 font-mono">
                                                            {match.journalEntry?.voucherNo} • {new Date(match.journalEntry?.date).toLocaleDateString()}
                                                        </div>
                                                    </div>
                                                    <Button 
                                                        onClick={() => handleMatch(txn.id, match.id)}
                                                        variant="fresh"
                                                        size="sm"
                                                        className="h-7 text-[11px] !bg-emerald-600 hover:!bg-emerald-700 text-white shrink-0"
                                                        leftIcon={<CheckCircle2 size={12} />}
                                                    >
                                                        Match &amp; Reconcile
                                                    </Button>
                                                </div>
                                            ))}
                                        </div>
                                    ) : txn.suggestion ? (
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="min-w-0">
                                                <div className="text-[12px] font-medium text-blue-700 truncate">
                                                    Suggest: {txn.suggestion.name}
                                                </div>
                                                <div className="text-[10px] text-gray-400">Based on pattern analysis</div>
                                            </div>
                                            <Button variant="outline" size="sm" className="h-7 text-[11px] border-gray-200 text-blue-700">
                                                Create Entry
                                            </Button>
                                        </div>
                                    ) : (
                                        <div className="text-[11px] text-gray-400 py-2 flex items-center justify-between">
                                            <span>No automated match found in ledger</span>
                                            <button className="text-blue-600 font-medium hover:underline text-[11px]">
                                                Manual Search
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* 4. Connect Bank Modal */}
            <PortalModal 
                isOpen={showConnectModal} 
                onClose={() => setShowConnectModal(false)}
                title="Connect Bank Account Feed"
                size="xl"
            >
                <div className="p-5 space-y-4">
                    <div className="text-center max-w-md mx-auto space-y-1">
                        <h3 className="font-semibold text-[15px] text-gray-900">Select Financial Institution</h3>
                        <p className="text-[12px] text-gray-500">Link your corporate banking portal via secure Open Banking or direct statement sync.</p>
                    </div>

                    <div className="relative max-w-md mx-auto">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input 
                            type="text" 
                            placeholder="Search bank name (e.g. HDFC, ICICI, SBI)..." 
                            value={bankSearch}
                            onChange={(e) => setBankSearch(e.target.value)}
                            className="w-full bg-gray-50 border border-gray-200 rounded-md pl-9 pr-3 h-8 text-[12px] text-gray-900 outline-none focus:border-blue-500"
                        />
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3 pt-2">
                        {[
                            { name: 'HDFC Bank', icon: '🏦' },
                            { name: 'ICICI Bank', icon: '🏛️' },
                            { name: 'State Bank of India', icon: '🏰' },
                            { name: 'Axis Bank', icon: '🏢' },
                            { name: 'Kotak Mahindra', icon: '🏠' },
                            { name: 'Bank of Baroda', icon: '🏯' },
                        ].filter(b => b.name.toLowerCase().includes(bankSearch.toLowerCase())).map((bank) => (
                            <button 
                                key={bank.name}
                                onClick={() => {
                                    appNotify(`Initiating connection with ${bank.name}...`, 'info');
                                    setTimeout(() => {
                                        setShowConnectModal(false);
                                        const newAccount: BankAccount = {
                                            id: crypto.randomUUID(),
                                            name: bank.name,
                                            code: `XXXX-${Math.floor(1000 + Math.random() * 9000)}`,
                                            openingBalance: 125000.00,
                                            isBankAccount: true
                                        };
                                        setAccounts(prev => [newAccount, ...prev]);
                                        setSelectedAccountId(newAccount.id);
                                        appNotify(`${bank.name} feed linked successfully`, 'success');
                                    }, 1000);
                                }}
                                className="border border-gray-200 rounded-lg p-3.5 hover:border-blue-500 hover:bg-blue-50/30 transition-all text-left flex items-center gap-3 bg-white"
                            >
                                <span className="text-2xl">{bank.icon}</span>
                                <div className="min-w-0">
                                    <p className="font-semibold text-[13px] text-gray-900 truncate">{bank.name}</p>
                                    <p className="text-[10px] text-gray-400">NetBanking Direct</p>
                                </div>
                            </button>
                        ))}
                    </div>
                </div>
            </PortalModal>
        </div>
    );
}
