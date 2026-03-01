'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { GlassCard } from '@/components/ui/GlassCard';
import { GlassTable } from '@/components/ui/GlassTable';
import { Button } from '@/components/ui/Button';
import { appPrompt } from '@/lib/appDialog';

type CommissionStatus = 'PENDING' | 'APPROVED' | 'PAID' | 'REVERSED';
type CommissionType = 'ACTIVATION' | 'CONVERSION' | 'RENEWAL';
type CommissionCalcType = 'FIXED' | 'PERCENTAGE';

type CommissionRow = {
    id: string;
    agent: string;
    amount: number;
    planValue?: number | null;
    addOnValue?: number | null;
    contractValue?: number | null;
    gstValue?: number | null;
    totalPaid?: number | null;
    paymentMode?: string | null;
    paymentRequestActualValue?: number | null;
    paymentRequestAddOnValue?: number | null;
    paymentRequestGstValue?: number | null;
    paymentRequestTotalValue?: number | null;
    paymentRequestPaymentMode?: string | null;
    paymentRequestTransaction?: string | null;
    subscriptionActualValue?: number | null;
    subscriptionAddOnValue?: number | null;
    subscriptionGstValue?: number | null;
    subscriptionTotalValue?: number | null;
    subscriptionPaymentMode?: string | null;
    subscriptionTransaction?: string | null;
    type: CommissionType;
    date: string;
    paidOn?: string | null;
    status: CommissionStatus;
};

type SalesExecutive = {
    id: string;
    name: string;
    email?: string | null;
    phone?: string | null;
    status?: 'ACTIVE' | 'INACTIVE' | 'REMOVED' | string;
};

type SalesRule = {
    id: string;
    salesId: string;
    action: CommissionType;
    amount: number;
    calcType: CommissionCalcType;
    isActive: boolean;
    salesExecutive?: SalesExecutive;
};

type GlobalRule = {
    id: string;
    region: 'RURAL' | 'SEMI_URBAN' | 'URBAN';
    action: CommissionType;
    amount: number;
    calcType?: CommissionCalcType;
};

