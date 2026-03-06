'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CardGridSkeleton, Skeleton } from '@/components/common/Skeleton';

export default function SalesDashboardPage() {
    const [dashboard, setDashboard] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [requestingPayout, setRequestingPayout] = useState(false);
    const [payoutMessage, setPayoutMessage] = useState<string | null>(null);
    const [payoutError, setPayoutError] = useState<string | null>(null);
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    const loadDashboard = useCallback(async () => {
        const token = localStorage.getItem('token');
        const userStr = localStorage.getItem('user');

        if (!token || !userStr) {
            window.location.href = '/sales/login';
            return;
        }

        const user = JSON.parse(userStr);

        // Strict Role Check
        if (user.role !== 'SALES_EXECUTIVE') {
            alert('Unauthorized Access');
            window.location.href = '/sales/login';
            return;
        }

        try {
            const res = await fetch(`${API_URL}/sales/${user.id}/dashboard`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            if (res.status === 401 || res.status === 403) {
                localStorage.clear();
                window.location.href = '/sales/login';
                return;
            }
            const data = await res.json();
            setDashboard(data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    }, [API_URL]);

    useEffect(() => {
        loadDashboard();
    }, [loadDashboard]);

    const requestPayout = async () => {
        if (!dashboard) return;

        const pendingAmount = Number(dashboard.pendingPayout || 0);
        if (pendingAmount <= 0) {
            setPayoutError('No approved payout amount available to request');
            setPayoutMessage(null);
            return;
        }

        const token = localStorage.getItem('token');
        if (!token) {
            window.location.href = '/sales/login';
            return;
        }

        setRequestingPayout(true);
        setPayoutError(null);
        setPayoutMessage(null);

        try {
            const res = await fetch(`${API_URL}/sales/payouts/request`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                },
                body: JSON.stringify({ amount: pendingAmount }),
            });

            if (!res.ok) {
                const raw = await res.text();
                throw new Error(raw || 'Failed to request payout');
            }

            setPayoutMessage('Payout request sent to admin for approval.');
            await loadDashboard();
        } catch (err: any) {
            setPayoutError(err?.message || 'Failed to request payout');
        } finally {
            setRequestingPayout(false);
        }
    };

    if (loading) {
        return (
            <div className="space-y-6 pl-16 md:pl-0">
                <Skeleton className="h-8 w-64" />
                <Skeleton className="h-4 w-72" />
                <CardGridSkeleton cards={4} />
                <div className="rounded-xl border p-6" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
                    <Skeleton className="h-6 w-44 mb-4" />
                    <Skeleton className="h-12 w-full mb-2" />
                    <Skeleton className="h-12 w-full mb-2" />
                    <Skeleton className="h-12 w-full" />
                </div>
            </div>
        );
    }

    if (!dashboard) {
        return <div className="text-center py-20" style={{ color: 'var(--text-secondary)' }}>Failed to load dashboard</div>;
    }

    const totalTenants = dashboard.activations?.length || 0;
    const totalEarnings = Number(dashboard.totalEarnings || 0);
    const pendingPayout = Number(dashboard.pendingPayout || 0);
    const formatINR = (val: number) => {
        if (!val) return '₹0';
        const absVal = Math.abs(val);
        if (absVal >= 10000000) {
            return `₹${(val / 10000000).toLocaleString('en-IN', { maximumFractionDigits: 2 })}Cr`;
        }
        if (absVal >= 100000) {
            return `₹${(val / 100000).toLocaleString('en-IN', { maximumFractionDigits: 2 })}L`;
        }
        return `₹${val.toLocaleString('en-IN', {
            maximumFractionDigits: 0,
        })}`;
    };
    const pendingCommissions = dashboard.commissions?.filter((c: any) => c.status === 'PENDING').length || 0;
    const now = new Date();
    const recentActivations = dashboard.activations?.slice(0, 5) || [];
    const trialActiveCount = recentActivations.filter((a: any) => {
        const t = a?.tenant;
        if (!t?.isTrial || !t?.trialEndDate) return false;
        return new Date(t.trialEndDate).getTime() >= now.getTime();
    }).length;
    const trialExpiredCount = recentActivations.filter((a: any) => {
        const t = a?.tenant;
        if (!t?.isTrial || !t?.trialEndDate) return false;
        return new Date(t.trialEndDate).getTime() < now.getTime();
    }).length;

    const getTrialStatus = (tenant: any) => {
        if (!tenant?.isTrial) {
            return {
                label: 'SUBSCRIBED',
                className: 'bg-emerald-100 text-emerald-700',
                hint: tenant?.subscription?.plan?.name || tenant?.businessConfig?.selectedPlanName || 'Paid Plan',
                expired: false
            };
        }

        const trialEnd = tenant?.trialEndDate ? new Date(tenant.trialEndDate) : null;
        if (!trialEnd) {
            return {
                label: 'TRIAL',
                className: 'bg-indigo-100 text-indigo-700',
                hint: 'Trial date unavailable',
                expired: false
            };
        }

        const diffMs = trialEnd.getTime() - now.getTime();
        const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
        if (daysLeft < 0) {
            return {
                label: 'TRIAL EXPIRED',
                className: 'bg-rose-100 text-rose-700',
                hint: `Expired on ${trialEnd.toLocaleDateString('en-IN')}`,
                expired: true
            };
        }

        return {
            label: 'TRIAL ACTIVE',
            className: 'bg-amber-100 text-amber-700',
            hint: `${daysLeft} day(s) left`,
            expired: false
        };
    };

    return (
        <div className="space-y-6">
            <div className="rounded-2xl border p-5 md:p-6 admin-card-hover pt-14 pl-16 md:pt-6 md:pl-6" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--card-bg)' }}>
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-3 sm:gap-0">
                    <div>
                        <h1 className="text-responsive-2xl font-bold mb-1 md:mb-2 admin-section-title" style={{ color: 'var(--primary)' }}>
                            Sales Dashboard
                        </h1>
                        <p className="text-responsive-base admin-section-subtitle">Welcome back, {dashboard.name}!</p>
                    </div>
                    <Link href="/sales/onboarding" className="w-full sm:w-auto">
                        <Button variant="cosmos" className="w-full sm:w-auto tap-target font-bold text-white shadow-lg shadow-indigo-500/20">
                            + Onboard New Tenant
                        </Button>
                    </Link>
                </div>
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
                    <GlassCard variant="cosmos" className="admin-card-hover flex h-full flex-col justify-between min-w-0">
                        <div className="text-[10px] uppercase font-semibold mb-1 tracking-wider text-[var(--text-muted)] truncate">Total Tenants</div>
                        <div className="text-2xl xl:text-3xl font-extrabold tracking-tight drop-shadow-sm" style={{ color: 'var(--text-primary)' }}>{totalTenants}</div>
                        <div className="text-indigo-400 text-[11px] mt-2 font-medium truncate">Onboarded</div>
                    </GlassCard>

                    <GlassCard variant="cosmos" className="admin-card-hover flex h-full flex-col justify-between min-w-0">
                        <div className="text-[10px] uppercase font-semibold mb-1 tracking-wider text-[var(--text-muted)] truncate">Total Earnings</div>
                        <div className="text-2xl xl:text-3xl font-extrabold tracking-tight drop-shadow-sm" style={{ color: 'var(--text-primary)' }}>{formatINR(totalEarnings)}</div>
                        <div className="text-indigo-400 text-[11px] mt-2 font-medium truncate">Lifetime</div>
                    </GlassCard>

                    <GlassCard variant="cosmos" className="admin-card-hover flex h-full flex-col justify-between min-w-0">
                        <div className="text-[10px] uppercase font-semibold mb-1 tracking-wider text-[var(--text-muted)] truncate">Pending Payout</div>
                        <div className="text-2xl xl:text-3xl font-extrabold tracking-tight drop-shadow-sm" style={{ color: 'var(--text-primary)' }}>{formatINR(pendingPayout)}</div>
                        <div className="text-orange-400 text-[11px] mt-2 font-medium truncate">Approved, not paid</div>
                        <Button
                            variant="outline"
                            size="sm"
                            className="mt-3 w-full"
                            onClick={requestPayout}
                            disabled={requestingPayout || pendingPayout <= 0}
                        >
                            {requestingPayout ? 'Requesting...' : 'Request Payout'}
                        </Button>
                    </GlassCard>

                    <GlassCard variant="cosmos" className="admin-card-hover flex h-full flex-col justify-between min-w-0">
                        <div className="text-[10px] uppercase font-semibold mb-1 tracking-wider text-[var(--text-muted)] truncate">Pending Commissions</div>
                        <div className="text-2xl xl:text-3xl font-extrabold tracking-tight drop-shadow-sm" style={{ color: 'var(--text-primary)' }}>{pendingCommissions}</div>
                        <div className="text-[11px] mt-2 font-medium truncate" style={{ color: 'var(--text-muted)' }}>To be approved</div>
                    </GlassCard>
                </div>
            </div>

            <GlassCard variant="cosmos" className="mb-6">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                    <div>
                        <h3 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>Trial Follow-up Queue</h3>
                        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                            Active Trial: {trialActiveCount} • Expired Trial: {trialExpiredCount}
                        </p>
                    </div>
                    <Link href="/sales/tenants" className="text-sm font-semibold text-indigo-500 hover:underline">
                        Open Tenants and Update Plan →
                    </Link>
                </div>
            </GlassCard>

            {(payoutMessage || payoutError) && (
                <GlassCard variant="cosmos" className="mb-6">
                    <p className="text-sm" style={{ color: payoutError ? '#dc2626' : '#16a34a' }}>
                        {payoutError || payoutMessage}
                    </p>
                </GlassCard>
            )}

            {/* Recent Tenants */}
            <GlassCard variant="cosmos">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>Recent Tenants</h3>
                    <Link href="/sales/tenants" className="text-indigo-400 text-sm hover:underline">
                        View All →
                    </Link>
                </div>

                {dashboard.activations && dashboard.activations.length > 0 ? (
                    <div className="overflow-x-auto -mx-4 md:mx-0 scroll-wrapper">
                        <table className="w-full">
                            <thead>
                                <tr className="text-xs border-b" style={{ color: 'var(--text-secondary)', borderColor: 'var(--card-border)' }}>
                                    <th className="pb-3 text-left font-medium">Business Name</th>
                                    <th className="pb-3 text-left font-medium">Type</th>
                                    <th className="pb-3 text-left font-medium">Status</th>
                                    <th className="pb-3 text-left font-medium">Trial / Plan</th>
                                    <th className="pb-3 text-left font-medium">Onboarded</th>
                                    <th className="pb-3 text-left font-medium">Action</th>
                                </tr>
                            </thead>
                            <tbody className="text-sm">
                                {dashboard.activations.slice(0, 5).map((activation: any) => (
                                    <tr key={activation.id} className="border-b last:border-0" style={{ borderColor: 'var(--card-border)' }}>
                                        <td className="py-4 font-medium" style={{ color: 'var(--text-primary)' }}>{activation.tenant.name}</td>
                                        <td className="py-4" style={{ color: 'var(--text-secondary)' }}>{activation.tenant.businessType || 'N/A'}</td>
                                        <td className="py-4">
                                            <span className="px-2 py-1 bg-indigo-900/30 text-indigo-400 rounded text-xs">
                                                {activation.status}
                                            </span>
                                        </td>
                                        <td className="py-4">
                                            {(() => {
                                                const trial = getTrialStatus(activation.tenant);
                                                return (
                                                    <div>
                                                        <span className={`px-2 py-1 rounded text-[10px] font-bold ${trial.className}`}>
                                                            {trial.label}
                                                        </span>
                                                        <div className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
                                                            {trial.hint}
                                                        </div>
                                                    </div>
                                                );
                                            })()}
                                        </td>
                                        <td className="py-4" style={{ color: 'var(--text-secondary)' }}>
                                            {new Date(activation.activatedAt).toLocaleDateString()}
                                        </td>
                                        <td className="py-4">
                                            {(() => {
                                                const trial = getTrialStatus(activation.tenant);
                                                return trial.expired ? (
                                                    <Link
                                                        href={`/sales/tenants/${activation.tenant.id}`}
                                                        className="px-3 py-1.5 rounded bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
                                                    >
                                                        Follow Up / Update Plan
                                                    </Link>
                                                ) : (
                                                    <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>-</span>
                                                );
                                            })()}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="text-center py-12" style={{ color: 'var(--text-muted)' }}>
                        <p className="mb-4">No tenants onboarded yet</p>
                        <Link href="/sales/onboarding">
                            <Button variant="cosmos">Onboard Your First Tenant</Button>
                        </Link>
                    </div>
                )}
            </GlassCard>

            {/* Recent Commissions */}
            <GlassCard variant="cosmos" className="mt-6">
                <h3 className="text-xl font-bold mb-6" style={{ color: 'var(--text-primary)' }}>Recent Commissions</h3>

                {dashboard.commissions && dashboard.commissions.length > 0 ? (
                    <div className="space-y-3">
                        {dashboard.commissions.slice(0, 5).map((commission: any) => (
                            <div key={commission.id} className="flex justify-between items-center p-3 rounded-lg" style={{ backgroundColor: 'var(--sidebar-link-hover)' }}>
                                <div>
                                    <div className="font-medium" style={{ color: 'var(--text-primary)' }}>{commission.description}</div>
                                    <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                                        {new Date(commission.createdAt).toLocaleDateString()}
                                    </div>
                                </div>
                                <div className="text-right">
                                    <div className="text-lg font-bold text-indigo-400">{formatINR(Number(commission.amount || 0))}</div>
                                    <div className={`text-xs ${commission.status === 'PENDING' ? 'text-orange-400' :
                                        commission.status === 'APPROVED' ? 'text-indigo-400' :
                                            'text-slate-400'
                                        }`}>
                                        {commission.status}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="text-center py-8" style={{ color: 'var(--text-muted)' }}>
                        No commissions yet
                    </div>
                )}
            </GlassCard>
        </div>
    );
}
