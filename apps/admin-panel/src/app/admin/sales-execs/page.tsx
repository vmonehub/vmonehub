'use client';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { GlassTable } from '@/components/ui/GlassTable';
import AddressForm from '@/components/forms/AddressForm';
import { useRouter } from 'next/navigation';
import { Plus, RefreshCw, X } from 'lucide-react';
import { appPrompt } from '@/lib/appDialog';

type SalesStatus = 'ACTIVE' | 'INACTIVE' | 'REMOVED';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INDIAN_PHONE_REGEX = /^(?:\+91)?[6-9]\d{9}$/;

interface SalesExecutive {
    id: string;
    name: string;
    status: SalesStatus;
    totalEarnings: number;
    pendingPayout: number;
    user: { email: string; phone: string; };
    _count?: { activations: number; commissions: number; };
}

export default function SalesExecutivesPage() {
    const router = useRouter();
    const [executives, setExecutives] = useState<SalesExecutive[]>([]);
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED' | 'REMOVED'>('ALL');
    const [actionLoading, setActionLoading] = useState<string | null>(null);
    const [formData, setFormData] = useState({
        name: '', email: '', phone: '', password: '',
        street: '', locality: '', location: '', state: '', pincode: '', profileImage: ''
    });
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string>('');
    const [onboardingBlockedMessage, setOnboardingBlockedMessage] = useState('');
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) { alert('Image size should be less than 5MB'); return; }
        setImageFile(file);
        setImagePreview(URL.createObjectURL(file));
    };

    const fetchExecutives = useCallback(async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${API_URL}/sales/executives`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!res.ok) { const err = await res.json(); throw new Error(err.message || 'Failed'); }
            const rawData = await res.json();
            if (Array.isArray(rawData)) {
                // Deduplicate by id
                const seen = new Set<string>();
                const unique = rawData.filter((e: any) => {
                    if (seen.has(e.id)) return false;
                    seen.add(e.id);
                    return true;
                });
                setExecutives(unique);
            } else {
                setExecutives([]);
            }
        } catch (error) { console.error('Failed to fetch executives:', error); setExecutives([]); }
        finally { setLoading(false); }
    }, [API_URL]);

    useEffect(() => { fetchExecutives(); }, [fetchExecutives]);

    useEffect(() => {
        fetch(`${API_URL}/auth/onboarding-flags`)
            .then(res => res.ok ? res.json() : null)
            .then(flags => {
                if (!flags) return;
                setOnboardingBlockedMessage(
                    flags.allowSalesOnboarding === false
                        ? 'Sales onboarding is currently disabled by admin.'
                        : ''
                );
            })
            .catch(() => setOnboardingBlockedMessage(''));
    }, [API_URL]);

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (onboardingBlockedMessage) { alert(onboardingBlockedMessage); return; }
        const normalizedEmail = formData.email.trim().toLowerCase();
        const normalizedPhone = formData.phone.replace(/[^\d+]/g, '');
        if (!EMAIL_REGEX.test(normalizedEmail)) { alert('Please enter a valid email address'); return; }
        if (!INDIAN_PHONE_REGEX.test(normalizedPhone)) { alert('Please enter a valid Indian mobile number'); return; }
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${API_URL}/sales/executive`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify({ ...formData, email: normalizedEmail, phone: normalizedPhone })
            });
            if (res.ok) {
                alert('Sales executive created successfully!');
                setShowCreateForm(false);
                setFormData({ name: '', email: '', phone: '', password: '', street: '', locality: '', location: '', state: '', pincode: '', profileImage: '' });
                fetchExecutives();
            } else { const error = await res.json(); alert(`Error: ${error.message}`); }
        } catch { alert('Failed to create sales executive'); }
    };

    const updateStatus = async (id: string, status: SalesStatus, reason?: string) => {
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        const token = localStorage.getItem('token');
        setActionLoading(id);
        try {
            const res = await fetch(`${API_URL}/sales/executive/${id}/status`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify({ status, adminId: user.id, reason })
            });
            if (res.ok) { alert(`Status updated to ${status}`); fetchExecutives(); }
            else alert('Failed to update status');
        } catch { alert('Failed to update status'); }
        finally { setActionLoading(null); }
    };

    const handleStatusChange = async (exec: SalesExecutive, newStatus: SalesStatus) => {
        let reason: string | undefined;
        if (newStatus !== 'ACTIVE') {
            const promptResult = await appPrompt(
                `Reason for ${newStatus === 'INACTIVE' ? 'deactivating' : 'removing'} ${exec.name}:`,
                '',
                {
                    title: 'Reason Required',
                    placeholder: 'Enter reason',
                    confirmLabel: 'Continue',
                    required: true,
                },
            );
            if (!promptResult || !promptResult.trim()) {
                alert('Reason is required');
                return;
            }
            reason = promptResult.trim();
        }
        await updateStatus(exec.id, newStatus, reason);
    };

    const getStatusDisplay = (s: SalesStatus) => s === 'INACTIVE' ? 'SUSPENDED' : s;

    const filteredExecutives = executives.filter(exec => {
        const q = search.toLowerCase();
        const match = exec.name.toLowerCase().includes(q) ||
            (exec.user?.email || '').toLowerCase().includes(q) ||
            (exec.user?.phone || '').includes(search);
        if (!match) return false;
        if (statusFilter === 'ALL') return exec.status !== 'REMOVED';
        if (statusFilter === 'SUSPENDED') return exec.status === 'INACTIVE';
        return exec.status === statusFilter;
    });

    const summary = executives.reduce(
        (acc, exec) => {
            if (exec.status === 'ACTIVE') acc.active += 1;
            if (exec.status === 'INACTIVE') acc.suspended += 1;
            if (exec.status === 'REMOVED') acc.removed += 1;
            acc.totalEarnings += Number(exec.totalEarnings || 0);
            acc.totalPending += Number(exec.pendingPayout || 0);
            return acc;
        },
        { active: 0, suspended: 0, removed: 0, totalEarnings: 0, totalPending: 0 }
    );

    const getStatusBadge = (status: SalesStatus) => {
        const d = getStatusDisplay(status);
        if (d === 'ACTIVE') return <span className="admin-badge admin-badge-active">Active</span>;
        if (d === 'SUSPENDED') return <span className="admin-badge admin-badge-suspended">Suspended</span>;
        return <span className="admin-badge admin-badge-removed">Removed</span>;
    };

    const columns = [
        {
            header: 'Executive',
            render: (row: SalesExecutive) => (
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
                        style={{ background: 'linear-gradient(135deg, #3B82F6, #6366F1)' }}>
                        {row.name?.charAt(0)?.toUpperCase()}
                    </div>
                    <div>
                        <div className="font-semibold text-sm" style={{ color: 'var(--ap-text-1)' }}>{row.name}</div>
                        <div className="text-[11px]" style={{ color: 'var(--ap-text-3)' }}>{row.user?.email || 'N/A'}</div>
                    </div>
                </div>
            )
        },
        {
            header: 'Phone',
            render: (row: SalesExecutive) => (
                <span className="text-sm" style={{ color: 'var(--ap-text-2)' }}>{row.user?.phone || 'N/A'}</span>
            )
        },
        {
            header: 'Performance',
            render: (row: SalesExecutive) => (
                <div className="text-sm" style={{ color: 'var(--ap-text-3)' }}>
                    <span className="font-semibold" style={{ color: 'var(--ap-text-1)' }}>{row._count?.activations || 0}</span> act ·{' '}
                    <span className="font-semibold" style={{ color: 'var(--ap-text-1)' }}>{row._count?.commissions || 0}</span> comm
                </div>
            )
        },
        {
            header: 'Earnings',
            className: 'text-right',
            render: (row: SalesExecutive) => (
                <div className="text-right">
                    <div className="font-bold text-sm" style={{ color: 'var(--ap-text-1)' }}>₹{Number(row.totalEarnings).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                    <div className="text-[11px]" style={{ color: '#F59E0B' }}>Pending: ₹{Number(row.pendingPayout || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                </div>
            )
        },
        { header: 'Status', render: (row: SalesExecutive) => getStatusBadge(row.status) },
        {
            header: 'Actions',
            className: 'text-right',
            render: (row: SalesExecutive) => (
                <div className="flex justify-end gap-1.5 flex-wrap">
                    {row.status !== 'REMOVED' && (
                        <button className="px-2.5 py-1 text-xs font-medium rounded-lg text-blue-400 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/20 transition-all"
                            onClick={() => router.push(`/admin/sales-execs/${row.id}`)}>Manage</button>
                    )}
                    {row.status === 'ACTIVE' && (
                        <>
                            <button className="px-2.5 py-1 text-xs font-medium rounded-lg text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 transition-all"
                                onClick={() => handleStatusChange(row, 'INACTIVE')} disabled={actionLoading === row.id}>Suspend</button>
                            <button className="px-2.5 py-1 text-xs font-medium rounded-lg text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 transition-all"
                                onClick={() => handleStatusChange(row, 'REMOVED')} disabled={actionLoading === row.id}>Remove</button>
                        </>
                    )}
                    {row.status === 'INACTIVE' && (
                        <>
                            <button className="px-2.5 py-1 text-xs font-medium rounded-lg text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 transition-all"
                                onClick={() => handleStatusChange(row, 'ACTIVE')} disabled={actionLoading === row.id}>Activate</button>
                            <button className="px-2.5 py-1 text-xs font-medium rounded-lg text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 transition-all"
                                onClick={() => handleStatusChange(row, 'REMOVED')} disabled={actionLoading === row.id}>Remove</button>
                        </>
                    )}
                    {row.status === 'REMOVED' && (
                        <button className="px-2.5 py-1 text-xs font-medium rounded-lg text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 transition-all"
                            onClick={() => handleStatusChange(row, 'ACTIVE')} disabled={actionLoading === row.id}>Restore</button>
                    )}
                </div>
            )
        }
    ];

    const tabColor: Record<string, string> = {
        ALL: 'text-blue-400 bg-blue-500/12 border-blue-500/30',
        ACTIVE: 'text-emerald-400 bg-emerald-500/12 border-emerald-500/30',
        SUSPENDED: 'text-amber-400 bg-amber-500/12 border-amber-500/30',
        REMOVED: 'text-slate-400 bg-slate-500/12 border-slate-500/30',
    };
    const tabInactive = 'text-white/40 border-transparent hover:text-white/70 hover:bg-white/5';

    return (
        <div className="space-y-5 ap-fade-in">
            {/* Hero Header */}
            <div className="admin-hero-banner p-5 md:p-7">
                <div className="relative z-10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-widest mb-2 text-blue-300">Admin / Sales</p>
                        <h1 className="text-2xl md:text-3xl font-black leading-tight text-white">Sales Executives</h1>
                        <p className="text-sm mt-1.5 text-white/80">Manage, track and optimize your sales team performance.</p>
                    </div>
                    <div className="flex gap-2 flex-shrink-0">
                        <button onClick={fetchExecutives}
                            className="p-2 rounded-lg transition-all hover:bg-white/10"
                            style={{ background: 'rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.8)' }}
                            title="Refresh">
                            <RefreshCw size={16} />
                        </button>
                        <button
                            disabled={Boolean(onboardingBlockedMessage)}
                            onClick={() => setShowCreateForm(!showCreateForm)}
                            className="admin-btn admin-btn-primary gap-1.5 px-4 py-2 text-sm"
                        >
                            {showCreateForm ? <><X size={14} /> Cancel</> : <><Plus size={14} /> Add Executive</>}
                        </button>
                    </div>
                </div>
            </div>

            {onboardingBlockedMessage && (
                <div className="rounded-xl border border-amber-500/20 bg-amber-500/8 px-4 py-3 text-sm text-amber-400">
                    {onboardingBlockedMessage}
                </div>
            )}

            {/* Stat Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                {[
                    { label: 'Active', value: summary.active, colorClass: 'admin-stat-card-emerald', numColor: '#34D399' },
                    { label: 'Suspended', value: summary.suspended, colorClass: 'admin-stat-card-amber', numColor: '#FBBF24' },
                    { label: 'Removed', value: summary.removed, colorClass: 'admin-stat-card-rose', numColor: '#94A3B8' },
                    { label: 'Team Earnings', value: `₹${summary.totalEarnings.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, colorClass: 'admin-stat-card-blue', numColor: '#60A5FA' },
                    { label: 'Pending Payout', value: `₹${summary.totalPending.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, colorClass: 'admin-stat-card-violet', numColor: '#C4B5FD' },
                ].map(c => (
                    <div key={c.label} className={`admin-stat-card ${c.colorClass} p-4`}>
                        <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#64748B' }}>{c.label}</p>
                        <p className="text-xl font-black mt-2" style={{ color: c.numColor }}>{c.value}</p>
                    </div>
                ))}
            </div>

            {/* Create Form */}
            {showCreateForm && (
                <div className="admin-page-shell ap-fade-in">
                    <h2 className="text-lg font-bold mb-4" style={{ color: 'var(--ap-text-1)' }}>Create New Sales Executive</h2>
                    <form onSubmit={handleCreate} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {[
                                { key: 'name', label: 'Name *', type: 'text', required: true },
                                { key: 'email', label: 'Email *', type: 'email', required: true },
                                { key: 'phone', label: 'Phone *', type: 'tel', required: true },
                                { key: 'password', label: 'Password *', type: 'password', required: true },
                            ].map(f => (
                                <div key={f.key}>
                                    <label className="text-xs font-semibold mb-1 block" style={{ color: 'var(--ap-text-3)' }}>{f.label}</label>
                                    <input
                                        type={f.type}
                                        required={f.required}
                                        value={(formData as any)[f.key]}
                                        onChange={e => setFormData({ ...formData, [f.key]: e.target.value })}
                                        className="admin-filter-input"
                                        placeholder={`Enter ${f.label.replace(' *', '')}`}
                                    />
                                </div>
                            ))}
                        </div>
                        <AddressForm
                            value={{ street: formData.street, city: formData.location || '', state: formData.state, stateCode: '', pincode: formData.pincode, locality: formData.locality, region: 'URBAN' }}
                            onChange={(field, value) => {
                                if (field === 'city') setFormData(p => ({ ...p, location: value }));
                                else if (field === 'street') setFormData(p => ({ ...p, street: value }));
                                else if (field === 'state') setFormData(p => ({ ...p, state: value }));
                                else if (field === 'pincode') setFormData(p => ({ ...p, pincode: value }));
                                else if (field === 'locality') setFormData(p => ({ ...p, locality: value }));
                            }}
                        />
                        <div>
                            <label className="text-xs font-semibold mb-1 block" style={{ color: 'var(--ap-text-3)' }}>Profile Image *</label>
                            <input type="file" required accept="image/*" capture="environment" onChange={handleImageChange}
                                className="admin-filter-input file:mr-3 file:py-1 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-blue-600 file:text-white hover:file:bg-blue-500" />
                            {imagePreview && <img src={imagePreview} alt="Preview" className="mt-2 w-20 h-20 object-cover rounded-lg" style={{ border: '1px solid rgba(148,163,184,0.2)' }} />}
                        </div>
                        <button type="submit" className="admin-btn admin-btn-primary px-5 py-2 text-sm" disabled={Boolean(onboardingBlockedMessage)}>Create Executive</button>
                    </form>
                </div>
            )}

            {/* Filter Bar */}
            <div className="admin-filter-bar flex flex-col md:flex-row gap-3 items-stretch md:items-center">
                <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">🔍</span>
                    <input
                        className="admin-filter-input"
                        placeholder="Search name, email, or phone..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />
                </div>
                <div className="admin-tab-bar">
                    {(['ALL', 'ACTIVE', 'SUSPENDED', 'REMOVED'] as const).map(tab => {
                        const activeMap: Record<string, string> = { ALL: 'admin-tab-active-blue', ACTIVE: 'admin-tab-active-emerald', SUSPENDED: 'admin-tab-active-amber', REMOVED: 'admin-tab-active-slate' };
                        return <button key={tab} onClick={() => setStatusFilter(tab)} className={`admin-tab ${statusFilter === tab ? activeMap[tab] : ''}`}>{tab}</button>;
                    })}
                </div>
            </div>

            {/* Table */}
            <div className="admin-table-wrap">
                <GlassTable columns={columns} data={filteredExecutives} variant="cosmos" responsive isLoading={loading} emptyMessage="No sales executives found" />
            </div>
        </div>
    );
}