export default function CommissionsPage() {
    const router = useRouter();
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    const [loading, setLoading] = useState(true);
    const [savingRule, setSavingRule] = useState(false);
    const [updatingCommissionId, setUpdatingCommissionId] = useState<string | null>(null);
    const [statusFilter, setStatusFilter] = useState<'ALL' | CommissionStatus>('ALL');

    const [commissions, setCommissions] = useState<CommissionRow[]>([]);
    const [salesExecutives, setSalesExecutives] = useState<SalesExecutive[]>([]);
    const [salesRules, setSalesRules] = useState<SalesRule[]>([]);
    const [globalRules, setGlobalRules] = useState<GlobalRule[]>([]);

    const [editingRule, setEditingRule] = useState<{
        salesId: string;
        salesName: string;
        action: CommissionType;
        amount: number;
        calcType: CommissionCalcType;
        isActive: boolean;
    } | null>(null);
    const [editingAmount, setEditingAmount] = useState('');
    const [editingCalcType, setEditingCalcType] = useState<CommissionCalcType>('FIXED');
    const [editingIsActive, setEditingIsActive] = useState(true);

    const formatINR = (value: number) =>
        `₹ ${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const getAuthHeaders = (): HeadersInit => {
        const token = localStorage.getItem('admin_token') || localStorage.getItem('token');
        return token ? { Authorization: `Bearer ${token}` } : {};
    };

    const handleUnauthorized = () => {
        localStorage.removeItem('admin_token');
        localStorage.removeItem('admin_user');
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        router.replace('/admin/login');
    };

    useEffect(() => {
        const fetchData = async () => {
            try {
                const headers = getAuthHeaders();
                console.log('Fetching commissions from:', API_URL);


                const [commissionsRes, rulesRes, globalRulesRes, execsRes] = await Promise.all([
                    fetch(`${API_URL}/sales/commissions/all`, { headers }),
                    fetch(`${API_URL}/sales/commission-rules`, { headers }),
                    fetch(`${API_URL}/sales/commission-rules/global`, { headers }),
                    fetch(`${API_URL}/sales/executives`, { headers }),
                ]);

                if ([commissionsRes, rulesRes, globalRulesRes, execsRes].some((res) => res.status === 401)) {
                    handleUnauthorized();
                    return;
                }

                if (!commissionsRes.ok || !rulesRes.ok || !globalRulesRes.ok || !execsRes.ok) {
                    throw new Error('Failed to load commissions configuration');
                }

                const commissionsJson = await commissionsRes.json();
                const rulesJson = await rulesRes.json();
                const globalRulesJson = await globalRulesRes.json();
                const execsJson = await execsRes.json();

                // Deduplicate commissions by id
                const seenC = new Set<string>();
                const uniqueCommissions = Array.isArray(commissionsJson)
                    ? commissionsJson.filter((c: any) => { if (seenC.has(c.id)) return false; seenC.add(c.id); return true; })
                    : [];

                const formattedCommissions: CommissionRow[] = uniqueCommissions.map((c: any) => ({
                    id: c.id,
                    agent: c.salesExecutive?.name || 'Unknown',
                    amount: Number(c.amount || 0),
                    planValue: c.planValue === null || c.planValue === undefined ? null : Number(c.planValue || 0),
                    addOnValue: c.addOnValue === null || c.addOnValue === undefined ? null : Number(c.addOnValue || 0),
                    contractValue: c.contractValue === null || c.contractValue === undefined ? null : Number(c.contractValue || 0),
                    gstValue: c.gstValue === null || c.gstValue === undefined ? null : Number(c.gstValue || 0),
                    totalPaid: c.totalPaid === null || c.totalPaid === undefined ? null : Number(c.totalPaid || 0),
                    paymentMode: c.paymentMode ?? null,
                    paymentRequestActualValue: c.paymentRequestActualValue === null || c.paymentRequestActualValue === undefined ? null : Number(c.paymentRequestActualValue || 0),
                    paymentRequestAddOnValue: c.paymentRequestAddOnValue === null || c.paymentRequestAddOnValue === undefined ? null : Number(c.paymentRequestAddOnValue || 0),
                    paymentRequestGstValue: c.paymentRequestGstValue === null || c.paymentRequestGstValue === undefined ? null : Number(c.paymentRequestGstValue || 0),
                    paymentRequestTotalValue: c.paymentRequestTotalValue === null || c.paymentRequestTotalValue === undefined ? null : Number(c.paymentRequestTotalValue || 0),
                    paymentRequestPaymentMode: c.paymentRequestPaymentMode ?? null,
                    paymentRequestTransaction: c.paymentRequestTransaction ?? null,
                    subscriptionActualValue: c.subscriptionActualValue === null || c.subscriptionActualValue === undefined ? null : Number(c.subscriptionActualValue || 0),
                    subscriptionAddOnValue: c.subscriptionAddOnValue === null || c.subscriptionAddOnValue === undefined ? null : Number(c.subscriptionAddOnValue || 0),
                    subscriptionGstValue: c.subscriptionGstValue === null || c.subscriptionGstValue === undefined ? null : Number(c.subscriptionGstValue || 0),
                    subscriptionTotalValue: c.subscriptionTotalValue === null || c.subscriptionTotalValue === undefined ? null : Number(c.subscriptionTotalValue || 0),
                    subscriptionPaymentMode: c.subscriptionPaymentMode ?? null,
                    subscriptionTransaction: c.subscriptionTransaction ?? null,
                    type: c.type,
                    date: new Date(c.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                    }),
                    paidOn: c.approvedAt
                        ? new Date(c.approvedAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                        })
                        : null,
                    status: (c.status || 'PENDING') as CommissionStatus,
                }));

                const formattedRules: SalesRule[] = Array.isArray(rulesJson)
                    ? rulesJson.map((r: any) => ({
                        id: r.id,
                        salesId: r.salesId,
                        action: r.action,
                        amount: Number(r.amount || 0),
                        calcType: (r.calcType || 'FIXED') as CommissionCalcType,
                        isActive: r.isActive ?? true,
                        salesExecutive: r.salesExecutive,
                    }))
                    : [];

                const formattedGlobalRules: GlobalRule[] = Array.isArray(globalRulesJson)
                    ? globalRulesJson.map((r: any) => ({
                        id: r.id,
                        region: r.region,
                        action: r.action,
                        amount: Number(r.amount || 0),
                        calcType: (r.calcType || 'FIXED') as CommissionCalcType,
                    }))
                    : [];

                const formattedExecs: SalesExecutive[] = Array.isArray(execsJson)
                    ? execsJson.map((e: any) => ({
                        id: e.id,
                        name: e.name,
                        email: e.email,
                        phone: e.phone,
                        status: e.status,
                    }))
                    : [];

                setCommissions(formattedCommissions);
                setSalesRules(formattedRules);
                setGlobalRules(formattedGlobalRules);
                setSalesExecutives(formattedExecs);
            } catch (error) {
                console.error('Error fetching commissions data:', error);
                if (error instanceof TypeError && error.message === 'Failed to fetch') {
                    console.error('Possible Causes: Backend down, CORS error, or AdBlocker blocking "commissions" URL.');
                }

            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [API_URL, router]);

    const actions: Exclude<CommissionType, 'CONVERSION'>[] = ['ACTIVATION', 'RENEWAL'];

    const globalDefaultByAction = useMemo(() => {
        const map: Record<'ACTIVATION' | 'RENEWAL', { amount: number; calcType: CommissionCalcType }> = {
            ACTIVATION: { amount: 0, calcType: 'FIXED' },
            RENEWAL: { amount: 0, calcType: 'FIXED' },
        };

        for (const action of actions) {
            const matching = globalRules
                .filter((rule) => rule.action === action)
                .sort((a, b) => Number(b.amount) - Number(a.amount));
            if (matching.length > 0) {
                map[action as 'ACTIVATION' | 'RENEWAL'] = {
                    amount: Number(matching[0].amount),
                    calcType: matching[0].calcType || 'FIXED',
                };
            }
        }
        return map;
    }, [actions, globalRules]);

    const rulesBySalesAction = useMemo(() => {
        const map = new Map<string, SalesRule>();
        for (const rule of salesRules) {
            map.set(`${rule.salesId}:${rule.action}`, rule);
        }
        return map;
    }, [salesRules]);

    const configRows = useMemo(() => {
        return salesExecutives
            .filter((exec) => exec.status !== 'REMOVED')
            .map((exec) => {
                const entry = actions.map((action) => {
                    const key = `${exec.id}:${action}`;
                    const explicitRule = rulesBySalesAction.get(key);
                    const fallback = globalDefaultByAction[action as 'ACTIVATION' | 'RENEWAL'];
                    const amount = explicitRule ? Number(explicitRule.amount) : Number(fallback.amount || 0);
                    return {
                        action,
                        amount,
                        calcType: explicitRule?.calcType || fallback.calcType,
                        isActive: explicitRule?.isActive ?? true,
                        hasOverride: Boolean(explicitRule),
                    };
                });

                return {
                    id: exec.id,
                    name: exec.name,
                    email: exec.email || '-',
                    status: exec.status || 'ACTIVE',
                    entries: entry,
                };
            });
    }, [actions, globalDefaultByAction, rulesBySalesAction, salesExecutives]);

    const openRuleEditor = (salesId: string, salesName: string, action: CommissionType) => {
        const existing = rulesBySalesAction.get(`${salesId}:${action}`);
        const initialAmount = existing
            ? Number(existing.amount)
            : Number(globalDefaultByAction[action as 'ACTIVATION' | 'RENEWAL'].amount || 0);
        const initialCalcType = existing?.calcType || globalDefaultByAction[action as 'ACTIVATION' | 'RENEWAL'].calcType || 'FIXED';
        setEditingRule({
            salesId,
            salesName,
            action,
            amount: initialAmount,
            calcType: initialCalcType,
            isActive: existing?.isActive ?? true,
        });
        setEditingAmount(String(initialAmount));
        setEditingCalcType(initialCalcType);
        setEditingIsActive(existing?.isActive ?? true);
    };

    const handleSaveRule = async () => {
        if (!editingRule) return;
        const amount = Number(editingAmount);
        if (Number.isNaN(amount) || amount < 0) {
            alert('Enter a valid amount');
            return;
        }

        setSavingRule(true);
        try {
            const res = await fetch(`${API_URL}/sales/commission-rules`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...getAuthHeaders(),
                },
                body: JSON.stringify({
                    salesId: editingRule.salesId,
                    action: editingRule.action,
                    amount,
                    calcType: editingCalcType,
                    isPercentage: editingCalcType === 'PERCENTAGE',
                    isActive: editingIsActive,
                }),
            });

            if (res.status === 401) {
                handleUnauthorized();
                return;
            }

            if (!res.ok) {
                throw new Error(`Failed to save rule: ${res.status}`);
            }

            const updated = await res.json();
            const formatted: SalesRule = {
                id: updated.id,
                salesId: updated.salesId,
                action: updated.action,
                amount: Number(updated.amount || 0),
                calcType: (updated.calcType || 'FIXED') as CommissionCalcType,
                isActive: updated.isActive ?? true,
            };

            setSalesRules((prev) => {
                const withoutSame = prev.filter((rule) => !(rule.salesId === formatted.salesId && rule.action === formatted.action));
                return [...withoutSame, formatted];
            });

            setEditingRule(null);
            setEditingAmount('');
            setEditingCalcType('FIXED');
        } catch (error) {
            console.error(error);
            alert('Failed to save commission rule');
        } finally {
            setSavingRule(false);
        }
    };

    const handleCommissionDecision = async (
        commissionId: string,
        nextStatus: 'APPROVED' | 'REVERSED'
    ) => {
        setUpdatingCommissionId(commissionId);
        try {
            let res = await fetch(`${API_URL}/sales/commissions/${commissionId}/status`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    ...getAuthHeaders(),
                },
                body: JSON.stringify({
                    status: nextStatus,
                    reason: nextStatus === 'REVERSED' ? 'Rejected by admin from commissions panel' : undefined,
                }),
            });

            // Backward compatibility: if backend running old route map/method handling, retry as POST once.
            if (res.status === 404) {
                res = await fetch(`${API_URL}/sales/commissions/${commissionId}/status`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        ...getAuthHeaders(),
                    },
                    body: JSON.stringify({
                        status: nextStatus,
                        reason: nextStatus === 'REVERSED' ? 'Rejected by admin from commissions panel' : undefined,
                    }),
                });
            }

            if (res.status === 401) {
                handleUnauthorized();
                return;
            }

            if (!res.ok) {
                const raw = await res.text();
                if (res.status === 404) {
                    throw new Error('Commission approval API is not available on backend. Restart backend to load latest routes.');
                }
                throw new Error(raw || `Failed to ${nextStatus.toLowerCase()} commission`);
            }

            setCommissions((prev) =>
                prev.map((row) =>
                    row.id === commissionId ? { ...row, status: nextStatus } : row
                )
            );
        } catch (error) {
            console.error(error);
            alert(`Failed to ${nextStatus === 'APPROVED' ? 'approve' : 'reject'} commission`);
        } finally {
            setUpdatingCommissionId(null);
        }
    };

    const handleMarkPayoutPaid = async (commissionId: string) => {
        const transactionInput = await appPrompt('Enter transaction reference (optional):', '', {
            title: 'Mark Payout as Paid',
            placeholder: 'Transaction reference',
            confirmLabel: 'Continue',
        });
        if (transactionInput === null) return;
        const transactionRef = transactionInput.trim() || undefined;
        setUpdatingCommissionId(commissionId);
        try {
            let res = await fetch(`${API_URL}/sales/commissions/${commissionId}/settle`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    ...getAuthHeaders(),
                },
                body: JSON.stringify({ transactionRef }),
            });

            if (res.status === 404) {
                res = await fetch(`${API_URL}/sales/commissions/${commissionId}/settle`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        ...getAuthHeaders(),
                    },
                    body: JSON.stringify({ transactionRef }),
                });
            }

            if (res.status === 401) {
                handleUnauthorized();
                return;
            }

            if (!res.ok) {
                const raw = await res.text();
                if (res.status === 404) {
                    throw new Error('Commission settlement API is not available on backend. Restart backend to load latest routes.');
                }
                throw new Error(raw || 'Failed to mark payout as paid');
            }

            const updated = await res.json();
            const paidOn = updated?.approvedAt
                ? new Date(updated.approvedAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                })
                : new Date().toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                });

            setCommissions((prev) =>
                prev.map((row) => (row.id === commissionId ? { ...row, status: 'PAID', paidOn } : row))
            );
        } catch (error) {
            console.error(error);
            alert('Failed to mark payout as paid');
        } finally {
            setUpdatingCommissionId(null);
        }
    };

    const filteredCommissions = commissions.filter((row) => {
        if (statusFilter === 'ALL') return true;
        return row.status === statusFilter;
    });

    const totals = commissions.reduce(
        (acc, row) => {
            if (row.status === 'APPROVED' || row.status === 'PAID') acc.approved += row.amount;
            if (row.status === 'PAID') acc.paid += row.amount;
            if (row.status === 'PENDING') acc.pending += row.amount;
            if (row.status === 'REVERSED') acc.reversed += row.amount;
            return acc;
        },
        { approved: 0, paid: 0, pending: 0, reversed: 0 },
    );

    const columns = [
        {
            header: 'Sales Executive',
            accessorKey: 'agent' as const,
            render: (row: CommissionRow) => <div className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>{row.agent}</div>,
        },
        { header: 'Type', render: (row: CommissionRow) => <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-secondary)' }}>{row.type}</span> },
        { header: 'Commission', className: 'text-right', render: (row: CommissionRow) => <span className="font-bold text-sm" style={{ color: '#60A5FA' }}>₹{formatINR(row.amount)}</span> },
        { header: 'Date', render: (row: CommissionRow) => <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{row.date}</span> },
        {
            header: 'Status',
            render: (row: CommissionRow) => {
                const cls: Record<string, string> = { PENDING: 'admin-badge-pending', APPROVED: 'admin-badge-approved', PAID: 'admin-badge-paid', REVERSED: 'admin-badge-reversed' };
                return <span className={`admin-badge ${cls[row.status] || 'admin-badge-removed'}`}>{row.status}</span>;
            }
        },
        {
            header: 'Action',
            render: (row: CommissionRow) => (
                row.status === 'PENDING' ? (
                    <div className="flex items-center gap-1.5 justify-end">
                        <button className="admin-btn admin-btn-rose" disabled={updatingCommissionId === row.id}
                            onClick={() => handleCommissionDecision(row.id, 'REVERSED')}>Reject</button>
                        <button className="admin-btn admin-btn-emerald" disabled={updatingCommissionId === row.id}
                            onClick={() => handleCommissionDecision(row.id, 'APPROVED')}>
                            {updatingCommissionId === row.id ? 'Wait...' : 'Approve'}
                        </button>
                    </div>
                ) : row.status === 'APPROVED' ? (
                    <div className="flex justify-end">
                        <button className="admin-btn admin-btn-blue" disabled={updatingCommissionId === row.id}
                            onClick={() => handleMarkPayoutPaid(row.id)}>
                            {updatingCommissionId === row.id ? 'Wait...' : 'Mark Paid'}
                        </button>
                    </div>
                ) : (
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>—</span>
                )
            ),
        },
    ];

    return (
        <div className="space-y-5 ap-fade-in">
            <div className="admin-hero-banner p-5 md:p-7">
                <div className="relative z-10">
                    <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-white/35 mb-1.5">Admin / Finance</p>
                    <h1 className="text-2xl md:text-3xl font-black text-white leading-tight">Commissions &amp; Payouts</h1>
                    <p className="text-sm text-white/45 mt-1.5">Control executive rules, payout pipeline and approval visibility in one place.</p>
                    <div className="mt-5 grid grid-cols-2 md:grid-cols-5 gap-3">
                        {[{ l: 'Approved', v: totals.approved, c: 'text-blue-400' }, { l: 'Paid', v: totals.paid, c: 'text-emerald-400' }, { l: 'Pending', v: totals.pending, c: 'text-amber-400' }, { l: 'Pending Payout', v: totals.approved - totals.paid, c: 'text-violet-400' }, { l: 'Reversed', v: totals.reversed, c: 'text-rose-400' }].map(s => (
                            <div key={s.l} className="admin-stat-card p-3 md:p-4"><div className="text-[10px] uppercase tracking-wider font-semibold text-white/35">{s.l}</div><div className={`text-lg font-black mt-1.5 ${s.c}`}>{formatINR(s.v)}</div></div>
                        ))}
                    </div>
                </div>
            </div>

            {editingRule && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <GlassCard variant="cosmos" className="w-full max-w-md border-indigo-500 shadow-2xl animate-fade-in relative z-50">
                        <h3 className="text-xl font-bold mb-4" style={{ color: 'var(--text-primary)' }}>Edit {editingRule.action} Rule</h3>
                        <p className="mb-6 text-sm" style={{ color: 'var(--text-secondary)' }}>
                            {editingRule.salesName}
                        </p>

                        <div className="space-y-4">
                            <div>
                                <label className="text-xs uppercase font-bold" style={{ color: 'var(--text-muted)' }}>Amount</label>
                                <input
                                    autoFocus
                                    type="number"
                                    value={editingAmount}
                                    onChange={(e) => setEditingAmount(e.target.value)}
                                    className="w-full mt-2 border rounded px-4 py-3 text-lg font-mono focus:ring-2 focus:ring-indigo-600 outline-none"
                                    style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                />
                            </div>
                            <div>
                                <label className="text-xs uppercase font-bold" style={{ color: 'var(--text-muted)' }}>Calculation Type</label>
                                <select
                                    value={editingCalcType}
                                    onChange={(e) => setEditingCalcType(e.target.value as CommissionCalcType)}
                                    className="w-full mt-2 border rounded px-4 py-3 focus:ring-2 focus:ring-indigo-600 outline-none"
                                    style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                >
                                    <option value="FIXED">Fixed amount</option>
                                    <option value="PERCENTAGE">Percentage of subscription</option>
                                </select>
                            </div>
                            <label className="flex items-center gap-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
                                <input
                                    type="checkbox"
                                    checked={editingIsActive}
                                    onChange={(e) => setEditingIsActive(e.target.checked)}
                                    className="h-4 w-4"
                                />
                                Rule active
                            </label>
                        </div>

                        <div className="flex justify-end gap-3 mt-8">
                            <button onClick={() => setEditingRule(null)} className="px-4 py-2 rounded transition-colors" style={{ color: 'var(--text-secondary)' }}>
                                Cancel
                            </button>
                            <Button variant="cosmos" onClick={handleSaveRule} disabled={savingRule}>
                                {savingRule ? 'Saving...' : 'Save'}
                            </Button>
                        </div>
                    </GlassCard>
                </div>
            )}

            <GlassCard variant="cosmos" className="mb-6">
                <div className="flex items-center justify-between mb-3">
                    <h3 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                        Individual Commission Rules
                    </h3>
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        Global default used when executive-specific rule is not set
                    </span>
                </div>
                <div className="overflow-auto">
                    <table className="w-full min-w-[900px] text-sm">
                        <thead>
                            <tr className="text-left border-b" style={{ borderColor: 'var(--card-border)' }}>
                                <th className="py-3 pr-3">Sales Executive</th>
                                <th className="py-3 pr-3">Status</th>
                                {actions.map((action) => (
                                    <th key={action} className="py-3 pr-3">{action}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {configRows.map((row) => (
                                <tr key={row.id} className="border-b" style={{ borderColor: 'var(--card-border)' }}>
                                    <td className="py-3 pr-3">
                                        <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>{row.name}</div>
                                        <div className="text-xs opacity-70" style={{ color: 'var(--text-secondary)' }}>{row.email}</div>
                                    </td>
                                    <td className="py-3 pr-3">
                                        <span className={`px-2 py-1 rounded text-xs border ${row.status === 'ACTIVE' ? 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30' : 'bg-amber-500/15 text-amber-600 border-amber-500/30'}`}>
                                            {row.status}
                                        </span>
                                    </td>
                                    {row.entries.map((entry) => (
                                        <td key={`${row.id}-${entry.action}`} className="py-3 pr-3">
                                            <div className="flex items-center justify-between gap-2">
                                                <div>
                                                    <div className="font-semibold">
                                                        {entry.calcType === 'PERCENTAGE' ? `${entry.amount}%` : formatINR(entry.amount)}
                                                    </div>
                                                    <div className="text-xs opacity-70">
                                                        {entry.calcType === 'PERCENTAGE' ? 'On total contract value (plan + add-ons)' : 'Fixed payout'} • {entry.hasOverride ? (entry.isActive ? 'Override active' : 'Override inactive') : 'Global default'}
                                                    </div>
                                                </div>
                                                <Button
                                                    variant="secondary"
                                                    className="text-xs py-1 px-2 h-auto"
                                                    onClick={() => openRuleEditor(row.id, row.name, entry.action)}
                                                >
                                                    Edit
                                                </Button>
                                            </div>
                                        </td>
                                    ))}
                                </tr>
                            ))}
                            {configRows.length === 0 && (
                                <tr>
                                    <td colSpan={2 + actions.length} className="py-8 text-center text-sm opacity-70">
                                        {loading ? 'Loading rule matrix...' : 'No sales executives available'}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </GlassCard>

            <div className="admin-filter-bar">
                <div className="flex gap-1 flex-wrap">
                    {(['ALL', 'PENDING', 'APPROVED', 'PAID', 'REVERSED'] as const).map((tab) => {
                        const activeClass: Record<string, string> = {
                            ALL: 'admin-tab-active-blue',
                            PENDING: 'admin-tab-active-amber',
                            APPROVED: 'admin-tab-active-blue',
                            PAID: 'admin-tab-active-emerald',
                            REVERSED: 'admin-tab-active-rose',
                        };
                        return (
                            <button
                                key={tab}
                                onClick={() => setStatusFilter(tab)}
                                className={`admin-tab ${statusFilter === tab ? activeClass[tab] : ''}`}
                            >
                                {tab}
                            </button>
                        );
                    })}
                </div>
            </div>

            <div className="admin-table-wrap">
                <div className="px-4 py-3 border-b" style={{ borderColor: 'var(--ap-border)' }}>
                    <h3 className="text-sm font-bold" style={{ color: 'var(--ap-text-2)' }}>Recent Commission Log</h3>
                </div>
                <GlassTable columns={columns} data={filteredCommissions} variant="cosmos" isLoading={loading} emptyMessage="No commissions available" />
            </div>
        </div>
    );
}
