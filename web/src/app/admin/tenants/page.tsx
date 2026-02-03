'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { GlassTable } from '@/components/ui/GlassTable';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';

export default function TenantsPage() {
    const router = useRouter();
    const [search, setSearch] = useState('');

    const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED' | 'REMOVED'>('ALL');
    const [actionLoading, setActionLoading] = useState<string | null>(null);
    const [data, setData] = useState<any[]>([]);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    const fetchTenants = () => {
        fetch(`${API_URL}/tenants`)
            .then(res => res.json())
            .then(tenants => {
                const formatted = tenants.map((t: any) => {
                    // determine creator
                    let creator = 'System';
                    let creatorType = 'system';

                    if (t.createdBy) {
                        creator = t.createdBy.email.split('@')[0] + ' (Admin)';
                        creatorType = 'admin';
                    } else if (t.activation?.salesExecutive) {
                        creator = t.activation.salesExecutive.name;
                        if (t.activation.salesExecutive.status === 'REMOVED') {
                            creator += ' (Removed)';
                        }
                        creatorType = 'sales';
                    }

                    return {
                        id: t.id,
                        name: t.name,
                        type: t.businessType || 'N/A',
                        plan: t.subscription?.plan?.name || 'Standard',
                        status: t.status || 'ACTIVE', // Use tenant status, fallback to ACTIVE
                        revenue: '₹ 0',
                        joined: new Date(t.createdAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }),
                        creator,
                        creatorType
                    };
                });
                setData(formatted);
            })
            .catch(err => console.error("Failed to fetch tenants:", err));
    };

    useEffect(() => {
        fetchTenants();
    }, []);

    const handleStatusUpdate = async (id: string, newStatus: string) => {
        const token = localStorage.getItem('token');
        if (!confirm(`Are you sure you want to change status to ${newStatus}?`)) return;

        setActionLoading(id);
        try {
            const res = await fetch(`${API_URL}/tenants/${id}`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ status: newStatus })
            });

            if (res.ok) {
                fetchTenants();
            } else {
                alert("Failed to update status");
            }
        } catch (e) {
            console.error(e);
            alert("Error updating status");
        } finally {
            setActionLoading(null);
        }
    };

    const handlePermanentDelete = async (id: string) => {
        const token = localStorage.getItem('token');
        if (!confirm("This will PERMANENTLY DELETE the tenant and ALL associated data (invoices, items, customers). This cannot be undone. Are you absolutely sure?")) return;

        setActionLoading(id);
        try {
            const res = await fetch(`${API_URL}/tenants/${id}/permanent-delete`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (res.ok) {
                alert("Tenant permanently deleted.");
                fetchTenants();
            } else {
                const err = await res.json();
                alert("Failed to delete: " + (err.message || "Unknown error"));
            }
        } catch (e) {
            console.error(e);
            alert("Error deleting tenant");
        } finally {
            setActionLoading(null);
        }
    };

    const filteredData = data.filter(t => {
        const matchesSearch = t.name.toLowerCase().includes(search.toLowerCase()) ||
            t.creator.toLowerCase().includes(search.toLowerCase());

        if (statusFilter === 'ALL') {
            return matchesSearch && t.status !== 'REMOVED';
        }
        return matchesSearch && t.status === statusFilter;
    });

    const columns = [
        { header: "Business Name", accessorKey: "name" as const, render: (row: any) => <div className="font-bold" style={{ color: 'var(--text-primary)' }}>{row.name}</div> },
        {
            header: "Created By",
            accessorKey: "creator" as const,
            render: (row: any) => (
                <div className="flex flex-col">
                    <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>{row.creator}</span>
                    <span className="text-[10px] uppercase" style={{ color: 'var(--text-muted)' }}>{row.creatorType}</span>
                </div>
            )
        },
        { header: "Type", accessorKey: "type" as const },
        { header: "Plan", accessorKey: "plan" as const, render: (row: any) => <span style={{ color: 'var(--primary)', fontWeight: 'bold' }}>{row.plan}</span> },
        {
            header: "Status",
            render: (row: any) => {
                let color = 'slate';
                const status = row.status?.toUpperCase();

                if (status === 'ACTIVE') color = 'emerald';
                else if (status === 'INACTIVE') color = 'orange';
                else if (status === 'SUSPENDED') color = 'red';
                else if (status === 'REMOVED') color = 'gray';

                return (
                    <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase border bg-${color}-100 text-${color}-700 border-${color}-200 dark:bg-${color}-900/30 dark:text-${color}-400 dark:border-${color}-900`}>
                        {row.status}
                    </span>
                );
            }
        },
        { header: "Total Revenue", accessorKey: "revenue" as const, className: "text-right font-mono", render: (row: any) => <span style={{ color: 'var(--text-primary)' }}>{row.revenue}</span> },
        {
            header: "Action",
            className: "text-right",
            render: (row: any) => (
                <div className="flex justify-end gap-2">
                    {/* Management Button */}
                    {row.status !== 'REMOVED' && (
                        <Button
                            variant="cosmos"
                            className="py-1 px-3 text-xs h-auto"
                            onClick={() => router.push(`/admin/tenants/${row.id}`)}
                        >
                            Manage
                        </Button>
                    )}

                    {/* Suspend / Activate */}
                    {row.status === 'ACTIVE' && (
                        <Button
                            variant="cosmos"
                            className="py-1 px-3 text-xs h-auto bg-amber-500/10 text-amber-600 border-amber-500/20 hover:bg-amber-500/20"
                            onClick={() => handleStatusUpdate(row.id, 'SUSPENDED')}
                            disabled={actionLoading === row.id}
                        >
                            Suspend
                        </Button>
                    )}
                    {row.status === 'SUSPENDED' && (
                        <Button
                            variant="cosmos"
                            className="py-1 px-3 text-xs h-auto bg-emerald-500/10 text-emerald-600 border-emerald-500/20 hover:bg-emerald-500/20"
                            onClick={() => handleStatusUpdate(row.id, 'ACTIVE')}
                            disabled={actionLoading === row.id}
                        >
                            Activate
                        </Button>
                    )}

                    {/* Remove / Restore / Final Delete */}
                    {row.status !== 'REMOVED' && (
                        <Button
                            variant="cosmos"
                            className="py-1 px-3 text-xs h-auto bg-red-500/10 text-red-600 border-red-500/20 hover:bg-red-500/20"
                            onClick={() => handleStatusUpdate(row.id, 'REMOVED')}
                            disabled={actionLoading === row.id}
                        >
                            Remove
                        </Button>
                    )}
                    {row.status === 'REMOVED' && (
                        <>
                            <Button
                                variant="cosmos"
                                className="py-1 px-3 text-xs h-auto bg-emerald-500/10 text-emerald-600 border-emerald-500/20 hover:bg-emerald-500/20"
                                onClick={() => handleStatusUpdate(row.id, 'ACTIVE')}
                                disabled={actionLoading === row.id}
                            >
                                Restore
                            </Button>
                            <Button
                                variant="cosmos"
                                className="py-1 px-3 text-xs h-auto bg-red-600 text-white hover:bg-red-700 border-none shadow-lg shadow-red-900/20"
                                onClick={() => handlePermanentDelete(row.id)}
                                disabled={actionLoading === row.id}
                            >
                                Final Delete
                            </Button>
                        </>
                    )}
                </div>
            )
        }
    ];

    return (
        <div>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 md:mb-6 gap-3 sm:gap-0">
                <div>
                    <h1 className="text-responsive-2xl font-bold" style={{ color: 'var(--primary)' }}>
                        Tenant Management
                    </h1>
                    <p className="text-responsive-sm" style={{ color: 'var(--text-secondary)' }}>Monitor and configure all registered businesses.</p>
                </div>
                <Button variant="cosmos" onClick={() => router.push('/admin/tenants/new')} className="w-full sm:w-auto tap-target">+ Onboard Tenant</Button>
            </div>

            <GlassCard variant="cosmos" className="mb-4 md:mb-6">
                <div className="flex flex-col md:flex-row gap-4 justify-between items-stretch md:items-center">
                    <div className="relative flex-1 w-full">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }}>🔍</span>
                        <input
                            placeholder="Search business name, ID, or phone..."
                            className="w-full rounded pl-10 pr-4 py-2 outline-none border focus:ring-2 focus:ring-indigo-500 text-sm"
                            style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>

                    {/* Status Tabs */}
                    <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-lg overflow-x-auto">
                        {(['ALL', 'ACTIVE', 'SUSPENDED', 'REMOVED'] as const).map((tab) => (
                            <button
                                key={tab}
                                onClick={() => setStatusFilter(tab)}
                                className={`px-3 md:px-4 py-1.5 text-xs font-bold rounded-md transition-all whitespace-nowrap ${statusFilter === tab
                                        ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm'
                                        : 'text-gray-500 dark:text-slate-400 hover:text-gray-700 dark:hover:text-slate-300'
                                    }`}
                            >
                                {tab}
                            </button>
                        ))}
                    </div>
                </div>
            </GlassCard>

            <GlassCard variant="cosmos">
                <GlassTable columns={columns} data={filteredData} variant="cosmos" responsive />
            </GlassCard>
        </div>
    );
}
