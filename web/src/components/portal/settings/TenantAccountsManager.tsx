'use client';

import { useEffect, useMemo, useState } from 'react';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';

type Branch = {
    id: string;
    name: string;
    code: string;
    isMain: boolean;
    address?: string | null;
    phone?: string | null;
    email?: string | null;
    taxMode?: 'GST' | 'NON_GST' | null;
    nonGstBillingMode?: 'CUSTOMER_OPTIONAL' | 'CUSTOMER_DISABLED' | null;
    upiId?: string | null;
    upiPayeeName?: string | null;
    upiQrEnabled?: boolean | null;
    bankAccountName?: string | null;
    bankAccountNumber?: string | null;
    bankIFSC?: string | null;
    bankName?: string | null;
    bankBranch?: string | null;
};

type TenantUser = {
    id: string;
    email: string;
    phone?: string | null;
    role: 'TENANT_ADMIN' | 'TENANT_USER' | string;
    isVerified?: boolean;
    branch?: {
        id: string;
        name: string;
        code: string;
        isMain: boolean;
    } | null;
};

type Limits = {
    userLimit: number;
    branchLimit: number;
    invoiceLimit: number;
};

type QrPreference = 'INHERIT' | 'ENABLED' | 'DISABLED';

const isRoleAllowed = (role: string) =>
    role === 'TENANT_ADMIN' || role === 'SUPER_ADMIN' || role === 'SALES_EXECUTIVE';

const normalizePhone = (value: string) => {
    const cleaned = String(value || '').replace(/[^\d]/g, '');
    if (!cleaned) return '';
    if (cleaned.length === 12 && cleaned.startsWith('91')) return cleaned.slice(2);
    return cleaned;
};

const sanitizeBranchCode = (value: string) =>
    String(value || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 12);

const resolveQrPreference = (value: boolean | null | undefined): QrPreference => {
    if (value === true) return 'ENABLED';
    if (value === false) return 'DISABLED';
    return 'INHERIT';
};

const toNullableQrFlag = (value: QrPreference): boolean | null => {
    if (value === 'ENABLED') return true;
    if (value === 'DISABLED') return false;
    return null;
};

const INPUT_CLASS = 'w-full border rounded-lg px-3 py-2 text-sm outline-none';
const INPUT_STYLE = {
    backgroundColor: 'var(--glass-bg)',
    borderColor: 'var(--glass-border)',
    color: 'var(--text-primary)',
} as const;

