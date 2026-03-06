'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { CardGridSkeleton, Skeleton } from '@/components/common/Skeleton';

export default function SalesExecutiveDetailsPage() {
    const params = useParams();
    const router = useRouter();
    const id = params.id as string;
    const [executive, setExecutive] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [commissionStatusFilter, setCommissionStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'PAID' | 'REVERSED'>('ALL');
    const [commissionTypeFilter, setCommissionTypeFilter] = useState<'ALL' | 'ACTIVATION' | 'RENEWAL' | 'CONVERSION'>('ALL');
    const [payoutStatusFilter, setPayoutStatusFilter] = useState<'ALL' | 'REQUESTED' | 'APPROVED' | 'PROCESSED' | 'REJECTED'>('ALL');
    const [fromDate, setFromDate] = useState('');
    const [toDate, setToDate] = useState('');
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    const fetchDetails = useCallback(async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${API_URL}/sales/${id}/dashboard`, {
                headers: token ? { Authorization: `Bearer ${token}` } : {},
            });
            if (res.ok) {
                const data = await res.json();
                setExecutive(data);
            } else {
                alert("Failed to fetch details");
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    }, [API_URL, id]);

    useEffect(() => {
        if (id) fetchDetails();
    }, [id, fetchDetails]);

    if (loading) {
        return (
            <div className="space-y-6">
                <div className="flex justify-between items-center">
                    <Skeleton className="h-8 w-64" />
                    <Skeleton className="h-10 w-24" />
                </div>
                <CardGridSkeleton cards={3} />
                <div className="rounded-lg border p-4" style={{ borderColor: 'var(--card-border)' }}>
                    <Skeleton className="h-5 w-48 mb-4" />
                    <Skeleton className="h-12 w-full mb-2" />
                    <Skeleton className="h-12 w-full mb-2" />
                    <Skeleton className="h-12 w-full" />
                </div>
            </div>
        );
    }
    if (!executive) return <div className="p-8" style={{ color: 'var(--text-primary)' }}>Executive not found</div>;

    const tenantNameById = new Map(
        (executive.activations || []).map((a: any) => [a.tenantId, a.tenant?.name || 'Unknown Tenant']),
    );
    const inDateRange = (inputDate: string) => {
        const at = new Date(inputDate);
        if (Number.isNaN(at.getTime())) return true;
        if (fromDate) {
            const start = new Date(fromDate);
            start.setHours(0, 0, 0, 0);
            if (at < start) return false;
        }
        if (toDate) {
            const end = new Date(toDate);
            end.setHours(23, 59, 59, 999);
            if (at > end) return false;
        }
        return true;
    };

    const filteredCommissions = (executive.commissions || []).filter((c: any) => {
        if (commissionStatusFilter !== 'ALL' && c.status !== commissionStatusFilter) return false;
        if (commissionTypeFilter !== 'ALL' && c.type !== commissionTypeFilter) return false;
        return inDateRange(c.createdAt);
    });

    const filteredPayouts = (executive.payouts || []).filter((p: any) => {
        if (payoutStatusFilter !== 'ALL' && p.status !== payoutStatusFilter) return false;
        return inDateRange(p.requestedAt);
    });

    // Some approved commissions can exist before a payout record is explicitly created.
    // Show them in payout section as "APPROVED" pending-settlement rows.
    const syntheticApprovedPayouts = (executive.commissions || [])
        .filter((c: any) => c.status === 'APPROVED' && inDateRange(c.createdAt))
        .filter((c: any) => {
            const commissionAmount = Number(c.amount || 0);
            return !(executive.payouts || []).some((p: any) => {
                const payoutAmount = Number(p.amount || 0);
                const amountMatch = Math.abs(payoutAmount - commissionAmount) < 0.01;
                return amountMatch && (p.status === 'APPROVED' || p.status === 'PROCESSED');
            });
        })
        .map((c: any) => ({
            id: `commission-approved-${c.id}`,
            requestedAt: c.approvedAt || c.createdAt,
            amount: c.amount,
            status: 'APPROVED',
            processedAt: null,
            transactionRef: `COMMISSION:${c.id}`,
        }));

    const effectivePayouts =
        payoutStatusFilter === 'ALL' || payoutStatusFilter === 'APPROVED'
            ? [...filteredPayouts, ...syntheticApprovedPayouts]
            : filteredPayouts;

    const exportCsv = (filename: string, headers: string[], rows: Array<Array<string | number>>) => {
        const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
    };

    const commissionTotals = filteredCommissions.reduce(
        (acc: any, c: any) => {
            const amount = Number(c.amount || 0);
            acc.all += amount;
            if (c.status === 'PENDING') acc.pending += amount;
            if (c.status === 'APPROVED') acc.approved += amount;
            if (c.status === 'PAID') acc.paid += amount;
            if (c.status === 'REVERSED') acc.reversed += amount;
            return acc;
        },
        { all: 0, pending: 0, approved: 0, paid: 0, reversed: 0 },
    );

    const payoutTotals = effectivePayouts.reduce(
        (acc: any, p: any) => {
            const amount = Number(p.amount || 0);
            acc.all += amount;
            if (p.status === 'REQUESTED') acc.requested += amount;
            if (p.status === 'APPROVED') acc.approved += amount;
            if (p.status === 'PROCESSED') acc.processed += amount;
            if (p.status === 'REJECTED') acc.rejected += amount;
            return acc;
        },
        { all: 0, requested: 0, approved: 0, processed: 0, rejected: 0 },
    );

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>{executive.name}</h1>
                <Button variant="cosmos" onClick={() => router.back()}>Back</Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <GlassCard variant="cosmos">
                    <h3 className="text-sm uppercase" style={{ color: 'var(--text-secondary)' }}>Total Earnings</h3>
                    <p className="text-3xl font-bold text-emerald-400">₹ {Number(executive.totalEarnings).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                </GlassCard>
                <GlassCard variant="cosmos">
                    <h3 className="text-sm uppercase" style={{ color: 'var(--text-secondary)' }}>Pending Payout</h3>
                    <p className="text-3xl font-bold text-amber-400">₹ {Number(executive.pendingPayout).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                    <button className="text-xs text-indigo-400 mt-2 hover:text-indigo-300">Request Payout</button>
                </GlassCard>
                <GlassCard variant="cosmos">
                    <h3 className="text-sm uppercase" style={{ color: 'var(--text-secondary)' }}>Status</h3>
                    <p className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>{executive.status}</p>
                </GlassCard>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                <GlassCard variant="cosmos"><p className="text-xs uppercase" style={{ color: 'var(--text-secondary)' }}>Commissions Total</p><p className="text-xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>₹ {commissionTotals.all.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p></GlassCard>
                <GlassCard variant="cosmos"><p className="text-xs uppercase" style={{ color: 'var(--text-secondary)' }}>Pending</p><p className="text-xl font-bold text-amber-400 mt-1">₹ {commissionTotals.pending.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p></GlassCard>
                <GlassCard variant="cosmos"><p className="text-xs uppercase" style={{ color: 'var(--text-secondary)' }}>Approved</p><p className="text-xl font-bold text-blue-400 mt-1">₹ {commissionTotals.approved.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p></GlassCard>
                <GlassCard variant="cosmos"><p className="text-xs uppercase" style={{ color: 'var(--text-secondary)' }}>Paid</p><p className="text-xl font-bold text-emerald-400 mt-1">₹ {commissionTotals.paid.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p></GlassCard>
                <GlassCard variant="cosmos"><p className="text-xs uppercase" style={{ color: 'var(--text-secondary)' }}>Reversed</p><p className="text-xl font-bold text-red-400 mt-1">₹ {commissionTotals.reversed.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p></GlassCard>
            </div>

            <GlassCard variant="cosmos">
                <h3 className="text-sm uppercase mb-3" style={{ color: 'var(--text-secondary)' }}>Commission Rules</h3>
                <div className="space-y-2">
                    {(executive.commissionRules || [])
                        .filter((rule: any) => ['ACTIVATION', 'RENEWAL'].includes(rule.action))
                        .map((rule: any) => (
                            <div key={rule.id} className="flex items-center justify-between rounded border px-3 py-2" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--sidebar-link-hover)' }}>
                                <div style={{ color: 'var(--text-primary)' }}>{rule.action}</div>
                                <div className="text-right">
                                    <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                                        {rule.calcType === 'PERCENTAGE' ? `${Number(rule.amount)}%` : `₹ ${Number(rule.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                                    </div>
                                    <div className={`text-xs ${rule.isActive ? 'text-emerald-400' : 'text-amber-400'}`}>
                                        {rule.isActive ? 'Active' : 'Inactive'}
                                    </div>
                                </div>
                            </div>
                        ))}
                    {(!executive.commissionRules ||
                        executive.commissionRules.filter((rule: any) => ['ACTIVATION', 'RENEWAL'].includes(rule.action)).length === 0) && (
                            <div className="text-sm" style={{ color: 'var(--text-secondary)' }}>No individual rules. Global defaults apply.</div>
                        )}
                </div>
            </GlassCard>

            <h2 className="text-xl font-bold mt-8 mb-4" style={{ color: 'var(--text-primary)' }}>Order-wise Commission Details</h2>
            <div className="flex flex-wrap items-end gap-3">
                <div>
                    <label className="text-xs" style={{ color: 'var(--text-secondary)' }}>From</label>
                    <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="block rounded border px-3 py-2" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)', color: 'var(--text-primary)' }} />
                </div>
                <div>
                    <label className="text-xs" style={{ color: 'var(--text-secondary)' }}>To</label>
                    <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="block rounded border px-3 py-2" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)', color: 'var(--text-primary)' }} />
                </div>
                <div>
                    <label className="text-xs" style={{ color: 'var(--text-secondary)' }}>Commission Status</label>
                    <select value={commissionStatusFilter} onChange={(e) => setCommissionStatusFilter(e.target.value as any)} className="block rounded border px-3 py-2" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)', color: 'var(--text-primary)' }}>
                        <option value="ALL">ALL</option>
                        <option value="PENDING">PENDING</option>
                        <option value="APPROVED">APPROVED</option>
                        <option value="PAID">PAID</option>
                        <option value="REVERSED">REVERSED</option>
                    </select>
                </div>
                <div>
                    <label className="text-xs" style={{ color: 'var(--text-secondary)' }}>Commission Type</label>
                    <select value={commissionTypeFilter} onChange={(e) => setCommissionTypeFilter(e.target.value as any)} className="block rounded border px-3 py-2" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)', color: 'var(--text-primary)' }}>
                        <option value="ALL">ALL</option>
                        <option value="ACTIVATION">ACTIVATION</option>
                        <option value="RENEWAL">RENEWAL</option>
                        <option value="CONVERSION">CONVERSION</option>
                    </select>
                </div>
                <Button
                    variant="cosmos"
                    onClick={() =>
                        exportCsv(
                            `${executive.name}-commissions.csv`,
                            ['Date', 'Type', 'Tenant', 'Description', 'Amount', 'Status'],
                            filteredCommissions.map((c: any) => [
                                new Date(c.createdAt).toLocaleString('en-IN'),
                                c.type,
                                c.tenantId ? tenantNameById.get(c.tenantId) || c.tenantId : '-',
                                c.description || '-',
                                Number(c.amount),
                                c.status,
                            ]),
                        )
                    }
                >
                    Export Commissions CSV
                </Button>
            </div>
            <div className="rounded-lg overflow-hidden border" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--card-bg)' }}>
                <table className="w-full text-sm text-left" style={{ color: 'var(--text-secondary)' }}>
                    <thead className="uppercase text-xs" style={{ backgroundColor: 'var(--sidebar-link-hover)', color: 'var(--text-primary)' }}>
                        <tr>
                            <th className="px-6 py-3">Date</th>
                            <th className="px-6 py-3">Type</th>
                            <th className="px-6 py-3">Order / Tenant</th>
                            <th className="px-6 py-3">Description</th>
                            <th className="px-6 py-3">Amount</th>
                            <th className="px-6 py-3">Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredCommissions.length > 0 ? filteredCommissions.map((c: any) => (
                            <tr key={c.id} className="border-b hover:bg-slate-50 dark:hover:bg-slate-800/50" style={{ borderColor: 'var(--card-border)' }}>
                                <td className="px-6 py-4">{new Date(c.createdAt).toLocaleDateString()}</td>
                                <td className="px-6 py-4 font-semibold">{c.type}</td>
                                <td className="px-6 py-4">{c.tenantId ? tenantNameById.get(c.tenantId) || c.tenantId : '-'}</td>
                                <td className="px-6 py-4">{c.description || '-'}</td>
                                <td className="px-6 py-4 font-bold text-emerald-400">+ ₹{Number(c.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                <td className="px-6 py-4">
                                    <span className={`px-2 py-1 rounded text-xs ${c.status === 'PAID' ? 'bg-emerald-900/30 text-emerald-400' : c.status === 'APPROVED' ? 'bg-blue-900/30 text-blue-400' : c.status === 'REVERSED' ? 'bg-red-900/30 text-red-400' : 'bg-amber-900/30 text-amber-400'}`}>
                                        {c.status}
                                    </span>
                                </td>
                            </tr>
                        )) : (
                            <tr>
                                <td colSpan={6} className="px-6 py-8 text-center italic">No commissions yet</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            <h2 className="text-xl font-bold mt-8 mb-4" style={{ color: 'var(--text-primary)' }}>Payout Details</h2>
            <div className="flex flex-wrap items-end gap-3">
                <div>
                    <label className="text-xs" style={{ color: 'var(--text-secondary)' }}>Payout Status</label>
                    <select value={payoutStatusFilter} onChange={(e) => setPayoutStatusFilter(e.target.value as any)} className="block rounded border px-3 py-2" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)', color: 'var(--text-primary)' }}>
                        <option value="ALL">ALL</option>
                        <option value="REQUESTED">REQUESTED</option>
                        <option value="APPROVED">APPROVED</option>
                        <option value="PROCESSED">PROCESSED</option>
                        <option value="REJECTED">REJECTED</option>
                    </select>
                </div>
                <Button
                    variant="cosmos"
                    onClick={() =>
                        exportCsv(
                            `${executive.name}-payouts.csv`,
                            ['Requested At', 'Amount', 'Status', 'Processed At', 'Transaction Ref'],
                            effectivePayouts.map((p: any) => [
                                new Date(p.requestedAt).toLocaleString('en-IN'),
                                Number(p.amount),
                                p.status,
                                p.processedAt ? new Date(p.processedAt).toLocaleString('en-IN') : '-',
                                p.transactionRef || '-',
                            ]),
                        )
                    }
                >
                    Export Payouts CSV
                </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <GlassCard variant="cosmos"><p className="text-xs uppercase" style={{ color: 'var(--text-secondary)' }}>Requested</p><p className="text-xl font-bold text-amber-400 mt-1">₹ {payoutTotals.requested.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p></GlassCard>
                <GlassCard variant="cosmos"><p className="text-xs uppercase" style={{ color: 'var(--text-secondary)' }}>Approved</p><p className="text-xl font-bold text-blue-400 mt-1">₹ {payoutTotals.approved.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p></GlassCard>
                <GlassCard variant="cosmos"><p className="text-xs uppercase" style={{ color: 'var(--text-secondary)' }}>Processed</p><p className="text-xl font-bold text-emerald-400 mt-1">₹ {payoutTotals.processed.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p></GlassCard>
                <GlassCard variant="cosmos"><p className="text-xs uppercase" style={{ color: 'var(--text-secondary)' }}>Rejected</p><p className="text-xl font-bold text-red-400 mt-1">₹ {payoutTotals.rejected.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p></GlassCard>
            </div>

            <div className="rounded-lg overflow-hidden border" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--card-bg)' }}>
                <table className="w-full text-sm text-left" style={{ color: 'var(--text-secondary)' }}>
                    <thead className="uppercase text-xs" style={{ backgroundColor: 'var(--sidebar-link-hover)', color: 'var(--text-primary)' }}>
                        <tr>
                            <th className="px-6 py-3">Requested At</th>
                            <th className="px-6 py-3">Amount</th>
                            <th className="px-6 py-3">Status</th>
                            <th className="px-6 py-3">Processed At</th>
                            <th className="px-6 py-3">Transaction Ref</th>
                        </tr>
                    </thead>
                    <tbody>
                        {effectivePayouts.length > 0 ? effectivePayouts.map((p: any) => (
                            <tr key={p.id} className="border-b hover:bg-slate-50 dark:hover:bg-slate-800/50" style={{ borderColor: 'var(--card-border)' }}>
                                <td className="px-6 py-4">{new Date(p.requestedAt).toLocaleString('en-IN')}</td>
                                <td className="px-6 py-4 font-semibold">₹ {Number(p.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                <td className="px-6 py-4">
                                    <span className={`px-2 py-1 rounded text-xs ${p.status === 'PROCESSED' ? 'bg-emerald-900/30 text-emerald-400' : p.status === 'APPROVED' ? 'bg-blue-900/30 text-blue-400' : p.status === 'REJECTED' ? 'bg-red-900/30 text-red-400' : 'bg-amber-900/30 text-amber-400'}`}>
                                        {p.status}
                                    </span>
                                </td>
                                <td className="px-6 py-4">{p.processedAt ? new Date(p.processedAt).toLocaleString('en-IN') : '-'}</td>
                                <td className="px-6 py-4">{p.transactionRef || '-'}</td>
                            </tr>
                        )) : (
                            <tr>
                                <td colSpan={5} className="px-6 py-8 text-center italic">No payouts yet</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            <h2 className="text-xl font-bold mt-8 mb-4" style={{ color: 'var(--text-primary)' }}>Order Payments Linked</h2>
            <div className="rounded-lg overflow-hidden border" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--card-bg)' }}>
                <table className="w-full text-sm text-left" style={{ color: 'var(--text-secondary)' }}>
                    <thead className="uppercase text-xs" style={{ backgroundColor: 'var(--sidebar-link-hover)', color: 'var(--text-primary)' }}>
                        <tr>
                            <th className="px-6 py-3">Date</th>
                            <th className="px-6 py-3">Quotation</th>
                            <th className="px-6 py-3">Business</th>
                            <th className="px-6 py-3">Total</th>
                            <th className="px-6 py-3">Status</th>
                            <th className="px-6 py-3">Txn</th>
                        </tr>
                    </thead>
                    <tbody>
                        {executive.paymentRequests?.length > 0 ? executive.paymentRequests.filter((p: any) => inDateRange(p.createdAt)).map((p: any) => (
                            <tr key={p.id} className="border-b hover:bg-slate-50 dark:hover:bg-slate-800/50" style={{ borderColor: 'var(--card-border)' }}>
                                <td className="px-6 py-4">{new Date(p.createdAt).toLocaleString('en-IN')}</td>
                                <td className="px-6 py-4 font-semibold">{p.quotationNumber}</td>
                                <td className="px-6 py-4">{p.businessName}</td>
                                <td className="px-6 py-4">₹ {Number(p.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                <td className="px-6 py-4">{p.status}</td>
                                <td className="px-6 py-4">{p.transactionId || '-'}</td>
                            </tr>
                        )) : (
                            <tr>
                                <td colSpan={6} className="px-6 py-8 text-center italic">No payment requests yet</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            <h2 className="text-xl font-bold mt-8 mb-4" style={{ color: 'var(--text-primary)' }}>Tenant Activations</h2>
            <div className="rounded-lg overflow-hidden border" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--card-bg)' }}>
                <table className="w-full text-sm text-left" style={{ color: 'var(--text-secondary)' }}>
                    <thead className="uppercase text-xs" style={{ backgroundColor: 'var(--sidebar-link-hover)', color: 'var(--text-primary)' }}>
                        <tr>
                            <th className="px-6 py-3">Activated At</th>
                            <th className="px-6 py-3">Tenant</th>
                            <th className="px-6 py-3">Business Type</th>
                            <th className="px-6 py-3">Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {executive.activations?.length > 0 ? executive.activations.filter((a: any) => inDateRange(a.activatedAt)).map((a: any) => (
                            <tr key={a.id} className="border-b hover:bg-slate-50 dark:hover:bg-slate-800/50" style={{ borderColor: 'var(--card-border)' }}>
                                <td className="px-6 py-4">{new Date(a.activatedAt).toLocaleString('en-IN')}</td>
                                <td className="px-6 py-4 font-semibold">{a.tenant?.name || '-'}</td>
                                <td className="px-6 py-4">{a.tenant?.businessType || '-'}</td>
                                <td className="px-6 py-4">{a.status}</td>
                            </tr>
                        )) : (
                            <tr>
                                <td colSpan={4} className="px-6 py-8 text-center italic">No activations yet</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
