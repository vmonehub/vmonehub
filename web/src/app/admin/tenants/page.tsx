'use client';
import { GlassTable } from '@/components/ui/GlassTable';
import { Button } from '@/components/ui/Button';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Plus } from 'lucide-react';
import { appConfirm } from '@/lib/appDialog';

export default function TenantsPage() {
    const router = useRouter();
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED' | 'REMOVED'>('ALL');
    const [actionLoading, setActionLoading] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [data, setData] = useState<any[]>([]);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    const fetchTenants = useCallback(() => {
        setLoading(true);
        const token = localStorage.getItem('token');
        fetch(`${API_URL}/tenants`, {
            headers: { 'Authorization': `Bearer ${token}` }
        })
            .then(res => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.json();
            })
            .then(tenants => {
                const seen = new Set<string>();
                const unique = (Array.isArray(tenants) ? tenants : []).filter((t: any) => {
                    if (seen.has(t.id)) return false;
                    seen.add(t.id);
                    return true;
                });
                const formatted = unique.map((t: any) => {
                    let creator = 'System', creatorType = 'system';
                    if (t.createdBy) {
                        creator = t.createdBy.email.split('@')[0];
                        creatorType = 'admin';
                    } else if (t.activation?.salesExecutive) {
                        creator = t.activation.salesExecutive.name;
                        if (t.activation.salesExecutive.status === 'REMOVED') creator += ' (Removed)';
                        creatorType = 'sales';
                    }
                    return {
                        id: t.id,
                        name: t.name,
                        type: t.businessType || 'N/A',
                        plan: t.subscription?.plan?.name || 'Standard',
                        status: t.status || 'ACTIVE',
                        joined: new Date(t.createdAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }),
                        creator, creatorType,
                        city: t.city || '',
                        state: t.state || '',
                        stateCode: t.stateCode || '',
                        pincode: t.pincode || ''
                    };
                });
                setData(formatted);
            })
            .catch(err => console.error('Failed to fetch tenants:', err))
            .finally(() => setLoading(false));
    }, [API_URL]);

    useEffect(() => { fetchTenants(); }, [fetchTenants]);

    const handleStatusUpdate = async (id: string, newStatus: string) => {
        const confirmed = await appConfirm(`Change status to ${newStatus}?`, {
            title: 'Confirm Status Change',
            confirmLabel: 'Continue',
        });
        if (!confirmed) return;
        const token = localStorage.getItem('token');
        setActionLoading(id);
        try {
            const res = await fetch(`${API_URL}/tenants/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify({ status: newStatus })
            });
            if (res.ok) fetchTenants();
            else alert('Failed to update status');
        } catch { alert('Error updating status'); }
        finally { setActionLoading(null); }
    };

    const handlePermanentDelete = async (id: string) => {
        const confirmed = await appConfirm(
            'This will PERMANENTLY DELETE the tenant and ALL associated data. This cannot be undone. Are you absolutely sure?',
            {
                title: 'Permanent Delete Tenant',
                confirmLabel: 'Delete Permanently',
                intent: 'danger',
            },
        );
        if (!confirmed) return;
        const token = localStorage.getItem('token');
        setActionLoading(id);
        try {
            const res = await fetch(`${API_URL}/tenants/${id}/permanent-delete`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) { alert('Tenant permanently deleted.'); fetchTenants(); }
            else { const err = await res.json(); alert('Failed to delete: ' + (err.message || 'Unknown error')); }
        } catch { alert('Error deleting tenant'); }
        finally { setActionLoading(null); }
    };

    const filteredData = data.filter(t => {
        const matchesSearch = t.name.toLowerCase().includes(search.toLowerCase()) ||
            t.creator.toLowerCase().includes(search.toLowerCase());
        if (statusFilter === 'ALL') return matchesSearch;
        return matchesSearch && t.status === statusFilter;
    });

    const totalCount = data.length;
    const activeCount = data.filter(t => t.status.toUpperCase() === 'ACTIVE').length;
    const suspendedCount = data.filter(t => t.status.toUpperCase() === 'SUSPENDED').length;
    const removedCount = data.filter(t => t.status.toUpperCase() === 'REMOVED').length;

    const getStatusBadge = (status: string) => {
        const s = status?.toUpperCase();
        if (s === 'ACTIVE') return <span className="admin-badge admin-badge-active">Active</span>;
        if (s === 'SUSPENDED' || s === 'INACTIVE') return <span className="admin-badge admin-badge-suspended">Suspended</span>;
        if (s === 'REMOVED') return <span className="admin-badge admin-badge-removed">Removed</span>;
        return <span className="admin-badge admin-badge-removed">{status}</span>;
    };

    const columns = [
        {
            header: 'Business',
            accessorKey: 'name' as const,
            render: (row: any) => (
                <div>
                    <div className="font-semibold text-sm" style={{ color: 'var(--ap-text-1)' }}>{row.name}</div>
                    <div className="text-xs mt-0.5" style={{ color: 'var(--ap-text-3)' }}>{row.type} · {row.joined}</div>
                </div>
            )
        },
        {
            header: 'Created By',
            render: (row: any) => (
                <div>
                    <span className="text-sm" style={{ color: 'var(--ap-text-2)' }}>{row.creator}</span>
                    <span className="ml-1.5 text-[10px] uppercase font-semibold px-1.5 py-0.5 rounded text-indigo-500 bg-indigo-500/15">{row.creatorType}</span>
                </div>
            )
        },
        {
            header: 'Plan',
            render: (row: any) => (
                <span className="text-sm font-semibold" style={{ color: 'var(--ap-text-1)' }}>{row.plan}</span>
            )
        },
        {
            header: 'Location',
            render: (row: any) => (
                <div>
                    <div className="text-sm font-medium leading-tight" style={{ color: 'var(--ap-text-1)' }}>
                        {row.city ? `${row.city}, ` : ''}{row.state || 'N/A'}
                    </div>
                    {(row.stateCode || row.pincode) && (
                        <div className="text-xs mt-0.5" style={{ color: 'var(--ap-text-3)' }}>
                            {row.stateCode && `State Code: ${row.stateCode}`}{row.stateCode && row.pincode && ' · '}{row.pincode && `PIN: ${row.pincode}`}
                        </div>
                    )}
                </div>
            )
        },
        {
            header: 'Status',
            render: (row: any) => getStatusBadge(row.status)
        },
        {
            header: 'Action',
            className: 'text-right',
            render: (row: any) => (
                <div className="flex justify-end gap-1.5 flex-wrap">
                    {row.status !== 'REMOVED' && (
                        <button className="admin-btn admin-btn-blue"
                            onClick={() => router.push(`/admin/tenants/${row.id}`)}>Manage</button>
                    )}
                    {row.status === 'ACTIVE' && (
                        <button className="admin-btn admin-btn-amber"
                            onClick={() => handleStatusUpdate(row.id, 'SUSPENDED')}
                            disabled={actionLoading === row.id}>Suspend</button>
                    )}
                    {row.status === 'SUSPENDED' && (
                        <button className="admin-btn admin-btn-emerald"
                            onClick={() => handleStatusUpdate(row.id, 'ACTIVE')}
                            disabled={actionLoading === row.id}>Activate</button>
                    )}
                    {row.status !== 'REMOVED' && (
                        <button className="admin-btn admin-btn-rose"
                            onClick={() => handleStatusUpdate(row.id, 'REMOVED')}
                            disabled={actionLoading === row.id}>Remove</button>
                    )}
                    {row.status === 'REMOVED' && (
                        <>
                            <button className="admin-btn admin-btn-emerald"
                                onClick={() => handleStatusUpdate(row.id, 'ACTIVE')}
                                disabled={actionLoading === row.id}>Restore</button>
                            <button className="admin-btn admin-btn-danger"
                                onClick={() => handlePermanentDelete(row.id)}
                                disabled={actionLoading === row.id}>Final Delete</button>
                        </>
                    )}
                </div>
            )
        }
    ];

    const tabs: { key: 'ALL' | 'ACTIVE' | 'SUSPENDED' | 'REMOVED'; label: string; activeClass: string }[] = [
        { key: 'ALL', label: 'All', activeClass: 'admin-tab-active-blue' },
        { key: 'ACTIVE', label: 'Active', activeClass: 'admin-tab-active-emerald' },
        { key: 'SUSPENDED', label: 'Suspended', activeClass: 'admin-tab-active-amber' },
        { key: 'REMOVED', label: 'Removed', activeClass: 'admin-tab-active-slate' },
    ];

    return (
        <div className="space-y-5 ap-fade-in">
            {/* Hero Header */}
            <div className="admin-hero-banner p-5 md:p-7">
                <div className="relative z-10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-widest mb-2 text-blue-300">Admin / Tenants</p>
                        <h1 className="text-2xl md:text-3xl font-black leading-tight text-white">Tenant Management</h1>
                        <p className="text-sm mt-1.5 text-white/80">Monitor lifecycle, plans, and account status across all businesses.</p>
                    </div>
                    <div className="flex gap-2 flex-shrink-0">
                        <button onClick={fetchTenants}
                            className="p-2 rounded-lg transition-all hover:bg-white/10"
                            style={{ background: 'rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.8)' }}
                            title="Refresh">
                            <RefreshCw size={16} />
                        </button>
                        <button
                            onClick={() => router.push('/admin/tenants/new')}
                            className="admin-btn admin-btn-primary gap-1.5 px-4 py-2 text-sm"
                        >
                            <Plus size={14} /> Onboard Tenant
                        </button>
                    </div>
                </div>
            </div>

            {/* Stat Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                    { label: 'Total Tenants', value: totalCount, colorClass: 'admin-stat-card-blue', numColor: '#60A5FA' },
                    { label: 'Active', value: activeCount, colorClass: 'admin-stat-card-emerald', numColor: '#34D399' },
                    { label: 'Suspended', value: suspendedCount, colorClass: 'admin-stat-card-amber', numColor: '#FBBF24' },
                    { label: 'Removed', value: removedCount, colorClass: 'admin-stat-card-rose', numColor: '#94A3B8' },
                ].map(card => (
                    <div key={card.label} className={`admin-stat-card ${card.colorClass} p-4`}>
                        <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#64748B' }}>{card.label}</p>
                        <p className="text-3xl font-black mt-2" style={{ color: card.numColor }}>{card.value}</p>
                    </div>
                ))}
            </div>

            {/* Filter Bar */}
            <div className="admin-filter-bar flex flex-col md:flex-row gap-3 items-stretch md:items-center">
                <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: '#64748B' }}>🔍</span>
                    <input
                        className="admin-filter-input"
                        placeholder="Search by name or creator..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />
                </div>
                <div className="admin-tab-bar">
                    {tabs.map(tab => (
                        <button
                            key={tab.key}
                            onClick={() => setStatusFilter(tab.key)}
                            className={`admin-tab ${statusFilter === tab.key ? tab.activeClass : ''}`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Table */}
            <div className="admin-table-wrap">
                <GlassTable
                    columns={columns}
                    data={filteredData}
                    variant="cosmos"
                    responsive
                    isLoading={loading}
                    emptyMessage="No tenants found"
                />
            </div>
        </div>
    );
}
