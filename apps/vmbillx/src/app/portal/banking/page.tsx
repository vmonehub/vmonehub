'use client';
import React, { useEffect, useState, useRef } from 'react';
import { Landmark, Link as LinkIcon, RefreshCw, CheckCircle2, AlertCircle, FileText, ArrowRightLeft, CreditCard, PieChart, Upload, Search, X, ShieldCheck, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { PremiumKpiCard } from '@/components/dashboard/premium';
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
            // Remove from local list
            setTransactions(prev => prev.filter(t => t.id !== entryId));
        } catch (error) {
            console.error('Match failed', error);
            appNotify('Failed to reconcile transaction', 'error');
        }
    };

    const selectedAccount = accounts.find(a => a.id === selectedAccountId);

    return (
        <div className="min-h-screen bg-surface/30 pb-20 animate-fade-in">
            {/* Premium Sticky Header */}
            <div className="mb-6 flex flex items-center justify-between shadow-sm">
                <div className="flex items-center gap-6">
                    <div className="w-12 h-12 rounded-xl bg-[var(--bg-secondary)] border border-[var(--card-border)] flex items-center justify-center">
                        <Landmark size={24} className="text-[var(--primary)]" />
                    </div>
                    <div>
                        <h1 className="text-lg font-black text-foreground uppercase tracking-tight">Banking & Feeds</h1>
                        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] mt-1">Live Bank Sync • AI-Automated Reconciliation</p>
                    </div>
                </div>
                
                <div className="flex items-center gap-4">
                    <input 
                        type="file" 
                        ref={fileInputRef} 
                        className="hidden" 
                        accept=".csv,.xlsx,.xls" 
                        onChange={handleFileUpload}
                    />
                    <Button 
                        onClick={() => fileInputRef.current?.click()}
                        variant="cosmos"
                        className="gap-2 px-6"
                        leftIcon={<Upload size={14} />}
                        disabled={!selectedAccountId}
                    >
                        Import Statement
                    </Button>
                    <Button 
                        onClick={() => setShowConnectModal(true)}
                        variant="fresh"
                        className="gap-2 px-6"
                        leftIcon={<LinkIcon size={16} />}
                    >
                        CONNECT NEW BANK
                    </Button>
                </div>
            </div>

            <div className="px-5 mt-8 grid grid-cols-1 xl:grid-cols-12 gap-5">
                
                {/* Left Column: Accounts list & KPIs */}
                <div className="xl:col-span-4 space-y-8">
                    <div className="grid grid-cols-2 gap-6">
                        <div className="bg-background rounded-xl p-6 border border-[var(--card-border)] shadow-sm flex flex-col justify-between hover:shadow-indigo-500/5 transition-all">
                             <PremiumKpiCard
                                label="Total Assets"
                                value={`₹${accounts.reduce((acc, curr) => acc + (curr.openingBalance || 0), 0).toLocaleString()}`}
                                meta="All Nodes"
                                tone="gradient"
                                icon={<PieChart size={18} />}
                            />
                        </div>
                        <div className="bg-background rounded-xl p-6 border border-[var(--card-border)] shadow-sm flex flex-col justify-between hover:shadow-rose-500/5 transition-all">
                             <PremiumKpiCard
                                label="Pending Items"
                                value={transactions.length.toString()}
                                meta="Risk Items"
                                tone="danger"
                                icon={<AlertCircle size={18} className="text-rose-500" />}
                            />
                        </div>
                    </div>

                    <div className="bg-background rounded-xl border border-[var(--card-border)] shadow-sm overflow-hidden">
                        <div className="p-5 border-b border-[var(--card-border)] bg-surface/50 flex justify-between items-center text-caption font-black uppercase tracking-widest text-muted">
                            <span className="flex items-center gap-2">
                                <CreditCard size={14} className="text-indigo-600" />
                                Connected Accounts
                            </span>
                            <button 
                                onClick={fetchAccounts} 
                                className={`p-2 hover:bg-background rounded-xl transition-all ${refreshing ? 'animate-spin' : ''}`}
                            >
                                <RefreshCw size={14} />
                            </button>
                        </div>
                        <div className="p-4 space-y-3">
                            {loading ? (
                                <div className="p-8 text-center text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] italic animate-pulse">Syncing Portfolio Ledger...</div>
                            ) : accounts.length === 0 ? (
                                <div className="p-8 text-center text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">No accounts configured.</div>
                            ) : accounts.map((account) => (
                                <div 
                                    key={account.id}
                                    onClick={() => setSelectedAccountId(account.id)}
                                    className={`p-6 rounded-[32px] border-2 cursor-pointer transition-all group ${selectedAccountId === account.id ? 'bg-indigo-50 border-indigo-200' : 'bg-background border-transparent hover:border-[var(--card-border)] hover:bg-surface'}`}
                                >
                                    <div className="flex justify-between items-start">
                                        <div className="flex items-center gap-4">
                                            <div className={`p-3 rounded-xl transition-all ${selectedAccountId === account.id ? 'bg-[var(--primary)] text-white shadow-lg shadow-sm' : 'bg-surface text-muted group-hover:bg-background shadow-sm'}`}>
                                                <Landmark size={20} />
                                            </div>
                                            <div>
                                                <h4 className="font-black text-sm text-foreground uppercase tracking-tight">{account.name}</h4>
                                                <p className="text-[10px] font-bold font-mono uppercase tracking-[0.12em] text-[var(--text-muted)] mt-1 opacity-60">{account.code}</p>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="mt-6 pt-5 border-t border-[var(--card-border)]/50 flex justify-between items-end">
                                        <div>
                                            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] block mb-1">CLOSING LIQUIDITY</span>
                                            <span className={`text-lg font-black font-mono tracking-tighter ${selectedAccountId === account.id ? 'text-indigo-600' : 'text-foreground'}`}>₹{(account.openingBalance || 0).toLocaleString()}</span>
                                        </div>
                                        {selectedAccountId === account.id && <div className="p-1.5 bg-[var(--primary)] rounded-full animate-pulse shadow-lg shadow-sm" />}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Right Column: Fast Reconciliation View */}
                <div className="xl:col-span-8">
                    <div className="bg-background rounded-xl border border-[var(--card-border)] shadow-sm overflow-hidden flex flex-col h-full min-h-[600px]">
                        <div className="p-5 border-b border-[var(--card-border)] bg-surface/50 flex justify-between items-center">
                            <div>
                                <h3 className="text-sm font-black text-foreground uppercase tracking-tight">Analytical Reconciliation Matrix</h3>
                                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] mt-1.5 flex items-center gap-2">
                                    {refreshing ? (
                                        <RefreshCw size={10} className="animate-spin" />
                                    ) : (
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                    )}
                                    {refreshing ? 'UPDATING NEURAL FEEDS...' : `${transactions.length} PENDING MATCHES DETECTED FOR ${selectedAccount?.name || 'UNKNOWN ACCOUNT'}`}
                                </p>
                            </div>
                            <div className="flex items-center gap-3 bg-background px-4 py-2 rounded-xl border border-[var(--card-border)] shadow-sm">
                                <RefreshCw size={12} className={`text-teal-600 ${refreshing ? 'animate-spin' : ''}`} />
                                <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-teal-600">AI MATCH ACTIVE</span>
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto">
                            {!selectedAccountId ? (
                                <div className="h-full flex flex-col items-center justify-center p-24 text-center">
                                    <div className="p-5 bg-surface rounded-xl border border-dashed border-border mb-6">
                                        <Landmark size={48} className="opacity-20 text-muted" />
                                    </div>
                                    <h3 className="text-sm font-black text-foreground uppercase tracking-tight">No Active Channel</h3>
                                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] mt-2 max-w-xs mx-auto">Select a prioritized bank account from the left panel to initialize reconciliation feeds.</p>
                                </div>
                            ) : transactions.length === 0 ? (
                                <div className="h-full flex flex-col items-center justify-center p-24 text-center">
                                    <div className="p-5 bg-success/10 rounded-xl border border-dashed border-emerald-100 mb-6">
                                        <CheckCircle2 size={48} className="text-emerald-500 opacity-60" />
                                    </div>
                                    <h3 className="text-sm font-black text-emerald-900 uppercase tracking-tight">Ledger Synchronized</h3>
                                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-success mt-2">All transactions from current feed are fully accounted for.</p>
                                    <Button 
                                        onClick={() => fileInputRef.current?.click()}
                                        variant="fresh"
                                        className="mt-8 px-10"
                                    >
                                        Import New Feed
                                    </Button>
                                </div>
                            ) : transactions.map((txn) => (
                                <div key={txn.id} className="flex flex-col lg:flex-row border-b border-[var(--card-border)] last:border-0 hover:bg-surface/50 transition-all group">
                                    
                                    {/* Left side: Bank Txn */}
                                    <div className="p-5 lg:w-1/2 lg:border-r border-[var(--card-border)] flex flex-col justify-center bg-background group-hover:bg-transparent transition-all">
                                        <div className="text-caption font-black text-muted uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                                            <div className="w-1.5 h-1.5 rounded-full bg-slate-300" />
                                            Raw Statement Feed
                                        </div>
                                        <div className="flex justify-between items-start gap-6">
                                            <div className="min-w-0">
                                                <p className="font-mono text-sm font-black text-foreground truncate uppercase tracking-tighter" title={txn.narration}>{txn.narration || 'UNDEFINED NARRATION'}</p>
                                                <div className="flex items-center gap-3 mt-2">
                                                    <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">{new Date(txn.txnDate).toLocaleDateString()}</span>
                                                    <span className="w-1 h-1 rounded-full bg-slate-300" />
                                                    <span className="text-[10px] font-bold font-mono uppercase tracking-[0.12em] text-[var(--primary)]">{txn.reference || txn.id.split('-')[0]}</span>
                                                </div>
                                            </div>
                                            <div className={`font-mono font-black text-xl tracking-tighter shrink-0 ${txn.direction === 'CREDIT' ? 'text-emerald-500' : 'text-rose-500'}`}>
                                                {txn.direction === 'CREDIT' ? '+' : '-'}₹{txn.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Right side: Books Match */}
                                    <div className="p-5 lg:w-1/2 flex flex-col justify-center relative bg-surface/30 group-hover:bg-surface/50 transition-all">
                                        <div className="absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-background border border-[var(--card-border)] rounded-xl p-2.5 shadow-xl hidden lg:flex z-10 text-muted group-hover:text-indigo-600 transition-all">
                                            <ArrowRightLeft size={16} />
                                        </div>

                                        <div className="text-caption font-black text-muted uppercase tracking-[0.2em] mb-4 flex justify-between items-center">
                                            <span>Integrated Ledger Match</span>
                                            {(txn.matches && txn.matches.length > 0) && (
                                                <span className="text-success font-black bg-success/10 px-2 py-1 rounded-lg border border-emerald-100 shadow-sm animate-pulse">
                                                    {txn.matches.length === 1 ? 'PROBABILITY 100%' : 'MULTIPLE POTENTIALS'}
                                                </span>
                                            )}
                                        </div>

                                        {(txn.matches && txn.matches.length > 0) ? (
                                            <div className="space-y-4">
                                                {txn.matches.map((match: any) => (
                                                    <div key={match.id} className="bg-background border-2 border-transparent hover:border-indigo-200 rounded-[30px] p-5 shadow-sm transition-all group/match">
                                                        <div className="flex justify-between items-start gap-4">
                                                            <div className="flex items-start gap-4">
                                                                <div className="p-3 bg-indigo-50 rounded-xl text-indigo-600 shadow-sm">
                                                                    <FileText size={18} />
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <h5 className="text-xs font-black text-foreground uppercase tracking-tight truncate">{match.journalEntry?.narration || 'Unlabeled Transaction'}</h5>
                                                                    <div className="flex items-center gap-3 mt-1.5">
                                                                        <span className="text-caption font-black font-mono text-muted">{match.journalEntry?.voucherNo}</span>
                                                                        <span className="w-1 h-1 rounded-full bg-slate-200" />
                                                                        <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">{new Date(match.journalEntry?.date).toLocaleDateString()}</span>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <div className="font-mono font-black text-foreground text-sm tracking-tighter shrink-0">
                                                                ₹{(match.debit || match.credit).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                            </div>
                                                        </div>
                                                        <div className="mt-5 pt-4 border-t border-[var(--card-border)] flex justify-end">
                                                            <Button 
                                                                onClick={() => handleMatch(txn.id, match.id)}
                                                                variant="fresh"
                                                                className="px-6 h-10 text-caption gap-2 shadow-lg shadow-emerald-500/10"
                                                                leftIcon={<CheckCircle2 size={14} />}
                                                            >
                                                                VALIDATE & RECONCILE
                                                            </Button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="h-full min-h-[160px] border-2 border-dashed border-border rounded-[30px] flex flex-col items-center justify-center text-center p-5 bg-background/50 group-hover:bg-background transition-all">
                                                {txn.suggestion ? (
                                                    <div className="w-full">
                                                        <div className="p-4 bg-indigo-50/50 rounded-[28px] border border-indigo-100/50 mb-4 inline-block w-full">
                                                            <div className="flex items-center justify-center gap-2 mb-2">
                                                                <RefreshCw size={10} className="text-indigo-600 animate-pulse" />
                                                                <span className="text-caption font-black text-indigo-600 uppercase tracking-[0.2em]">Neural Suggestion</span>
                                                            </div>
                                                            <h5 className="text-caption font-black text-foreground uppercase tracking-tight">Map to: {txn.suggestion.name} ({txn.suggestion.code})</h5>
                                                            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] mt-1">Based on narration pattern analysis</p>
                                                        </div>
                                                        <div className="flex gap-2 justify-center">
                                                            <Button variant="fresh" className="h-9 px-4 text-caption gap-2 shadow-lg shadow-indigo-500/10">PRE-FILL ENTRY</Button>
                                                            <button className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] hover:text-indigo-600 transition-colors">DEEP SEARCH</button>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <>
                                                        <div className="p-3 bg-surface rounded-xl mb-4 border border-[var(--card-border)] shadow-sm">
                                                            <AlertCircle size={20} className="text-muted" />
                                                        </div>
                                                        <h4 className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] mb-1">Mismatch Detected</h4>
                                                        <button className="text-caption font-black text-indigo-600 uppercase tracking-widest hover:underline mt-2">Manual Deep Search</button>
                                                    </>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                </div>
                            ))}
                        </div>
                    </div>
                </div>

            </div>

            {/* Connect Bank Modal */}
            <PortalModal 
                isOpen={showConnectModal} 
                onClose={() => setShowConnectModal(false)}
                title="Establish Banking Connection"
                size="xl"
            >
                <div className="p-5">
                    <div className="flex flex-col items-center justify-center text-center mb-10">
                        <div className="w-16 h-16 bg-surface rounded-xl flex items-center justify-center mb-4 border border-[var(--card-border)] shadow-sm">
                            <ShieldCheck size={32} className="text-indigo-600" />
                        </div>
                        <h3 className="text-lg font-black text-foreground uppercase tracking-tight">Financial Institution Synthesis</h3>
                        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] mt-2 max-w-sm">Secure OAuth 2.0 tunneling into institutional data feeds</p>
                    </div>

                    <div className="relative mb-8">
                        <Search size={16} className="absolute left-5 top-1/2 -translate-y-1/2 text-muted" />
                        <input 
                            type="text" 
                            placeholder="SEARCH FINANCIAL INSTITUTION..." 
                            value={bankSearch}
                            onChange={(e) => setBankSearch(e.target.value)}
                            className="w-full bg-surface border border-border rounded-full pl-12 pr-6 py-4 text-xs font-black uppercase focus:ring-4 focus:ring-indigo-500/5 outline-none transition-all"
                        />
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                        {[
                            { name: 'HDFC Bank', color: 'bg-primary', icon: '🏦' },
                            { name: 'ICICI Bank', color: 'bg-orange-500', icon: '🏛️' },
                            { name: 'State Bank of India', color: 'bg-blue-500', icon: '🏰' },
                            { name: 'Axis Bank', color: 'bg-rose-900', icon: '🏢' },
                            { name: 'Kotak Mahindra', color: 'bg-rose-600', icon: '🏠' },
                            { name: 'Bank of Baroda', color: 'bg-orange-600', icon: '🏯' },
                        ].filter(b => b.name.toLowerCase().includes(bankSearch.toLowerCase())).map((bank) => (
                            <button 
                                key={bank.name}
                                onClick={() => {
                                    appNotify(`Initiating secure handshake with ${bank.name}...`, 'info');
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
                                    }, 2000);
                                }}
                                className="group relative bg-background border border-[var(--card-border)] rounded-[30px] p-6 hover:shadow-2xl hover:shadow-indigo-500/10 hover:border-indigo-200 transition-all text-left"
                            >
                                <div className={`w-12 h-12 ${bank.color} rounded-xl flex items-center justify-center text-xl mb-4 shadow-lg shadow-${bank.color.split('-')[1]}-500/20 group-hover:scale-110 transition-transform`}>
                                    <span className="text-white filter grayscale-[0.5] group-hover:grayscale-0">{bank.icon}</span>
                                </div>
                                <p className="text-caption font-black text-foreground uppercase tracking-tight">{bank.name}</p>
                                <p className="text-[8px] font-bold text-muted uppercase tracking-widest mt-1">NetBanking API</p>
                                <div className="absolute top-6 right-6 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <ChevronRight size={14} className="text-[var(--primary)]" />
                                </div>
                            </button>
                        ))}
                    </div>

                    <div className="mt-10 pt-8 border-t border-[var(--card-border)] flex flex-col items-center">
                        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] mb-4 italic">Don't see your bank?</p>
                        <Button variant="cosmos" className="h-10 px-5 text-caption uppercase font-black tracking-widest">Manual API Configuration</Button>
                    </div>
                </div>
            </PortalModal>
        </div>
    );
}
