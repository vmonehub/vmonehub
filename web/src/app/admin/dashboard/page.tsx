'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { useEffect, useState } from 'react';

export default function AdminDashboard() {
    const [stats, setStats] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    useEffect(() => {
        const fetchStats = async () => {
            try {
                const res = await fetch(`${API_URL}/dashboard/stats`);
                if (res.ok) {
                    const data = await res.json();
                    setStats(data);
                }
            } catch (err) {
                console.error("Failed to fetch dashboard stats", err);
            } finally {
                setLoading(false);
            }
        };

        fetchStats();
    }, []);

    if (loading) return <div className="p-8" style={{ color: 'var(--text-secondary)' }}>Loading dashboard...</div>;
    if (!stats) return <div className="p-8" style={{ color: 'var(--text-secondary)' }}>Failed to load data</div>;

    return (
        <div>
            <header className="mb-6 md:mb-8 pt-14 pl-16 md:pt-0 md:pl-0">
                <h1 className="text-responsive-2xl font-bold mb-1 md:mb-2" style={{ color: 'var(--primary)' }}>
                    Platform Overview
                </h1>
                <p className="text-responsive-sm" style={{ color: 'var(--text-secondary)' }}>Welcome back, Super Admin. Here is what is happening today.</p>
            </header>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                <GlassCard variant="cosmos">
                    <div className="text-sm font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Total Revenue</div>
                    <div className="text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>₹ {stats.revenue.total}</div>
                    <div className="text-xs mt-2 font-bold" style={{ color: 'var(--color-success)' }}>↑ {stats.revenue.growth}% vs last month</div>
                </GlassCard>

                <GlassCard variant="cosmos">
                    <div className="text-sm font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Active Tenants</div>
                    <div className="text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>{stats.tenants.active} / {stats.tenants.total}</div>
                    <div className="text-xs mt-2 font-bold" style={{ color: 'var(--color-success)' }}>Total Registered</div>
                </GlassCard>

                <GlassCard variant="cosmos">
                    <div className="text-sm font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Pending Commissions</div>
                    <div className="text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>₹ {stats.commissions.pending}</div>
                    <div className="text-xs mt-2 font-bold" style={{ color: 'var(--color-warning)' }}>Requires Approval</div>
                </GlassCard>

                <GlassCard variant="cosmos">
                    <div className="text-sm font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>System Health</div>
                    <div className="text-3xl font-bold" style={{ color: 'var(--color-success)' }}>{stats.systemHealth}%</div>
                    <div className="text-xs mt-2 font-medium" style={{ color: 'var(--text-muted)' }}>All systems operational</div>
                </GlassCard>
            </div>

            {/* Recent Activity */}
            <GlassCard variant="cosmos" className="h-auto">
                <h3 className="text-lg font-semibold mb-6" style={{ color: 'var(--text-primary)' }}>Recent Tenant Onboardings</h3>
                <div className="space-y-4">
                    {stats.recentActivity.length === 0 ? (
                        <div className="italic" style={{ color: 'var(--text-muted)' }}>No activity yet.</div>
                    ) : (
                        stats.recentActivity.map((activity: any) => (
                            <div key={activity.id} className="flex items-center justify-between p-4 rounded-lg border transition-colors" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
                                <div className="flex items-center gap-4">
                                    <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold" style={{ backgroundColor: 'var(--sidebar-link-active)', color: 'var(--primary)' }}>
                                        {activity.initials}
                                    </div>
                                    <div>
                                        <div className="font-medium" style={{ color: 'var(--text-primary)' }}>{activity.name}</div>
                                        <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{activity.plan} Plan • Onboarded by {activity.onboardedBy}</div>
                                    </div>
                                </div>
                                <span className={`text-xs px-2 py-1 rounded border font-medium ${activity.status === 'ACTIVE'
                                    ? 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-900'
                                    : 'bg-yellow-100 text-yellow-700 border-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-400 dark:border-yellow-900'
                                    }`}>
                                    {activity.status}
                                </span>
                            </div>
                        ))
                    )}
                </div>
            </GlassCard>
        </div>
    );
}
