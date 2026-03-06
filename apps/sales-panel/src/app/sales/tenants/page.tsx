'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Skeleton } from '@/components/common/Skeleton';

export default function TenantsListPage() {
    const [tenants, setTenants] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    useEffect(() => {
        const userStr = localStorage.getItem('user');
        if (!userStr) return;
        const user = JSON.parse(userStr);
        const token = localStorage.getItem('token');

        // First get sales profile
        fetch(`${API_URL}/sales/${user.id}/dashboard`, {
            headers: { 'Authorization': `Bearer ${token}` }
        })
            .then(res => res.json())
            .then(profile => {
                // Then get tenants list
                return fetch(`${API_URL}/sales/${profile.id}/tenants`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
            })
            .then(res => res.json())
            .then(data => {
                // Ensure data is an array
                setTenants(Array.isArray(data) ? data : []);
                setLoading(false);
            })
            .catch(err => {
                console.error(err);
                setTenants([]); // Set empty array on error
                setLoading(false);
            });
    }, []);

    const filteredTenants = tenants.filter(tenant =>
        tenant.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        tenant.phone?.includes(searchTerm)
    );
    const activeCount = tenants.filter((t) => t.status === 'ACTIVE').length;
    const trialCount = tenants.filter((t) => t.isTrial).length;
    const expiredCount = tenants.filter((t) => t.status === 'TRIAL_EXPIRED').length;

    if (loading) {
        return (
            <div className="pt-14 pl-16 md:pt-0 md:pl-0 space-y-6">
                <Skeleton className="h-8 w-52" />
                <Skeleton className="h-4 w-72" />
                <Skeleton className="h-12 w-full" />
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    <Skeleton className="h-44 w-full" />
                    <Skeleton className="h-44 w-full" />
                    <Skeleton className="h-44 w-full" />
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="rounded-2xl border p-5 md:p-6 admin-card-hover pt-14 pl-16 md:pt-6 md:pl-6" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--card-bg)' }}>
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
                    <div>
                        <h1 className="text-responsive-2xl font-bold mb-2 admin-section-title" style={{ color: 'var(--primary)' }}>
                            My Tenants
                        </h1>
                        <p className="text-responsive-sm admin-section-subtitle">Manage your onboarded businesses</p>
                    </div>
                    <Link href="/sales/onboarding" className="w-full sm:w-auto">
                        <Button variant="cosmos" className="w-full sm:w-auto tap-target font-bold text-white shadow-lg shadow-indigo-500/20">
                            + Onboard New Tenant
                        </Button>
                    </Link>
                </div>
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <GlassCard variant="cosmos"><div className="text-xs uppercase" style={{ color: 'var(--text-muted)' }}>Total</div><div className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>{tenants.length}</div></GlassCard>
                    <GlassCard variant="cosmos"><div className="text-xs uppercase" style={{ color: 'var(--text-muted)' }}>Active</div><div className="text-xl font-bold text-emerald-600">{activeCount}</div></GlassCard>
                    <GlassCard variant="cosmos"><div className="text-xs uppercase" style={{ color: 'var(--text-muted)' }}>Trial / Expired</div><div className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>{trialCount} / <span className="text-rose-500">{expiredCount}</span></div></GlassCard>
                </div>
            </div>

            {/* Search & Filter */}
            <div className="mb-6">
                <input
                    type="text"
                    placeholder="Search by name or phone..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full rounded-lg px-4 py-3 focus:ring-2 focus:ring-emerald-500 outline-none"
                    style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                />
            </div>

            {/* Tenants Grid */}
            {filteredTenants.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredTenants.map(tenant => (
                        <GlassCard key={tenant.id} variant="cosmos" className="hover:border-emerald-500/50 transition-all">
                            <div className="flex justify-between items-start mb-4">
                                <div>
                                    <h3 className="text-lg font-bold mb-1" style={{ color: 'var(--text-primary)' }}>{tenant.name}</h3>
                                    <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{tenant.businessType}</p>
                                </div>
                                <span className={`px-2 py-1 rounded text-xs font-semibold ${tenant.status === 'ACTIVE'
                                    ? 'bg-emerald-500/10 text-emerald-700 border border-emerald-500/30'
                                    : tenant.status === 'TRIAL_ACTIVE'
                                        ? 'bg-amber-500/10 text-amber-700 border border-amber-500/30'
                                        : tenant.status === 'TRIAL_EXPIRED'
                                            ? 'bg-rose-500/10 text-rose-700 border border-rose-500/30'
                                            : 'bg-[var(--hover-overlay)] text-[var(--text-secondary)] border border-[var(--card-border)]'
                                    }`}>
                                    {tenant.status}
                                </span>
                            </div>

                            <div className="space-y-2 text-sm">
                                <div className="flex justify-between">
                                    <span style={{ color: 'var(--text-secondary)' }}>Plan:</span>
                                    <span className="font-medium" style={{ color: 'var(--text-primary)' }}>{tenant.plan}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span style={{ color: 'var(--text-secondary)' }}>Phone:</span>
                                    <span style={{ color: 'var(--text-primary)' }}>{tenant.phone}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span style={{ color: 'var(--text-secondary)' }}>Email:</span>
                                    <span className="text-xs" style={{ color: 'var(--text-primary)' }}>{tenant.adminEmail}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span style={{ color: 'var(--text-secondary)' }}>Onboarded:</span>
                                    <span style={{ color: 'var(--text-primary)' }}>{new Date(tenant.onboardedAt).toLocaleDateString()}</span>
                                </div>
                                {tenant.isTrial && (
                                    <div className="flex justify-between">
                                        <span style={{ color: 'var(--text-secondary)' }}>Trial Ends:</span>
                                        <span style={{ color: 'var(--text-primary)' }}>
                                            {tenant.trialEndDate ? new Date(tenant.trialEndDate).toLocaleDateString() : 'N/A'}
                                        </span>
                                    </div>
                                )}
                            </div>

                            <div className="mt-4 pt-4 border-t" style={{ borderColor: 'var(--card-border)' }}>
                                <Link href={`/sales/tenants/${tenant.id}`}>
                                    <Button variant="cosmos" className="w-full text-sm">
                                        View Details →
                                    </Button>
                                </Link>
                            </div>
                        </GlassCard>
                    ))}
                </div>
            ) : (
                <GlassCard variant="cosmos">
                    <div className="text-center py-12">
                        <p className="text-slate-400 mb-4">
                            {searchTerm ? 'No tenants found matching your search' : 'No tenants onboarded yet'}
                        </p>
                        {!searchTerm && (
                            <Link href="/sales/onboarding">
                                <Button variant="cosmos">Onboard Your First Tenant</Button>
                            </Link>
                        )}
                    </div>
                </GlassCard>
            )
            }

            {/* Summary */}
            {
                filteredTenants.length > 0 && (
                    <div className="mt-6 text-center text-sm text-slate-400">
                        Showing {filteredTenants.length} of {tenants.length} tenant{tenants.length !== 1 ? 's' : ''}
                    </div>
                )
            }
        </div >
    );
}