export function TenantAccountsManager() {
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
    const [tenantId, setTenantId] = useState<string>('');
    const [actorRole, setActorRole] = useState<string>('');
    const [token, setToken] = useState<string>('');

    const [branches, setBranches] = useState<Branch[]>([]);
    const [users, setUsers] = useState<TenantUser[]>([]);
    const [limits, setLimits] = useState<Limits | null>(null);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');

    const [creatingBranch, setCreatingBranch] = useState(false);
    const [creatingUser, setCreatingUser] = useState(false);
    const [savingBranchConfigId, setSavingBranchConfigId] = useState<string | null>(null);

    const [branchForm, setBranchForm] = useState({
        name: '',
        code: '',
        address: '',
        phone: '',
        email: '',
        gstin: '',
        taxMode: '' as '' | 'GST' | 'NON_GST',
        nonGstBillingMode: 'CUSTOMER_OPTIONAL' as 'CUSTOMER_OPTIONAL' | 'CUSTOMER_DISABLED',
        upiId: '',
        upiPayeeName: '',
        upiQrPreference: 'INHERIT' as QrPreference,
        bankAccountName: '',
        bankAccountNumber: '',
        bankIFSC: '',
        bankName: '',
        bankBranch: '',
    });

    const [userForm, setUserForm] = useState({
        email: '',
        password: '',
        phone: '',
        role: 'TENANT_USER' as 'TENANT_USER' | 'TENANT_ADMIN',
        branchId: '',
    });

    const canManage = useMemo(() => isRoleAllowed(actorRole), [actorRole]);
    const canCreateTenantAdmin = useMemo(
        () => actorRole === 'SUPER_ADMIN' || actorRole === 'SALES_EXECUTIVE',
        [actorRole],
    );

    const authHeaders = (withJson = false) => ({
        ...(withJson ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    });

    const clearFlash = () => {
        setError('');
        setMessage('');
    };

    const loadData = async () => {
        if (!tenantId || !token) return;
        setLoading(true);
        clearFlash();

        try {
            const requests: Promise<Response>[] = [
                fetch(`${API_URL}/tenants/${tenantId}/branches`, {
                    headers: authHeaders(),
                }),
                fetch(`${API_URL}/subscriptions/${tenantId}/limits`, {
                    headers: authHeaders(),
                }),
            ];

            if (canManage) {
                requests.push(
                    fetch(`${API_URL}/tenants/${tenantId}/users`, {
                        headers: authHeaders(),
                    }),
                );
            }

            const responses = await Promise.all(requests);
            const [branchRes, limitsRes, usersRes] = responses;

            if (!branchRes.ok) {
                throw new Error('Failed to load branches');
            }
            const branchData = await branchRes.json();
            setBranches(Array.isArray(branchData) ? branchData : []);

            if (limitsRes.ok) {
                const limitsData = await limitsRes.json();
                setLimits(limitsData);
            } else {
                setLimits(null);
            }

            if (usersRes) {
                if (usersRes.ok) {
                    const usersData = await usersRes.json();
                    setUsers(Array.isArray(usersData) ? usersData : []);
                } else if (usersRes.status === 403) {
                    setUsers([]);
                } else {
                    throw new Error('Failed to load users');
                }
            } else {
                setUsers([]);
            }
        } catch (err: any) {
            setError(err?.message || 'Failed to load tenant account data');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const storedToken = localStorage.getItem('token') || '';
        const storedUserRaw = localStorage.getItem('user');
        if (!storedUserRaw) return;

        try {
            const parsed = JSON.parse(storedUserRaw);
            setTenantId(String(parsed?.tenantId || ''));
            setActorRole(String(parsed?.role || ''));
        } catch {
            setTenantId('');
            setActorRole('');
        }
        setToken(storedToken);
    }, []);

    useEffect(() => {
        loadData();
    }, [tenantId, token, canManage]);

    const handleCreateBranch = async () => {
        clearFlash();
        if (!canManage) {
            setError('Only tenant admin can create branches.');
            return;
        }

        const name = branchForm.name.trim();
        if (!name) {
            setError('Branch name is required');
            return;
        }

        setCreatingBranch(true);
        try {
            const res = await fetch(`${API_URL}/tenants/${tenantId}/branches`, {
                method: 'POST',
                headers: authHeaders(true),
                body: JSON.stringify({
                    name,
                    code: sanitizeBranchCode(branchForm.code) || undefined,
                    address: branchForm.address.trim() || undefined,
                    phone: normalizePhone(branchForm.phone) || undefined,
                    email: branchForm.email.trim().toLowerCase() || undefined,
                    gstin: branchForm.gstin.trim().toUpperCase() || undefined,
                    taxMode: branchForm.taxMode || undefined,
                    nonGstBillingMode: branchForm.nonGstBillingMode,
                    upiId: branchForm.upiId.trim().toLowerCase() || undefined,
                    upiPayeeName: branchForm.upiPayeeName.trim() || undefined,
                    upiQrEnabled: toNullableQrFlag(branchForm.upiQrPreference),
                    bankAccountName: branchForm.bankAccountName.trim() || undefined,
                    bankAccountNumber: branchForm.bankAccountNumber.trim() || undefined,
                    bankIFSC: branchForm.bankIFSC.trim().toUpperCase() || undefined,
                    bankName: branchForm.bankName.trim() || undefined,
                    bankBranch: branchForm.bankBranch.trim() || undefined,
                }),
            });

            const payload = await res.json().catch(() => ({}));
            if (!res.ok) {
                const msg = Array.isArray(payload?.message)
                    ? payload.message.join(', ')
                    : payload?.message || 'Failed to create branch';
                throw new Error(msg);
            }

            setBranchForm({
                name: '',
                code: '',
                address: '',
                phone: '',
                email: '',
                gstin: '',
                taxMode: '',
                nonGstBillingMode: 'CUSTOMER_OPTIONAL',
                upiId: '',
                upiPayeeName: '',
                upiQrPreference: 'INHERIT',
                bankAccountName: '',
                bankAccountNumber: '',
                bankIFSC: '',
                bankName: '',
                bankBranch: '',
            });
            setMessage('Branch created successfully');
            await loadData();
        } catch (err: any) {
            setError(err?.message || 'Failed to create branch');
        } finally {
            setCreatingBranch(false);
        }
    };

    const handleSaveBranchConfig = async (
        branch: Branch,
        updates: {
            taxMode?: '' | 'GST' | 'NON_GST';
            nonGstBillingMode?: 'CUSTOMER_OPTIONAL' | 'CUSTOMER_DISABLED';
            upiId?: string;
            upiPayeeName?: string;
            upiQrEnabled?: boolean | null;
            bankAccountName?: string;
            bankAccountNumber?: string;
            bankIFSC?: string;
            bankName?: string;
            bankBranch?: string;
        },
    ) => {
        clearFlash();
        if (!canManage) {
            setError('Only tenant admin can update branch settings.');
            return;
        }

        setSavingBranchConfigId(branch.id);
        try {
            const res = await fetch(`${API_URL}/tenants/${tenantId}/branches/${branch.id}`, {
                method: 'PATCH',
                headers: authHeaders(true),
                body: JSON.stringify({
                    taxMode:
                        updates.taxMode !== undefined
                            ? (updates.taxMode || null)
                            : branch.taxMode || null,
                    nonGstBillingMode:
                        updates.nonGstBillingMode || branch.nonGstBillingMode || 'CUSTOMER_OPTIONAL',
                    upiId:
                        updates.upiId !== undefined
                            ? (updates.upiId.trim().toLowerCase() || null)
                            : branch.upiId || null,
                    upiPayeeName:
                        updates.upiPayeeName !== undefined
                            ? (updates.upiPayeeName.trim() || null)
                            : branch.upiPayeeName || null,
                    upiQrEnabled:
                        updates.upiQrEnabled !== undefined
                            ? updates.upiQrEnabled
                            : (branch.upiQrEnabled ?? null),
                    bankAccountName:
                        updates.bankAccountName !== undefined
                            ? (updates.bankAccountName.trim() || null)
                            : branch.bankAccountName || null,
                    bankAccountNumber:
                        updates.bankAccountNumber !== undefined
                            ? (updates.bankAccountNumber.trim() || null)
                            : branch.bankAccountNumber || null,
                    bankIFSC:
                        updates.bankIFSC !== undefined
                            ? (updates.bankIFSC.trim().toUpperCase() || null)
                            : branch.bankIFSC || null,
                    bankName:
                        updates.bankName !== undefined
                            ? (updates.bankName.trim() || null)
                            : branch.bankName || null,
                    bankBranch:
                        updates.bankBranch !== undefined
                            ? (updates.bankBranch.trim() || null)
                            : branch.bankBranch || null,
                }),
            });

            const payload = await res.json().catch(() => ({}));
            if (!res.ok) {
                const msg = Array.isArray(payload?.message)
                    ? payload.message.join(', ')
                    : payload?.message || 'Failed to save branch tax settings';
                throw new Error(msg);
            }
            setMessage(`Saved branch settings for ${branch.name}`);
            await loadData();
        } catch (err: any) {
            setError(err?.message || 'Failed to save branch settings');
        } finally {
            setSavingBranchConfigId(null);
        }
    };

    const handleCreateUser = async () => {
        clearFlash();
        if (!canManage) {
            setError('Only tenant admin can create users.');
            return;
        }

        const email = userForm.email.trim().toLowerCase();
        if (!email) {
            setError('User email is required');
            return;
        }
        if (!userForm.password || userForm.password.length < 6) {
            setError('User password must be at least 6 characters');
            return;
        }
        if (userForm.role === 'TENANT_ADMIN' && !canCreateTenantAdmin) {
            setError('Only super admin or sales executive can create tenant admins');
            return;
        }

        setCreatingUser(true);
        try {
            const res = await fetch(`${API_URL}/tenants/${tenantId}/users`, {
                method: 'POST',
                headers: authHeaders(true),
                body: JSON.stringify({
                    email,
                    password: userForm.password,
                    phone: normalizePhone(userForm.phone) || undefined,
                    role: userForm.role,
                    branchId: userForm.branchId || undefined,
                }),
            });

            const payload = await res.json().catch(() => ({}));
            if (!res.ok) {
                const msg = Array.isArray(payload?.message)
                    ? payload.message.join(', ')
                    : payload?.message || 'Failed to create user';
                throw new Error(msg);
            }

            setUserForm({
                email: '',
                password: '',
                phone: '',
                role: 'TENANT_USER',
                branchId: '',
            });
            setMessage('User created successfully');
            await loadData();
        } catch (err: any) {
            setError(err?.message || 'Failed to create user');
        } finally {
            setCreatingUser(false);
        }
    };

    const formatLimit = (value: number | undefined) => {
        if (typeof value !== 'number') return '-';
        if (value >= 999999) return 'Unlimited';
        return String(value);
    };

    if (!tenantId) {
        return (
            <GlassCard variant="fresh">
                <p className="text-sm text-[var(--text-muted)]">
                    Tenant context not found. Please login again.
                </p>
            </GlassCard>
        );
    }

    return (
        <section>
            <h2
                className="text-sm font-bold uppercase mb-3 ml-1"
                style={{ color: 'var(--text-muted)' }}
            >
                Team & Branch Management
            </h2>
            <GlassCard variant="fresh">
                <div className="space-y-5">
                    <div
                        className="rounded-lg border px-3 py-2 text-xs"
                        style={{
                            borderColor: 'var(--glass-border)',
                            backgroundColor: 'var(--glass-bg)',
                            color: 'var(--text-muted)',
                        }}
                    >
                        Branch and user changes are saved immediately when you click <span className="font-semibold">Create</span>.
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div className="rounded-lg border p-3" style={{ borderColor: 'var(--glass-border)' }}>
                            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                Branches
                            </p>
                            <p className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                                {branches.length} / {formatLimit(limits?.branchLimit)}
                            </p>
                        </div>
                        <div className="rounded-lg border p-3" style={{ borderColor: 'var(--glass-border)' }}>
                            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                Users
                            </p>
                            <p className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                                {canManage ? users.length : '-'} / {formatLimit(limits?.userLimit)}
                            </p>
                        </div>
                        <div className="rounded-lg border p-3" style={{ borderColor: 'var(--glass-border)' }}>
                            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                Invoice Limit
                            </p>
                            <p className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                                {formatLimit(limits?.invoiceLimit)}
                            </p>
                        </div>
                    </div>

                    {!canManage && (
                        <p className="text-xs text-amber-500">
                            You can view branch usage. Creating users/branches requires tenant admin access.
                        </p>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <div className="rounded-lg border p-4 space-y-3" style={{ borderColor: 'var(--glass-border)' }}>
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                                    Branches
                                </h3>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={loadData}
                                    disabled={loading}
                                >
                                    Refresh
                                </Button>
                            </div>

                            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                Existing branches
                            </p>
                            <div className="space-y-2 max-h-[28rem] overflow-auto pr-1">
                                {branches.map((branch) => (
                                    <div
                                        key={branch.id}
                                        className="rounded border px-3 py-2 text-xs space-y-2"
                                        style={{ borderColor: 'var(--glass-border)' }}
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                                                {branch.name}
                                            </span>
                                            <span style={{ color: 'var(--text-muted)' }}>
                                                {branch.code} {branch.isMain ? '(Main)' : ''}
                                            </span>
                                        </div>
                                        {branch.address && (
                                            <p className="mt-1" style={{ color: 'var(--text-muted)' }}>
                                                {branch.address}
                                            </p>
                                        )}
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                                            <label className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                                                Tax Mode Override
                                                <select
                                                    defaultValue={branch.taxMode || ''}
                                                    onChange={(e) =>
                                                        handleSaveBranchConfig(branch, {
                                                            taxMode: (e.target.value as '' | 'GST' | 'NON_GST'),
                                                        })
                                                    }
                                                    disabled={savingBranchConfigId === branch.id || !canManage}
                                                    className={`${INPUT_CLASS} mt-1`}
                                                    style={INPUT_STYLE}
                                                >
                                                    <option value="">Inherit Tenant Default</option>
                                                    <option value="GST">GST</option>
                                                    <option value="NON_GST">Non-GST</option>
                                                </select>
                                            </label>
                                            <label className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                                                Non-GST Billing Mode
                                                <select
                                                    defaultValue={branch.nonGstBillingMode || 'CUSTOMER_OPTIONAL'}
                                                    onChange={(e) =>
                                                        handleSaveBranchConfig(branch, {
                                                            nonGstBillingMode: e.target.value as 'CUSTOMER_OPTIONAL' | 'CUSTOMER_DISABLED',
                                                        })
                                                    }
                                                    disabled={savingBranchConfigId === branch.id || !canManage}
                                                    className={`${INPUT_CLASS} mt-1`}
                                                    style={INPUT_STYLE}
                                                >
                                                    <option value="CUSTOMER_OPTIONAL">Customer Optional</option>
                                                    <option value="CUSTOMER_DISABLED">Customer Disabled</option>
                                                </select>
                                            </label>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                                            <label className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                                                UPI ID Override
                                                <input
                                                    defaultValue={branch.upiId || ''}
                                                    placeholder="branch@upi"
                                                    onBlur={(e) =>
                                                        handleSaveBranchConfig(branch, {
                                                            upiId: e.target.value,
                                                        })
                                                    }
                                                    disabled={savingBranchConfigId === branch.id || !canManage}
                                                    className={`${INPUT_CLASS} mt-1`}
                                                    style={INPUT_STYLE}
                                                />
                                            </label>
                                            <label className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                                                UPI Payee Name
                                                <input
                                                    defaultValue={branch.upiPayeeName || ''}
                                                    placeholder="Branch payee name"
                                                    onBlur={(e) =>
                                                        handleSaveBranchConfig(branch, {
                                                            upiPayeeName: e.target.value,
                                                        })
                                                    }
                                                    disabled={savingBranchConfigId === branch.id || !canManage}
                                                    className={`${INPUT_CLASS} mt-1`}
                                                    style={INPUT_STYLE}
                                                />
                                            </label>
                                            <label className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                                                Invoice QR Preference
                                                <select
                                                    defaultValue={resolveQrPreference(branch.upiQrEnabled)}
                                                    onChange={(e) =>
                                                        handleSaveBranchConfig(branch, {
                                                            upiQrEnabled: toNullableQrFlag(
                                                                e.target.value as QrPreference,
                                                            ),
                                                        })
                                                    }
                                                    disabled={savingBranchConfigId === branch.id || !canManage}
                                                    className={`${INPUT_CLASS} mt-1`}
                                                    style={INPUT_STYLE}
                                                >
                                                    <option value="INHERIT">Inherit Tenant Setting</option>
                                                    <option value="ENABLED">Enabled</option>
                                                    <option value="DISABLED">Disabled</option>
                                                </select>
                                            </label>
                                            <label className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                                                Account Holder Name
                                                <input
                                                    defaultValue={branch.bankAccountName || ''}
                                                    placeholder="Account holder"
                                                    onBlur={(e) =>
                                                        handleSaveBranchConfig(branch, {
                                                            bankAccountName: e.target.value,
                                                        })
                                                    }
                                                    disabled={savingBranchConfigId === branch.id || !canManage}
                                                    className={`${INPUT_CLASS} mt-1`}
                                                    style={INPUT_STYLE}
                                                />
                                            </label>
                                            <label className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                                                Account Number
                                                <input
                                                    defaultValue={branch.bankAccountNumber || ''}
                                                    placeholder="Account number"
                                                    onBlur={(e) =>
                                                        handleSaveBranchConfig(branch, {
                                                            bankAccountNumber: e.target.value,
                                                        })
                                                    }
                                                    disabled={savingBranchConfigId === branch.id || !canManage}
                                                    className={`${INPUT_CLASS} mt-1`}
                                                    style={INPUT_STYLE}
                                                />
                                            </label>
                                            <label className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                                                IFSC
                                                <input
                                                    defaultValue={branch.bankIFSC || ''}
                                                    placeholder="ABCD0123456"
                                                    onBlur={(e) =>
                                                        handleSaveBranchConfig(branch, {
                                                            bankIFSC: e.target.value,
                                                        })
                                                    }
                                                    disabled={savingBranchConfigId === branch.id || !canManage}
                                                    className={`${INPUT_CLASS} mt-1`}
                                                    style={INPUT_STYLE}
                                                />
                                            </label>
                                            <label className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                                                Bank Name
                                                <input
                                                    defaultValue={branch.bankName || ''}
                                                    placeholder="Bank name"
                                                    onBlur={(e) =>
                                                        handleSaveBranchConfig(branch, {
                                                            bankName: e.target.value,
                                                        })
                                                    }
                                                    disabled={savingBranchConfigId === branch.id || !canManage}
                                                    className={`${INPUT_CLASS} mt-1`}
                                                    style={INPUT_STYLE}
                                                />
                                            </label>
                                            <label className="text-[11px] font-medium md:col-span-2" style={{ color: 'var(--text-secondary)' }}>
                                                Bank Branch
                                                <input
                                                    defaultValue={branch.bankBranch || ''}
                                                    placeholder="Branch name"
                                                    onBlur={(e) =>
                                                        handleSaveBranchConfig(branch, {
                                                            bankBranch: e.target.value,
                                                        })
                                                    }
                                                    disabled={savingBranchConfigId === branch.id || !canManage}
                                                    className={`${INPUT_CLASS} mt-1`}
                                                    style={INPUT_STYLE}
                                                />
                                            </label>
                                        </div>
                                    </div>
                                ))}
                                {!branches.length && (
                                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                        No branches found.
                                    </p>
                                )}
                            </div>

                            {canManage && (
                                <div
                                    className="rounded-lg border p-3 space-y-3"
                                    style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg)' }}
                                >
                                    <div>
                                        <h4 className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                                            Add New Branch
                                        </h4>
                                        <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                                            Required: Branch name. Other fields are optional.
                                        </p>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                        <div className="md:col-span-2">
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                Branch Name *
                                            </label>
                                            <input
                                                value={branchForm.name}
                                                onChange={(e) =>
                                                    setBranchForm((prev) => ({ ...prev, name: e.target.value }))
                                                }
                                                placeholder="Eg: Chennai Branch"
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            />
                                        </div>

                                        <div>
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                Branch Code
                                            </label>
                                            <input
                                                value={branchForm.code}
                                                onChange={(e) =>
                                                    setBranchForm((prev) => ({
                                                        ...prev,
                                                        code: sanitizeBranchCode(e.target.value),
                                                    }))
                                                }
                                                placeholder="Eg: CHN01"
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                Phone
                                            </label>
                                            <input
                                                value={branchForm.phone}
                                                onChange={(e) =>
                                                    setBranchForm((prev) => ({ ...prev, phone: e.target.value }))
                                                }
                                                placeholder="Phone number"
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                Email
                                            </label>
                                            <input
                                                value={branchForm.email}
                                                onChange={(e) =>
                                                    setBranchForm((prev) => ({ ...prev, email: e.target.value }))
                                                }
                                                placeholder="branch@company.com"
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                GSTIN
                                            </label>
                                            <input
                                                value={branchForm.gstin}
                                                onChange={(e) =>
                                                    setBranchForm((prev) => ({
                                                        ...prev,
                                                        gstin: e.target.value.toUpperCase(),
                                                    }))
                                                }
                                                placeholder="15 character GSTIN"
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                Tax Mode Override
                                            </label>
                                            <select
                                                value={branchForm.taxMode}
                                                onChange={(e) =>
                                                    setBranchForm((prev) => ({
                                                        ...prev,
                                                        taxMode: e.target.value as '' | 'GST' | 'NON_GST',
                                                    }))
                                                }
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            >
                                                <option value="">Inherit Tenant Default</option>
                                                <option value="GST">GST</option>
                                                <option value="NON_GST">Non-GST</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                Non-GST Billing
                                            </label>
                                            <select
                                                value={branchForm.nonGstBillingMode}
                                                onChange={(e) =>
                                                    setBranchForm((prev) => ({
                                                        ...prev,
                                                        nonGstBillingMode: e.target.value as 'CUSTOMER_OPTIONAL' | 'CUSTOMER_DISABLED',
                                                    }))
                                                }
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            >
                                                <option value="CUSTOMER_OPTIONAL">Customer Optional</option>
                                                <option value="CUSTOMER_DISABLED">Customer Disabled</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                UPI ID Override
                                            </label>
                                            <input
                                                value={branchForm.upiId}
                                                onChange={(e) =>
                                                    setBranchForm((prev) => ({
                                                        ...prev,
                                                        upiId: e.target.value,
                                                    }))
                                                }
                                                placeholder="branch@upi"
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                UPI Payee Name
                                            </label>
                                            <input
                                                value={branchForm.upiPayeeName}
                                                onChange={(e) =>
                                                    setBranchForm((prev) => ({
                                                        ...prev,
                                                        upiPayeeName: e.target.value,
                                                    }))
                                                }
                                                placeholder="Branch payee name"
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                Invoice QR Preference
                                            </label>
                                            <select
                                                value={branchForm.upiQrPreference}
                                                onChange={(e) =>
                                                    setBranchForm((prev) => ({
                                                        ...prev,
                                                        upiQrPreference: e.target.value as QrPreference,
                                                    }))
                                                }
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            >
                                                <option value="INHERIT">Inherit Tenant Setting</option>
                                                <option value="ENABLED">Enabled</option>
                                                <option value="DISABLED">Disabled</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                Account Holder Name
                                            </label>
                                            <input
                                                value={branchForm.bankAccountName}
                                                onChange={(e) =>
                                                    setBranchForm((prev) => ({
                                                        ...prev,
                                                        bankAccountName: e.target.value,
                                                    }))
                                                }
                                                placeholder="Account holder"
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                Account Number
                                            </label>
                                            <input
                                                value={branchForm.bankAccountNumber}
                                                onChange={(e) =>
                                                    setBranchForm((prev) => ({
                                                        ...prev,
                                                        bankAccountNumber: e.target.value,
                                                    }))
                                                }
                                                placeholder="Account number"
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                IFSC
                                            </label>
                                            <input
                                                value={branchForm.bankIFSC}
                                                onChange={(e) =>
                                                    setBranchForm((prev) => ({
                                                        ...prev,
                                                        bankIFSC: e.target.value.toUpperCase(),
                                                    }))
                                                }
                                                placeholder="ABCD0123456"
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                Bank Name
                                            </label>
                                            <input
                                                value={branchForm.bankName}
                                                onChange={(e) =>
                                                    setBranchForm((prev) => ({
                                                        ...prev,
                                                        bankName: e.target.value,
                                                    }))
                                                }
                                                placeholder="Bank name"
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            />
                                        </div>
                                        <div className="md:col-span-2">
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                Bank Branch
                                            </label>
                                            <input
                                                value={branchForm.bankBranch}
                                                onChange={(e) =>
                                                    setBranchForm((prev) => ({
                                                        ...prev,
                                                        bankBranch: e.target.value,
                                                    }))
                                                }
                                                placeholder="Branch name"
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            />
                                        </div>

                                        <div className="md:col-span-2">
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                Address
                                            </label>
                                            <input
                                                value={branchForm.address}
                                                onChange={(e) =>
                                                    setBranchForm((prev) => ({ ...prev, address: e.target.value }))
                                                }
                                                placeholder="Street, area, city"
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            />
                                        </div>
                                    </div>

                                    <div className="flex flex-col sm:flex-row items-center justify-end gap-3 mt-2">
                                        {(error || message) && !creatingUser && (
                                            <div className={`mr-auto rounded-lg border px-3 py-2 text-sm ${error ? 'border-red-500/30 bg-red-500/10 text-red-500' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600'} animate-fade-in flex items-center gap-2`}>
                                                {!error && <span>✓</span>} {error || message}
                                            </div>
                                        )}
                                        <Button variant="fresh" size="sm" onClick={handleCreateBranch} disabled={creatingBranch}>
                                            {creatingBranch ? 'Creating...' : 'Create Branch'}
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="rounded-lg border p-4 space-y-3" style={{ borderColor: 'var(--glass-border)' }}>
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                                    Tenant Users
                                </h3>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={loadData}
                                    disabled={loading}
                                >
                                    Refresh
                                </Button>
                            </div>

                            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                Existing users
                            </p>
                            <div className="space-y-2 max-h-52 overflow-auto pr-1">
                                {canManage && users.map((user) => (
                                    <div
                                        key={user.id}
                                        className="rounded border px-3 py-2 text-xs"
                                        style={{ borderColor: 'var(--glass-border)' }}
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                                                {user.email}
                                            </span>
                                            <span style={{ color: 'var(--text-muted)' }}>{user.role}</span>
                                        </div>
                                        <p className="mt-1" style={{ color: 'var(--text-muted)' }}>
                                            Branch: {user.branch?.name || 'Main Branch'}
                                        </p>
                                        <p style={{ color: 'var(--text-muted)' }}>
                                            Verification: {user.isVerified ? 'Verified' : 'Not verified'}
                                        </p>
                                    </div>
                                ))}
                                {!canManage && (
                                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                        User list is visible only for tenant admin.
                                    </p>
                                )}
                                {canManage && !users.length && (
                                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                        No tenant users found.
                                    </p>
                                )}
                            </div>

                            {canManage && (
                                <div
                                    className="rounded-lg border p-3 space-y-3"
                                    style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg)' }}
                                >
                                    <div>
                                        <h4 className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                                            Add New User
                                        </h4>
                                        <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                                            Required: email and password (minimum 6 characters).
                                        </p>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                        <div className="md:col-span-2">
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                User Email *
                                            </label>
                                            <input
                                                value={userForm.email}
                                                onChange={(e) =>
                                                    setUserForm((prev) => ({ ...prev, email: e.target.value }))
                                                }
                                                placeholder="staff@company.com"
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                Password *
                                            </label>
                                            <input
                                                type="password"
                                                value={userForm.password}
                                                onChange={(e) =>
                                                    setUserForm((prev) => ({ ...prev, password: e.target.value }))
                                                }
                                                placeholder="Minimum 6 characters"
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                Phone
                                            </label>
                                            <input
                                                value={userForm.phone}
                                                onChange={(e) =>
                                                    setUserForm((prev) => ({ ...prev, phone: e.target.value }))
                                                }
                                                placeholder="Phone number"
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                Role
                                            </label>
                                            <select
                                                value={userForm.role}
                                                onChange={(e) =>
                                                    setUserForm((prev) => ({
                                                        ...prev,
                                                        role: e.target.value as 'TENANT_USER' | 'TENANT_ADMIN',
                                                    }))
                                                }
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            >
                                                <option value="TENANT_USER">Tenant User</option>
                                                {canCreateTenantAdmin && (
                                                    <option value="TENANT_ADMIN">Tenant Admin</option>
                                                )}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                Branch Assignment
                                            </label>
                                            <select
                                                value={userForm.branchId}
                                                onChange={(e) =>
                                                    setUserForm((prev) => ({ ...prev, branchId: e.target.value }))
                                                }
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            >
                                                <option value="">System Default (Main Branch)</option>
                                                {branches.map((branch) => (
                                                    <option key={branch.id} value={branch.id}>
                                                        {branch.name} ({branch.code}) {branch.isMain && !branch.name.toLowerCase().includes('main') ? '- Main' : ''}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>

                                    <div className="flex flex-col sm:flex-row items-center justify-end gap-3 mt-2">
                                        {(error || message) && !creatingBranch && (
                                            <div className={`mr-auto rounded-lg border px-3 py-2 text-sm ${error ? 'border-red-500/30 bg-red-500/10 text-red-500' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600'} animate-fade-in flex items-center gap-2`}>
                                                {!error && <span>✓</span>} {error || message}
                                            </div>
                                        )}
                                        <Button variant="fresh" size="sm" onClick={handleCreateUser} disabled={creatingUser}>
                                            {creatingUser ? 'Creating...' : 'Create User'}
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </GlassCard>
        </section>
    );
}
