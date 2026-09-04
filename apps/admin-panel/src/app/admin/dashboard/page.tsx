'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Coins,
  Shield,
  UserPlus,
} from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { CardGridSkeleton, Skeleton } from '@/components/common/Skeleton';

export default function AdminDashboard() {
  const router = useRouter();
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

  useEffect(() => {
    const fetchStats = async () => {
      try {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setFetchError('No internet connection. Please reconnect and refresh.');
          setLoading(false);
          return;
        }
        const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
        const res = await fetch(`${API_URL}/dashboard/stats`, { 
          cache: 'no-store',
          headers: token ? { Authorization: `Bearer ${token}` } : undefined
        });
        if (res.ok) {
          const data = await res.json();
          setStats(data);
          setFetchError(null);
        } else {
          setFetchError('Unable to load dashboard stats right now.');
        }
      } catch {
        setFetchError('Unable to reach server. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, [API_URL]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="space-y-3">
          <Skeleton className="h-10 w-80" />
          <Skeleton className="h-4 w-[34rem]" />
        </div>
        <CardGridSkeleton cards={4} />
        <div
          className="rounded-xl border p-6"
          style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}
        >
          <Skeleton className="h-6 w-72 mb-6" />
          <div className="space-y-3">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="p-8" style={{ color: 'var(--text-secondary)' }}>
        {fetchError || 'Failed to load data'}
      </div>
    );
  }

  const activeTenants = Number(stats.tenants?.active || 0);
  const totalTenants = Number(stats.tenants?.total || 0);
  const activeRatio = totalTenants > 0 ? Math.round((activeTenants / totalTenants) * 100) : 0;
  const growth = Number(stats.revenue?.growth || 0);
  const systemHealth =
    typeof stats.systemHealth === 'number' && Number.isFinite(stats.systemHealth)
      ? Number(stats.systemHealth)
      : null;
  const pendingCommissionAmount = Number(
    stats.commissions?.pendingAmount ?? stats.commissions?.pending ?? 0,
  );
  const pendingCommissionCount = Number(stats.commissions?.pendingCount || 0);
  const pendingPayoutRequests = Number(stats.payoutRequests?.pendingCount || 0);
  const pendingPayoutAmount = Number(stats.payoutRequests?.pendingAmount || 0);
  const approvedCommissionAmount = Number(stats.commissions?.approvedAmount || 0);
  const approvedCommissionCount = Number(stats.commissions?.approvedCount || 0);
  const formatINR = (val: number) => {
    if (!val) return '0';
    const absVal = Math.abs(val);
    if (absVal >= 10000000) {
      return `${(val / 10000000).toLocaleString('en-IN', { maximumFractionDigits: 2 })}Cr`;
    }
    if (absVal >= 100000) {
      return `${(val / 100000).toLocaleString('en-IN', { maximumFractionDigits: 2 })}L`;
    }
    return val.toLocaleString('en-IN', {
      maximumFractionDigits: 0,
    });
  };
  const tenantNotActivated = Number(stats.tenants?.notActivated || 0);
  const tenantRemoved = Number(stats.tenants?.removed || 0);

  const tenantDistribution = [
    {
      label: 'Active',
      value: activeTenants,
      color: 'bg-emerald-500',
    },
    {
      label: 'Not Activated',
      value: tenantNotActivated,
      color: 'bg-amber-500',
    },
    {
      label: 'Removed',
      value: tenantRemoved,
      color: 'bg-rose-500',
    },
  ];

  const pipelineStats = [
    {
      label: 'Pending Approval',
      value: pendingCommissionAmount,
      meta: `${pendingCommissionCount} commissions`,
      color: 'bg-amber-500',
    },
    {
      label: 'Approved (Not Paid)',
      value: approvedCommissionAmount,
      meta: `${approvedCommissionCount} commissions`,
      color: 'bg-violet-500',
    },
    {
      label: 'Payout Requests',
      value: pendingPayoutAmount,
      meta: `${pendingPayoutRequests} requests`,
      color: 'bg-indigo-500',
    },
  ];
  const maxPipelineValue = Math.max(...pipelineStats.map((item) => item.value), 1);

  const riskItems = [
    {
      label: 'Pending Commissions',
      value: `₹${formatINR(pendingCommissionAmount)} (${pendingCommissionCount})`,
      highRisk: pendingCommissionAmount > 0 || pendingCommissionCount > 0,
      hint:
        pendingCommissionAmount > 0 || pendingCommissionCount > 0
          ? 'Review approvals to avoid payout delays.'
          : 'All commission queues are clear.',
    },
    {
      label: 'System Health',
      value: systemHealth === null ? 'N/A' : `${systemHealth}%`,
      highRisk: systemHealth !== null && systemHealth < 90,
      hint:
        systemHealth === null
          ? 'Not available'
          : systemHealth < 90
          ? 'Investigate telemetry and infrastructure logs.'
          : 'Platform stability is strong.',
    },
  ];

  return (
    <div className="space-y-6 ap-fade-in">
      <header className="admin-hero-banner p-6 md:p-7">
        <div className="relative z-10 flex flex-col md:flex-row md:items-start md:justify-between gap-5">
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-white/35 mb-1.5">Admin Command Center</p>
            <h1 className="text-3xl md:text-4xl font-black mt-2 text-white">
              Platform Intelligence
            </h1>
            <p className="text-sm md:text-base mt-2 text-white/80">
              Real-time overview of growth, risk, and operational outcomes.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="cosmos" size="sm" onClick={() => router.push('/admin/tenants/new')}>
              <UserPlus size={14} /> Onboard Tenant
            </Button>
            <Button variant="outline" size="sm" onClick={() => router.push('/admin/commissions')}>
              <Coins size={14} /> Review Commissions
            </Button>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        <GlassCard variant="cosmos" className="admin-card-hover flex h-full flex-col justify-between min-w-0">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] truncate">
              Revenue This Month
            </div>
            <ArrowUpRight size={16} className="text-emerald-500 flex-shrink-0 ml-2" />
          </div>
          <div className="text-2xl xl:text-3xl font-extrabold mt-2 tracking-tight drop-shadow-sm" style={{ color: 'var(--text-primary)' }}>
            ₹{formatINR(Number(stats.revenue?.total || 0))}
          </div>
          <div className={`text-[11px] mt-2 font-medium truncate ${growth >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
            {growth >= 0 ? 'Up' : 'Down'} {Math.abs(growth)}% vs last month
          </div>
        </GlassCard>

        <GlassCard variant="cosmos" className="admin-card-hover flex h-full flex-col justify-between min-w-0">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] truncate">
              Tenant Activation
            </div>
            <Building2 size={16} className="text-indigo-500 flex-shrink-0 ml-2" />
          </div>
          <div className="text-2xl xl:text-3xl font-extrabold mt-2 tracking-tight drop-shadow-sm" style={{ color: 'var(--text-primary)' }}>
            {activeTenants} / {totalTenants}
          </div>
          <div className="text-[11px] mt-2 font-medium text-indigo-500 truncate">{activeRatio}% active footprint</div>
        </GlassCard>

        <GlassCard variant="cosmos" className="admin-card-hover flex h-full flex-col justify-between min-w-0">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] truncate">
              Pending Commissions
            </div>
            <Coins size={16} className="text-amber-500 flex-shrink-0 ml-2" />
          </div>
          <div className="text-2xl xl:text-3xl font-extrabold mt-2 tracking-tight drop-shadow-sm" style={{ color: 'var(--text-primary)' }}>
            ₹{formatINR(pendingCommissionAmount)}
          </div>
          <div className="text-[11px] mt-2 font-medium text-amber-500 truncate">
            {pendingCommissionCount} awaiting approval
          </div>
        </GlassCard>

        <GlassCard variant="cosmos" className="admin-card-hover flex h-full flex-col justify-between min-w-0">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] truncate">
              Approved (Not Paid)
            </div>
            <Coins size={16} className="text-violet-500 flex-shrink-0 ml-2" />
          </div>
          <div className="text-2xl xl:text-3xl font-extrabold mt-2 tracking-tight drop-shadow-sm" style={{ color: 'var(--text-primary)' }}>
            ₹{formatINR(approvedCommissionAmount)}
          </div>
          <div className="text-[11px] mt-2 font-medium text-violet-500 truncate">
            {approvedCommissionCount} approved commissions pending payout
          </div>
        </GlassCard>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <GlassCard variant="cosmos" className="admin-card-hover flex h-full flex-col justify-between min-w-0">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] truncate">
              Payout Requests
            </div>
            <Coins size={16} className="text-indigo-500 flex-shrink-0 ml-2" />
          </div>
          <div className="text-2xl xl:text-3xl font-extrabold mt-2 tracking-tight drop-shadow-sm" style={{ color: 'var(--text-primary)' }}>
            {pendingPayoutRequests}
          </div>
          <div className="text-[11px] mt-2 font-medium text-indigo-500 truncate">
            ₹{formatINR(pendingPayoutAmount)} awaiting admin action
          </div>
        </GlassCard>

        <GlassCard variant="cosmos" className="admin-card-hover flex h-full flex-col justify-between min-w-0">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] truncate">
              System Health
            </div>
            <Shield
              size={16}
              className={`flex-shrink-0 ml-2 ${systemHealth !== null && systemHealth < 90 ? 'text-red-500' : 'text-emerald-500'
                }`}
            />
          </div>
          <div
            className={`text-2xl xl:text-3xl font-extrabold mt-2 tracking-tight drop-shadow-sm ${systemHealth !== null && systemHealth < 90 ? 'text-red-500' : 'text-emerald-500'
              }`}
          >
            {systemHealth === null ? 'N/A' : `${systemHealth}%`}
          </div>
          <div className="text-[11px] mt-2 font-medium truncate" style={{ color: 'var(--text-muted)' }}>
            {systemHealth === null
              ? 'Health metric unavailable'
              : systemHealth < 90
                ? 'Action suggested on reliability'
                : 'All systems operational'}
          </div>
        </GlassCard>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <GlassCard variant="cosmos" className="flex h-full flex-col justify-between xl:col-span-7">
          <h3 className="text-lg font-semibold mb-5 text-[var(--text-primary)]">Operational Analytics</h3>

          <div className="space-y-5">
            <div>
              <p className="text-xs uppercase tracking-wider font-semibold text-[var(--text-muted)] mb-3">
                Tenant Lifecycle Distribution
              </p>
              <div className="space-y-3">
                {tenantDistribution.map((item) => {
                  const pct = totalTenants > 0 ? Math.round((item.value / totalTenants) * 100) : 0;
                  return (
                    <div key={item.label}>
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span className="text-[var(--text-secondary)]">{item.label}</span>
                        <span className="font-semibold text-[var(--text-primary)]">{item.value} ({pct}%)</span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-[var(--glass-bg)] overflow-hidden">
                        <div className={`h-full ${item.color}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs uppercase tracking-wider font-semibold text-[var(--text-muted)] mb-3">
                Commission To Payout Pipeline
              </p>
              <div className="space-y-3">
                {pipelineStats.map((item) => {
                  const pct = Math.round((item.value / maxPipelineValue) * 100);
                  return (
                    <div key={item.label}>
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span className="text-[var(--text-secondary)]">{item.label}</span>
                        <span className="font-semibold text-[var(--text-primary)]">
                          ₹{formatINR(item.value)} • {item.meta}
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-[var(--glass-bg)] overflow-hidden">
                        <div className={`h-full ${item.color}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </GlassCard>

        <GlassCard variant="cosmos" className="flex h-full flex-col justify-between xl:col-span-5">
          <h3 className="text-lg font-semibold flex items-center gap-2 mb-5" style={{ color: 'var(--text-primary)' }}>
            <AlertTriangle size={18} className="text-amber-500" /> Risk & Action Board
          </h3>
          <div className="space-y-3">
            {riskItems.map((item) => (
              <div
                key={item.label}
                className="rounded-xl border p-3"
                style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)' }}
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">{item.label}</p>
                  {item.highRisk ? (
                    <AlertTriangle size={14} className="text-red-500" />
                  ) : (
                    <CheckCircle2 size={14} className="text-emerald-500" />
                  )}
                </div>
                <p className="text-xl font-bold mt-1 text-[var(--text-primary)]">{item.value}</p>
                <p className="text-xs mt-1 text-[var(--text-secondary)]">{item.hint}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-1 gap-2">
            <Button variant="cosmos" size="sm" onClick={() => router.push('/admin/commissions')}>
              Open Approval Queue
            </Button>
            <Button variant="outline" size="sm" onClick={() => router.push('/admin/settings')}>
              Review Platform Controls
            </Button>
          </div>
        </GlassCard>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <GlassCard variant="cosmos" className="flex h-full flex-col justify-between xl:col-span-8">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Activity size={18} className="text-indigo-500" /> Recent Tenant Onboardings
            </h3>
            <Button variant="ghost" size="sm" onClick={() => router.push('/admin/tenants')}>
              View All
            </Button>
          </div>

          <div className="space-y-3">
            {(stats.recentActivity || []).length === 0 ? (
              <div className="italic" style={{ color: 'var(--text-muted)' }}>
                No activity yet.
              </div>
            ) : (
              stats.recentActivity.map((activity: any) => (
                <div
                  key={activity.id}
                  className="flex items-center justify-between p-4 rounded-xl border transition-colors admin-card-hover"
                  style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}
                >
                  <div className="flex items-center gap-4">
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center font-bold"
                      style={{ backgroundColor: 'var(--sidebar-link-active)', color: 'var(--primary)' }}
                    >
                      {activity.initials}
                    </div>
                    <div>
                      <div className="font-medium" style={{ color: 'var(--text-primary)' }}>
                        {activity.name}
                      </div>
                      <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {activity.plan} Plan | Onboarded by {activity.onboardedBy}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`text-xs px-2 py-1 rounded border font-medium ${activity.status === 'ACTIVE'
                      ? 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-900'
                      : 'bg-yellow-100 text-yellow-700 border-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-400 dark:border-yellow-900'
                      }`}
                  >
                    {activity.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </GlassCard>

        <GlassCard variant="cosmos" className="flex h-full flex-col justify-between xl:col-span-4">
          <h3 className="text-lg font-semibold mb-5 text-[var(--text-primary)]">Quick Controls</h3>
          <div className="grid grid-cols-1 gap-3">
            <Button variant="cosmos" size="sm" onClick={() => router.push('/admin/commissions')}>
              Open Approval Queue
            </Button>
            <Button variant="outline" size="sm" onClick={() => router.push('/admin/notifications')}>
              Open Notifications
            </Button>
            <Button variant="outline" size="sm" onClick={() => router.push('/admin/tenants')}>
              Manage Tenants
            </Button>
            <Button variant="outline" size="sm" onClick={() => router.push('/admin/settings')}>
              Review Platform Controls
            </Button>
          </div>
        </GlassCard>
      </div>

      <GlassCard variant="cosmos" id="payout-notifications">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-[var(--text-primary)]">Payout Request Notifications</h3>
          <Button variant="ghost" size="sm" onClick={() => router.push('/admin/commissions')}>
            Open Commissions
          </Button>
        </div>
        {(stats.payoutRequests?.recent || []).length === 0 ? (
          <div className="text-sm italic" style={{ color: 'var(--text-muted)' }}>
            No payout requests pending.
          </div>
        ) : (
          <div className="space-y-3">
            {(stats.payoutRequests?.recent || []).map((req: any) => (
              <div
                key={req.id}
                className="rounded-xl border p-3 flex flex-col md:flex-row md:items-center md:justify-between gap-2"
                style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)' }}
              >
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">{req.salesName}</p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {req.salesEmail || 'No email'} • Requested {new Date(req.requestedAt).toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-[var(--text-primary)]">
                    INR {Number(req.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                  <p className="text-xs font-semibold text-amber-500">{req.status}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  );
}
