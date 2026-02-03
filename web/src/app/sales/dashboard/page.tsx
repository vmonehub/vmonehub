'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function SalesDashboardPage() {
    const [dashboard, setDashboard] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    useEffect(() => {
        const userStr = localStorage.getItem('user');
        if (!userStr) return;
        const user = JSON.parse(userStr);

        fetch(`${API_URL}/sales/${user.id}/dashboard`)
            .then(res => res.json())
            .then(data => {
                setDashboard(data);
                setLoading(false);
            })
            .catch(err => {
                console.error(err);
                setLoading(false);
            });
    }, []);

    if (loading) {
        return <div className="text-center py-20" style={{ color: 'var(--text-secondary)' }}>Loading dashboard...</div>;
    }

    if (!dashboard) {
        return <div className="text-center py-20" style={{ color: 'var(--text-secondary)' }}>Failed to load dashboard</div>;
    }

    const totalTenants = dashboard.activations?.length || 0;
    const totalEarnings = Number(dashboard.totalEarnings || 0);
    const pendingPayout = Number(dashboard.pendingPayout || 0);
    const pendingCommissions = dashboard.commissions?.filter((c: any) => c.status === 'PENDING').length || 0;

    return (
        <div>
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mb-6 md:mb-8 gap-3 sm:gap-0 pl-16 md:pl-0">
                <div>
                    <h1 className="text-responsive-2xl font-bold mb-1 md:mb-2" style={{ color: 'var(--primary)' }}>
                        Sales Dashboard
                    </h1>
                    <p className="text-responsive-base" style={{ color: 'var(--text-secondary)' }}>Welcome back, {dashboard.name}!</p>
                </div>
                <Link href="/sales/onboarding" className="w-full sm:w-auto">
                    <Button variant="cosmos" className="bg-gradient-to-r from-emerald-600 to-teal-600 w-full sm:w-auto tap-target">
                        + Onboard New Tenant
                    </Button>
                </Link>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-6 md:mb-8">
                <GlassCard variant="cosmos">
                    <div className="text-xs uppercase font-bold mb-1" style={{ color: 'var(--text-secondary)' }}>Total Tenants</div>
                    <div className="text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>{totalTenants}</div>
                    <div className="text-emerald-400 text-xs mt-2">Onboarded</div>
                </GlassCard>

                <GlassCard variant="cosmos">
                    <div className="text-xs uppercase font-bold mb-1" style={{ color: 'var(--text-secondary)' }}>Total Earnings</div>
                    <div className="text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>₹{totalEarnings.toFixed(0)}</div>
                    <div className="text-emerald-400 text-xs mt-2">Lifetime</div>
                </GlassCard>

                <GlassCard variant="cosmos">
                    <div className="text-xs uppercase font-bold mb-1" style={{ color: 'var(--text-secondary)' }}>Pending Payout</div>
                    <div className="text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>₹{pendingPayout.toFixed(0)}</div>
                    <div className="text-orange-400 text-xs mt-2">Awaiting approval</div>
                </GlassCard>

                <GlassCard variant="cosmos">
                    <div className="text-xs uppercase font-bold mb-1" style={{ color: 'var(--text-secondary)' }}>Pending Commissions</div>
                    <div className="text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>{pendingCommissions}</div>
                    <div className="text-xs mt-2" style={{ color: 'var(--text-secondary)' }}>To be approved</div>
                </GlassCard>
            </div>

            {/* Recent Tenants */}
            <GlassCard variant="cosmos">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>Recent Tenants</h3>
                    <Link href="/sales/tenants" className="text-emerald-400 text-sm hover:underline">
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
                                    <th className="pb-3 text-left font-medium">Onboarded</th>
                                </tr>
                            </thead>
                            <tbody className="text-sm">
                                {dashboard.activations.slice(0, 5).map((activation: any) => (
                                    <tr key={activation.id} className="border-b last:border-0" style={{ borderColor: 'var(--card-border)' }}>
                                        <td className="py-4 font-medium" style={{ color: 'var(--text-primary)' }}>{activation.tenant.name}</td>
                                        <td className="py-4" style={{ color: 'var(--text-secondary)' }}>{activation.tenant.businessType || 'N/A'}</td>
                                        <td className="py-4">
                                            <span className="px-2 py-1 bg-emerald-900/30 text-emerald-400 rounded text-xs">
                                                {activation.status}
                                            </span>
                                        </td>
                                        <td className="py-4" style={{ color: 'var(--text-secondary)' }}>
                                            {new Date(activation.activatedAt).toLocaleDateString()}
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
                                    <div className="text-lg font-bold text-emerald-400">₹{Number(commission.amount).toFixed(0)}</div>
                                    <div className={`text-xs ${commission.status === 'PENDING' ? 'text-orange-400' :
                                        commission.status === 'APPROVED' ? 'text-emerald-400' :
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
