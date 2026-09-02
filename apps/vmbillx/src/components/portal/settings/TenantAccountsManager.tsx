'use client';

import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useShop } from '@/context/ShopContext';
import { getAuthClaimsFromStorage, getAuthTenantIdFromStorage, getTokenFromStorage } from '@/lib/auth/token';
import { 
    Users, 
    ShieldCheck, 
    MapPin, 
    Plus, 
    Mail, 
    Phone, 
    CreditCard, 
    Building2, 
    X,
    UserPlus,
    Lock,
    Globe,
    RefreshCw,
    CheckCircle2,
    AlertCircle,
    Trash2,
    Settings,
    Edit3
} from 'lucide-react';

type TenantContactDetails = {
    name?: string;
    phone?: string;
    email?: string;
    gstin?: string;
    upiId?: string;
    upiPayeeName?: string;
    bankAccountName?: string;
    bankAccountNumber?: string;
    bankIFSC?: string;
    bankName?: string;
    bankBranch?: string;
    defaultTaxMode?: 'GST' | 'NON_GST';
};

type Branch = {
    id: string;
    name: string;
    code: string;
    isMain: boolean;
    address?: string | null;
    phone?: string | null;
    email?: string | null;
    gstin?: string | null;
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
    jurisdictionCity?: string | null;
};

type TenantUser = {
    id: string;
    email: string;
    phone?: string | null;
    role: 'TENANT_ADMIN' | 'TENANT_USER' | 'TENANT_CA' | string;
    isVerified?: boolean;
    isActive?: boolean;
    permissions?: string[];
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
    caLimit: number;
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

const INPUT_CLASS = 'w-full h-8 rounded-md border border-gray-200 bg-white px-3 text-[12px] text-gray-900 placeholder-gray-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600/10 disabled:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed transition-all';
const SELECT_CLASS = 'w-full h-8 rounded-md border border-gray-200 bg-white px-2.5 text-[12px] text-gray-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600/10 disabled:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed transition-all';
const LABEL_CLASS = 'block mb-1 text-[11px] font-medium text-gray-700';

export function TenantAccountsManager({ tenantBankDetails: tenantDetails }: { tenantBankDetails?: TenantContactDetails }) {
    const { fetchShopDetails } = useShop();
    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
    const [tenantId, setTenantId] = useState<string>('');
    const [actorRole, setActorRole] = useState<string>('');
    const [token, setToken] = useState<string>('');

    const [activeSubTab, setActiveSubTab] = useState<'users' | 'branches'>('users');
    const [branches, setBranches] = useState<Branch[]>([]);
    const [users, setUsers] = useState<TenantUser[]>([]);
    const [limits, setLimits] = useState<Limits | null>(null);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');

    const [creatingBranch, setCreatingBranch] = useState(false);
    const [creatingUser, setCreatingUser] = useState(false);
    const [showCreateBranchDialog, setShowCreateBranchDialog] = useState(false);
    const [showCreateUserDialog, setShowCreateUserDialog] = useState(false);
    const [showCreateCADialog, setShowCreateCADialog] = useState(false);
    const [savingUserActionId, setSavingUserActionId] = useState<string | null>(null);
    const [editingUserId, setEditingUserId] = useState<string | null>(null);
    const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
    const [savingBranchId, setSavingBranchId] = useState<string | null>(null);

    const [branchEdits, setBranchEdits] = useState<Record<string, {
        name: string;
        address: string;
        phone: string;
        email: string;
        gstin: string;
        taxMode: 'GST' | 'NON_GST' | 'INHERIT';
        nonGstBillingMode: 'CUSTOMER_OPTIONAL' | 'CUSTOMER_DISABLED';
        upiId: string;
        upiPayeeName: string;
        upiQrPreference: QrPreference;
        bankAccountName: string;
        bankAccountNumber: string;
        bankIFSC: string;
        bankName: string;
        bankBranch: string;
        jurisdictionCity: string;
    }>>({});

    const [userForm, setUserForm] = useState({
        email: '',
        password: '',
        phone: '',
        role: 'TENANT_USER' as 'TENANT_USER' | 'TENANT_ADMIN',
        branchId: '',
        permissions: ['INVOICES', 'INVENTORY', 'REPORTS'] as string[]
    });

    const [caForm, setCaForm] = useState({
        email: '',
        password: '',
        phone: ''
    });

    const [userEditForm, setUserEditForm] = useState<{
        email: string;
        phone: string;
        role: 'TENANT_USER' | 'TENANT_ADMIN' | 'TENANT_CA';
        branchId: string;
        password: string;
        isActive: boolean;
        permissions: string[];
    }>({
        email: '',
        phone: '',
        role: 'TENANT_USER',
        branchId: '',
        password: '',
        isActive: true,
        permissions: []
    });

    const [branchForm, setBranchForm] = useState({
        name: '',
        code: '',
        address: '',
        phone: '',
        email: '',
        gstin: '',
        upiId: '',
        upiPayeeName: '',
        upiQrPreference: 'INHERIT' as QrPreference,
        bankAccountName: '',
        bankAccountNumber: '',
        bankIFSC: '',
        bankName: '',
        bankBranch: '',
    });

    useEffect(() => {
        const storedToken = getTokenFromStorage() || '';
        const claims = getAuthClaimsFromStorage();
        setTenantId(getAuthTenantIdFromStorage() || '');
        setActorRole(String(claims?.role || ''));
        setToken(storedToken);
    }, []);

    const canManage = useMemo(() => isRoleAllowed(actorRole), [actorRole]);

    const authHeaders = (withJson = false) => ({
        ...(withJson ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    });

    const clearFlash = () => {
        setError('');
        setMessage('');
    };

    useEffect(() => {
        setBranchEdits(prev => {
            const next = { ...prev };
            branches.forEach(b => {
                const existing = next[b.id];
                if (!existing) {
                    next[b.id] = {
                        name: b.name || '',
                        address: b.address || '',
                        phone: b.phone || (b.isMain ? tenantDetails?.phone : '') || '',
                        email: b.email || (b.isMain ? tenantDetails?.email : '') || '',
                        gstin: b.gstin || (b.isMain ? tenantDetails?.gstin : '') || '',
                        taxMode: (b.taxMode as any) || 'INHERIT',
                        nonGstBillingMode: b.nonGstBillingMode || 'CUSTOMER_OPTIONAL',
                        upiId: b.upiId || (b.isMain ? tenantDetails?.upiId : '') || '',
                        upiPayeeName: b.upiPayeeName || (b.isMain ? tenantDetails?.upiPayeeName : '') || '',
                        upiQrPreference: resolveQrPreference(b.upiQrEnabled),
                        bankAccountName: b.bankAccountName || (b.isMain ? tenantDetails?.bankAccountName : '') || '',
                        bankAccountNumber: b.bankAccountNumber || (b.isMain ? tenantDetails?.bankAccountNumber : '') || '',
                        bankIFSC: b.bankIFSC || (b.isMain ? tenantDetails?.bankIFSC : '') || '',
                        bankName: b.bankName || (b.isMain ? tenantDetails?.bankName : '') || '',
                        bankBranch: b.bankBranch || (b.isMain ? tenantDetails?.bankBranch : '') || '',
                        jurisdictionCity: b.jurisdictionCity || '',
                    };
                }
            });
            return next;
        });
    }, [branches, tenantDetails]);

    const loadData = async () => {
        if (!tenantId || !token) return;
        setLoading(true);
        clearFlash();

        try {
            const requests: Promise<Response>[] = [
                fetch(`${API_URL}/tenants/${tenantId}/branches`, { headers: authHeaders() }),
                fetch(`${API_URL}/subscriptions/${tenantId}/limits`, { headers: authHeaders() }),
            ];

            if (canManage) {
                requests.push(
                    fetch(`${API_URL}/tenants/${tenantId}/users`, { headers: authHeaders() })
                );
            }

            const responses = await Promise.all(requests);
            const [branchRes, limitsRes, usersRes] = responses;

            if (branchRes.ok) {
                const branchData = await branchRes.json();
                setBranches(Array.isArray(branchData) ? branchData : []);
            }

            if (limitsRes.ok) {
                const limitsData = await limitsRes.json();
                setLimits(limitsData);
            }

            if (usersRes && usersRes.ok) {
                const usersData = await usersRes.json();
                setUsers(Array.isArray(usersData) ? usersData : []);
            }
        } catch (err: any) {
            setError(err?.message || 'Failed to load team data');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, [tenantId, token, canManage]);

    const handleCreateUser = async () => {
        clearFlash();
        if (!canManage) {
            setError('Only tenant admin can invite users.');
            return;
        }

        const email = userForm.email.trim().toLowerCase();
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            setError('Please enter a valid email address.');
            return;
        }

        if (!userForm.password || userForm.password.length < 6) {
            setError('Password must be at least 6 characters.');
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
                    permissions: userForm.role === 'TENANT_USER' ? userForm.permissions : []
                }),
            });

            const payload = await res.json().catch(() => ({}));
            if (!res.ok) {
                const msg = Array.isArray(payload?.message) ? payload.message.join(', ') : payload?.message || 'Failed to invite user';
                throw new Error(msg);
            }

            setMessage(`Invited user ${email} successfully as ${userForm.role === 'TENANT_ADMIN' ? 'Admin' : 'Standard User'}.`);
            setShowCreateUserDialog(false);
            setUserForm({
                email: '',
                password: '',
                phone: '',
                role: 'TENANT_USER',
                branchId: '',
                permissions: ['INVOICES', 'INVENTORY', 'REPORTS']
            });
            await loadData();
        } catch (err: any) {
            setError(err?.message || 'Failed to create user');
        } finally {
            setCreatingUser(false);
        }
    };

    const handleCreateCA = async () => {
        clearFlash();
        if (!canManage) {
            setError('Only tenant admin can add CA accounts.');
            return;
        }

        const email = caForm.email.trim().toLowerCase();
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            setError('Please enter a valid email address.');
            return;
        }

        if (!caForm.password || caForm.password.length < 6) {
            setError('Password must be at least 6 characters.');
            return;
        }

        setCreatingUser(true);
        try {
            const res = await fetch(`${API_URL}/tenants/${tenantId}/users`, {
                method: 'POST',
                headers: authHeaders(true),
                body: JSON.stringify({
                    email,
                    password: caForm.password,
                    phone: normalizePhone(caForm.phone) || undefined,
                    role: 'TENANT_CA',
                    permissions: ['REPORTS', 'GST', 'INVOICES']
                }),
            });

            const payload = await res.json().catch(() => ({}));
            if (!res.ok) {
                const msg = Array.isArray(payload?.message) ? payload.message.join(', ') : payload?.message || 'Failed to add CA account';
                throw new Error(msg);
            }

            setMessage(`Auditor account ${email} created successfully.`);
            setShowCreateCADialog(false);
            setCaForm({ email: '', password: '', phone: '' });
            await loadData();
        } catch (err: any) {
            setError(err?.message || 'Failed to create CA account');
        } finally {
            setCreatingUser(false);
        }
    };

    const handleCreateBranch = async () => {
        clearFlash();
        if (!canManage) {
            setError('Only tenant admin can create branches.');
            return;
        }

        if (!branchForm.name.trim()) {
            setError('Branch name is required.');
            return;
        }

        setCreatingBranch(true);
        try {
            const res = await fetch(`${API_URL}/tenants/${tenantId}/branches`, {
                method: 'POST',
                headers: authHeaders(true),
                body: JSON.stringify({
                    name: branchForm.name.trim(),
                    code: branchForm.code ? sanitizeBranchCode(branchForm.code) : undefined,
                    address: branchForm.address.trim() || undefined,
                    phone: normalizePhone(branchForm.phone) || undefined,
                    email: branchForm.email.trim().toLowerCase() || undefined,
                    gstin: branchForm.gstin.trim().toUpperCase() || undefined,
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
                const msg = Array.isArray(payload?.message) ? payload.message.join(', ') : payload?.message || 'Failed to create branch';
                throw new Error(msg);
            }

            setMessage(`Branch ${branchForm.name} created successfully.`);
            setShowCreateBranchDialog(false);
            setBranchForm({
                name: '',
                code: '',
                address: '',
                phone: '',
                email: '',
                gstin: '',
                upiId: '',
                upiPayeeName: '',
                upiQrPreference: 'INHERIT',
                bankAccountName: '',
                bankAccountNumber: '',
                bankIFSC: '',
                bankName: '',
                bankBranch: '',
            });
            await loadData();
        } catch (err: any) {
            setError(err?.message || 'Failed to create branch');
        } finally {
            setCreatingBranch(false);
        }
    };

    const startEditUser = (user: TenantUser) => {
        setEditingUserId(user.id);
        setUserEditForm({
            email: user.email,
            phone: user.phone || '',
            role: (user.role as any) || 'TENANT_USER',
            branchId: user.branch?.id || '',
            password: '',
            isActive: user.isActive !== false,
            permissions: user.permissions || ['INVOICES', 'INVENTORY', 'REPORTS']
        });
    };

    const handleSaveUserEdit = async (user: TenantUser) => {
        clearFlash();
        const totalAdmins = users.filter(u => u.role === 'TENANT_ADMIN').length;
        if (user.role === 'TENANT_ADMIN' && userEditForm.role !== 'TENANT_ADMIN' && totalAdmins <= 1) {
            setError('Cannot demote the only Admin account for this business. Please promote another team member to Admin first.');
            return;
        }

        setSavingUserActionId(user.id);
        try {
            const body: any = {
                phone: normalizePhone(userEditForm.phone) || null,
                role: userEditForm.role,
                branchId: userEditForm.branchId || null,
                isActive: Boolean(userEditForm.isActive),
                permissions: userEditForm.role === 'TENANT_USER' ? userEditForm.permissions : ['REPORTS', 'INVOICES']
            };
            if (userEditForm.password.trim()) {
                body.password = userEditForm.password.trim();
            }

            const res = await fetch(`${API_URL}/tenants/${tenantId}/users/${user.id}`, {
                method: 'PATCH',
                headers: authHeaders(true),
                body: JSON.stringify(body),
            });
            const payload = await res.json().catch(() => ({}));
            if (!res.ok) {
                const msg = Array.isArray(payload?.message) ? payload.message.join(', ') : payload?.message || 'Failed to update user';
                throw new Error(msg);
            }

            setMessage('User updated successfully.');
            setEditingUserId(null);
            await loadData();
        } catch (err: any) {
            setError(err?.message || 'Failed to update user');
        } finally {
            setSavingUserActionId(null);
        }
    };

    const handleToggleUserStatus = async (user: TenantUser) => {
        clearFlash();
        const nextActive = !(user.isActive !== false);
        setSavingUserActionId(user.id);
        try {
            const res = await fetch(`${API_URL}/tenants/${tenantId}/users/${user.id}`, {
                method: 'PATCH',
                headers: authHeaders(true),
                body: JSON.stringify({ isActive: nextActive }),
            });
            if (!res.ok) throw new Error('Failed to toggle user status');
            setMessage(nextActive ? 'User reactivated' : 'User paused');
            await loadData();
        } catch (err: any) {
            setError(err?.message || 'Failed to toggle status');
        } finally {
            setSavingUserActionId(null);
        }
    };

    const handleDeleteUser = async (user: TenantUser) => {
        clearFlash();
        const totalAdmins = users.filter(u => u.role === 'TENANT_ADMIN').length;
        if (user.role === 'TENANT_ADMIN' && totalAdmins <= 1) {
            setError('Cannot delete the only Admin account for this business. Please promote another team member to Admin before deleting this account.');
            return;
        }

        if (!window.confirm(`Delete user ${user.email}? This cannot be undone.`)) return;

        setSavingUserActionId(user.id);
        try {
            const res = await fetch(`${API_URL}/tenants/${tenantId}/users/${user.id}`, {
                method: 'DELETE',
                headers: authHeaders(),
            });
            const payload = await res.json().catch(() => ({}));
            if (!res.ok) {
                const msg = Array.isArray(payload?.message) ? payload.message.join(', ') : payload?.message || 'Failed to delete user';
                throw new Error(msg);
            }
            setMessage('User removed successfully.');
            if (editingUserId === user.id) setEditingUserId(null);
            await loadData();
        } catch (err: any) {
            setError(err?.message || 'Failed to delete user');
        } finally {
            setSavingUserActionId(null);
        }
    };

    const handleSaveFullBranch = async (branch: Branch) => {
        clearFlash();
        const edits = branchEdits[branch.id];
        if (!edits) return;

        setSavingBranchId(branch.id);
        try {
            const res = await fetch(`${API_URL}/tenants/${tenantId}/branches/${branch.id}`, {
                method: 'PATCH',
                headers: authHeaders(true),
                body: JSON.stringify({
                    name: edits.name.trim() || branch.name,
                    address: edits.address.trim() || null,
                    phone: normalizePhone(edits.phone) || null,
                    email: edits.email.trim().toLowerCase() || null,
                    gstin: edits.gstin.trim().toUpperCase() || null,
                    taxMode: edits.taxMode === 'INHERIT' ? null : edits.taxMode,
                    nonGstBillingMode: edits.nonGstBillingMode || 'CUSTOMER_OPTIONAL',
                    upiId: edits.upiId.trim().toLowerCase() || null,
                    upiPayeeName: edits.upiPayeeName.trim() || null,
                    upiQrEnabled: toNullableQrFlag(edits.upiQrPreference),
                    bankAccountName: edits.bankAccountName.trim() || null,
                    bankAccountNumber: edits.bankAccountNumber.trim() || null,
                    bankIFSC: edits.bankIFSC.trim().toUpperCase() || null,
                    bankName: edits.bankName.trim() || null,
                    bankBranch: edits.bankBranch.trim() || null,
                    jurisdictionCity: edits.jurisdictionCity.trim() || null,
                }),
            });
            const payload = await res.json().catch(() => ({}));
            if (!res.ok) {
                const msg = Array.isArray(payload?.message) ? payload.message.join(', ') : payload?.message || 'Failed to save branch settings';
                throw new Error(msg);
            }
            setMessage(`Branch ${edits.name || branch.name} configured successfully.`);
            setEditingBranchId(null);
            await loadData();
            if (fetchShopDetails) await fetchShopDetails();
        } catch (err: any) {
            setError(err?.message || 'Failed to save branch configuration');
        } finally {
            setSavingBranchId(null);
        }
    };

    const regularUsers = users.filter(u => u.role !== 'TENANT_CA');
    const caUsers = users.filter(u => u.role === 'TENANT_CA');
    const activeBranchToConfigure = branches.find(b => b.id === editingBranchId);

    const formatLimit = (limit: number | undefined) => {
        if (limit === undefined || limit === null) return '-';
        if (limit >= 999999) return 'Unlimited';
        return limit;
    };

    return (
        <div className="space-y-6">
            {/* 1. Top KPI Metrics */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Active Team Members</span>
                    <div className="flex items-baseline gap-1.5">
                        <span className="text-[20px] font-semibold text-gray-900 font-sans tabular-nums">
                            {regularUsers.length}
                        </span>
                        <span className="text-[12px] text-gray-400 font-normal">/ {formatLimit(limits?.userLimit)}</span>
                    </div>
                    <span className="text-[11px] text-gray-400">Seats allocated</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Auditor (CA) Accounts</span>
                    <div className="flex items-baseline gap-1.5">
                        <span className="text-[20px] font-semibold text-violet-700 font-sans tabular-nums">
                            {caUsers.length}
                        </span>
                        <span className="text-[12px] text-gray-400 font-normal">/ {formatLimit(limits?.caLimit)}</span>
                    </div>
                    <span className="text-[11px] text-gray-400">Read-only tax sync</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Branch Locations</span>
                    <div className="flex items-baseline gap-1.5">
                        <span className="text-[20px] font-semibold text-blue-700 font-sans tabular-nums">
                            {branches.length}
                        </span>
                        <span className="text-[12px] text-gray-400 font-normal">/ {formatLimit(limits?.branchLimit)}</span>
                    </div>
                    <span className="text-[11px] text-gray-400">Active operational hubs</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Invoice Capacity</span>
                    <span className="text-[20px] font-semibold text-emerald-600 font-sans tabular-nums">
                        {formatLimit(limits?.invoiceLimit)}
                    </span>
                    <span className="text-[11px] text-gray-400">Monthly quota allocation</span>
                </div>
            </div>

            {/* Flash Messages */}
            {(error || message) && (
                <div className={`rounded-lg border p-3 text-[12px] flex items-center gap-2 ${error ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
                    {error ? <AlertCircle size={14} className="shrink-0" /> : <CheckCircle2 size={14} className="shrink-0" />}
                    <span>{error || message}</span>
                </div>
            )}

            {/* 2. Sub Tabs & Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-200 pb-3">
                <div className="inline-flex rounded-lg bg-gray-100 p-1 border border-gray-200">
                    <button
                        type="button"
                        onClick={() => setActiveSubTab('users')}
                        className={`text-[12px] px-3.5 py-1.5 rounded-md font-medium transition-all ${
                            activeSubTab === 'users'
                                ? 'bg-white text-blue-700 font-semibold shadow-sm border border-gray-200/80'
                                : 'text-gray-600 hover:text-gray-900'
                        }`}
                    >
                        Team Members ({users.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveSubTab('branches')}
                        className={`text-[12px] px-3.5 py-1.5 rounded-md font-medium transition-all ${
                            activeSubTab === 'branches'
                                ? 'bg-white text-blue-700 font-semibold shadow-sm border border-gray-200/80'
                                : 'text-gray-600 hover:text-gray-900'
                        }`}
                    >
                        Branches &amp; Outlets ({branches.length})
                    </button>
                </div>

                {canManage && (
                    <div className="flex items-center gap-2">
                        {activeSubTab === 'users' ? (
                            <>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => { clearFlash(); setShowCreateCADialog(true); }}
                                    className="h-8 text-[12px] border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100 shadow-sm"
                                    leftIcon={<ShieldCheck size={13} />}
                                >
                                    + Add Auditor (CA)
                                </Button>
                                <Button
                                    type="button"
                                    variant="fresh"
                                    size="sm"
                                    onClick={() => { clearFlash(); setShowCreateUserDialog(true); }}
                                    className="h-8 text-[12px] !bg-blue-600 hover:!bg-blue-700 text-white font-medium shadow-sm"
                                    leftIcon={<UserPlus size={13} />}
                                >
                                    + Invite User
                                </Button>
                            </>
                        ) : (
                            <Button
                                type="button"
                                variant="fresh"
                                size="sm"
                                onClick={() => { clearFlash(); setShowCreateBranchDialog(true); }}
                                className="h-8 text-[12px] !bg-blue-600 hover:!bg-blue-700 text-white font-medium shadow-sm"
                                leftIcon={<Plus size={13} />}
                            >
                                + Add Branch
                            </Button>
                        )}
                    </div>
                )}
            </div>

            {/* 3. Table Views */}
            {activeSubTab === 'users' && (
                <div className="rounded-lg border border-gray-200 bg-white overflow-hidden shadow-sm">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-[12px]">
                            <thead className="bg-gray-50/80 uppercase text-[11px] font-semibold text-gray-500 border-b border-gray-200">
                                <tr>
                                    <th className="px-4 py-2.5">User Identity</th>
                                    <th className="px-4 py-2.5">Contact</th>
                                    <th className="px-4 py-2.5">Role</th>
                                    <th className="px-4 py-2.5">Assigned Branch</th>
                                    <th className="px-4 py-2.5">Status</th>
                                    <th className="px-4 py-2.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {users.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-4 py-8 text-center text-gray-400 text-[12px]">
                                            {loading ? 'Loading team accounts...' : 'No users found in this organization.'}
                                        </td>
                                    </tr>
                                ) : (
                                    users.map((user) => {
                                        const isPaused = user.isActive === false;
                                        const isCA = user.role === 'TENANT_CA';
                                        const isAdmin = user.role === 'TENANT_ADMIN';

                                        return (
                                            <tr key={user.id} className="h-11 hover:bg-gray-50/80 transition-colors">
                                                <td className="px-4 py-2 font-medium text-gray-900">
                                                    <div className="flex items-center gap-2.5">
                                                        <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0 ${
                                                            isAdmin ? 'bg-blue-100 text-blue-700' : isCA ? 'bg-violet-100 text-violet-700' : 'bg-gray-100 text-gray-700'
                                                        }`}>
                                                            {user.email.slice(0, 2).toUpperCase()}
                                                        </div>
                                                        <span className="truncate max-w-[200px]">{user.email}</span>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-2 text-gray-600">
                                                    {user.phone ? `+91 ${user.phone}` : <span className="text-gray-400">-</span>}
                                                </td>
                                                <td className="px-4 py-2">
                                                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${
                                                        isAdmin ? 'bg-blue-50 text-blue-700 border-blue-200' : isCA ? 'bg-violet-50 text-violet-700 border-violet-200' : 'bg-gray-50 text-gray-700 border-gray-200'
                                                    }`}>
                                                        {isAdmin ? 'Admin' : isCA ? 'Auditor CA' : 'Standard User'}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-2 text-gray-600">
                                                    {user.branch?.name || <span className="text-gray-500 font-normal">All Outlets (Main)</span>}
                                                </td>
                                                <td className="px-4 py-2">
                                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium ${
                                                        isPaused ? 'bg-amber-50 text-amber-700 border border-amber-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                    }`}>
                                                        <span className={`w-1.5 h-1.5 rounded-full ${isPaused ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                                                        {isPaused ? 'Paused' : 'Active'}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-2 text-right">
                                                    {canManage && (
                                                        <div className="flex items-center justify-end gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => startEditUser(user)}
                                                                className="h-7 px-2 text-[11px] border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 rounded transition-colors"
                                                            >
                                                                Edit
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleToggleUserStatus(user)}
                                                                disabled={savingUserActionId === user.id}
                                                                className={`h-7 px-2 text-[11px] border rounded transition-colors ${
                                                                    isPaused ? 'border-emerald-200 text-emerald-700 hover:bg-emerald-50' : 'border-amber-200 text-amber-700 hover:bg-amber-50'
                                                                }`}
                                                            >
                                                                {isPaused ? 'Resume' : 'Pause'}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDeleteUser(user)}
                                                                disabled={savingUserActionId === user.id}
                                                                title="Delete account"
                                                                className="h-7 px-1.5 text-red-600 hover:bg-red-50 rounded transition-colors"
                                                            >
                                                                <Trash2 size={13} />
                                                            </button>
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {activeSubTab === 'branches' && (
                <div className="rounded-lg border border-gray-200 bg-white overflow-hidden shadow-sm">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-[12px]">
                            <thead className="bg-gray-50/80 uppercase text-[11px] font-semibold text-gray-500 border-b border-gray-200">
                                <tr>
                                    <th className="px-4 py-2.5">Branch Location</th>
                                    <th className="px-4 py-2.5">Code</th>
                                    <th className="px-4 py-2.5">Type</th>
                                    <th className="px-4 py-2.5">GSTIN</th>
                                    <th className="px-4 py-2.5">Phone / Email</th>
                                    <th className="px-4 py-2.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {branches.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-4 py-8 text-center text-gray-400 text-[12px]">
                                            {loading ? 'Loading branch data...' : 'No branch locations configured.'}
                                        </td>
                                    </tr>
                                ) : (
                                    branches.map((branch) => {
                                        return (
                                            <tr key={branch.id} className="h-11 hover:bg-gray-50/80 transition-colors">
                                                <td className="px-4 py-2 font-medium text-gray-900">
                                                    <div className="flex items-center gap-2">
                                                        <MapPin size={13} className="text-gray-400" />
                                                        <span>{branch.name}</span>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-2 font-mono text-[11px] text-gray-600">
                                                    {branch.code || '-'}
                                                </td>
                                                <td className="px-4 py-2">
                                                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${
                                                        branch.isMain ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-gray-50 text-gray-700 border-gray-200'
                                                    }`}>
                                                        {branch.isMain ? 'Main Headquarter' : 'Outlet'}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-2 font-mono text-[11px] text-gray-600">
                                                    {branch.gstin || tenantDetails?.gstin || '-'}
                                                </td>
                                                <td className="px-4 py-2 text-gray-600">
                                                    {branch.phone || branch.email || '-'}
                                                </td>
                                                <td className="px-4 py-2 text-right">
                                                    {canManage && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setEditingBranchId(branch.id)}
                                                            className="h-7 px-2.5 text-[11px] border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 rounded transition-colors font-medium"
                                                        >
                                                            Configure
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Configure Branch Modal */}
            {editingBranchId && activeBranchToConfigure && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-fade-in">
                    <div className="w-full max-w-2xl rounded-lg border border-gray-200 bg-white shadow-xl overflow-hidden animate-scale-in">
                        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-3.5 bg-gray-50/50">
                            <div>
                                <h3 className="text-[14px] font-semibold text-gray-900">
                                    Configure Outlet: {activeBranchToConfigure.name}
                                </h3>
                                <p className="text-[11px] text-gray-500">
                                    Code: {activeBranchToConfigure.code} {activeBranchToConfigure.isMain ? '(Main Headquarter)' : '(Satellite Outlet)'}
                                </p>
                            </div>
                            <button onClick={() => setEditingBranchId(null)} className="text-gray-400 hover:text-gray-700 p-1">
                                <X size={16} />
                            </button>
                        </div>
                        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
                            {/* Section 1: Contact */}
                            <div className="space-y-3">
                                <span className="text-[12px] font-semibold text-gray-900 block border-b border-gray-100 pb-1">
                                    1. Location Contact &amp; Identity
                                </span>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className={LABEL_CLASS}>Branch Display Name</label>
                                        <input
                                            value={branchEdits[activeBranchToConfigure.id]?.name || ''}
                                            onChange={e => setBranchEdits(prev => ({
                                                ...prev,
                                                [activeBranchToConfigure.id]: {
                                                    ...prev[activeBranchToConfigure.id],
                                                    name: e.target.value
                                                }
                                            }))}
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Contact Phone Number</label>
                                        <input
                                            value={branchEdits[activeBranchToConfigure.id]?.phone || ''}
                                            onChange={e => setBranchEdits(prev => ({
                                                ...prev,
                                                [activeBranchToConfigure.id]: {
                                                    ...prev[activeBranchToConfigure.id],
                                                    phone: e.target.value.replace(/\D/g, '').slice(0, 10)
                                                }
                                            }))}
                                            placeholder="10 Digits"
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Contact Email Address</label>
                                        <input
                                            value={branchEdits[activeBranchToConfigure.id]?.email || ''}
                                            onChange={e => setBranchEdits(prev => ({
                                                ...prev,
                                                [activeBranchToConfigure.id]: {
                                                    ...prev[activeBranchToConfigure.id],
                                                    email: e.target.value
                                                }
                                            }))}
                                            placeholder="branch@domain.com"
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Registered GSTIN</label>
                                        <input
                                            value={branchEdits[activeBranchToConfigure.id]?.gstin || ''}
                                            onChange={e => setBranchEdits(prev => ({
                                                ...prev,
                                                [activeBranchToConfigure.id]: {
                                                    ...prev[activeBranchToConfigure.id],
                                                    gstin: e.target.value.toUpperCase()
                                                }
                                            }))}
                                            placeholder="15-character GSTIN"
                                            className={`${INPUT_CLASS} font-mono`}
                                        />
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className={LABEL_CLASS}>Geographical Street Address</label>
                                        <input
                                            value={branchEdits[activeBranchToConfigure.id]?.address || ''}
                                            onChange={e => setBranchEdits(prev => ({
                                                ...prev,
                                                [activeBranchToConfigure.id]: {
                                                    ...prev[activeBranchToConfigure.id],
                                                    address: e.target.value
                                                }
                                            }))}
                                            placeholder="Street, City, State"
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Section 2: Fiscal */}
                            <div className="space-y-3 pt-2">
                                <span className="text-[12px] font-semibold text-gray-900 block border-b border-gray-100 pb-1">
                                    2. Fiscal Strategy &amp; Tax Protocol
                                </span>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className={LABEL_CLASS}>Segment Tax Protocol</label>
                                        <select
                                            value={branchEdits[activeBranchToConfigure.id]?.taxMode || 'INHERIT'}
                                            onChange={e => setBranchEdits(prev => ({
                                                ...prev,
                                                [activeBranchToConfigure.id]: {
                                                    ...prev[activeBranchToConfigure.id],
                                                    taxMode: e.target.value as any
                                                }
                                            }))}
                                            className={SELECT_CLASS}
                                        >
                                            <option value="INHERIT">Inherit Root Policy ({tenantDetails?.defaultTaxMode || 'GST'})</option>
                                            <option value="GST">GST Tax Regime Active</option>
                                            <option value="NON_GST">Non-GST Retail Protocol</option>
                                        </select>
                                    </div>
                                    {branchEdits[activeBranchToConfigure.id]?.taxMode === 'NON_GST' && (
                                        <div>
                                            <label className={LABEL_CLASS}>Non-GST Flow Logic</label>
                                            <select
                                                value={branchEdits[activeBranchToConfigure.id]?.nonGstBillingMode || 'CUSTOMER_OPTIONAL'}
                                                onChange={e => setBranchEdits(prev => ({
                                                    ...prev,
                                                    [activeBranchToConfigure.id]: {
                                                        ...prev[activeBranchToConfigure.id],
                                                        nonGstBillingMode: e.target.value as any
                                                    }
                                                }))}
                                                className={SELECT_CLASS}
                                            >
                                                <option value="CUSTOMER_OPTIONAL">Client Selection Enabled</option>
                                                <option value="CUSTOMER_DISABLED">Anonymized Flow</option>
                                            </select>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Section 3: Settlement */}
                            <div className="space-y-3 pt-2">
                                <span className="text-[12px] font-semibold text-gray-900 block border-b border-gray-100 pb-1">
                                    3. Payment Settlement &amp; Bank Details
                                </span>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className={LABEL_CLASS}>Branch UPI ID (VPA)</label>
                                        <input
                                            value={branchEdits[activeBranchToConfigure.id]?.upiId || ''}
                                            onChange={e => setBranchEdits(prev => ({
                                                ...prev,
                                                [activeBranchToConfigure.id]: {
                                                    ...prev[activeBranchToConfigure.id],
                                                    upiId: e.target.value
                                                }
                                            }))}
                                            placeholder="branch@upi"
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>UPI Payee Name</label>
                                        <input
                                            value={branchEdits[activeBranchToConfigure.id]?.upiPayeeName || ''}
                                            onChange={e => setBranchEdits(prev => ({
                                                ...prev,
                                                [activeBranchToConfigure.id]: {
                                                    ...prev[activeBranchToConfigure.id],
                                                    upiPayeeName: e.target.value
                                                }
                                            }))}
                                            placeholder="Payee Name"
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className={LABEL_CLASS}>Invoice Dynamic QR Code</label>
                                        <select
                                            value={branchEdits[activeBranchToConfigure.id]?.upiQrPreference || 'INHERIT'}
                                            onChange={e => setBranchEdits(prev => ({
                                                ...prev,
                                                [activeBranchToConfigure.id]: {
                                                    ...prev[activeBranchToConfigure.id],
                                                    upiQrPreference: e.target.value as any
                                                }
                                            }))}
                                            className={SELECT_CLASS}
                                        >
                                            <option value="INHERIT">Inherit Root Policy</option>
                                            <option value="ENABLED">Always Display QR on Invoices</option>
                                            <option value="DISABLED">Suppress QR on Invoices</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Account Holder Name</label>
                                        <input
                                            value={branchEdits[activeBranchToConfigure.id]?.bankAccountName || ''}
                                            onChange={e => setBranchEdits(prev => ({
                                                ...prev,
                                                [activeBranchToConfigure.id]: {
                                                    ...prev[activeBranchToConfigure.id],
                                                    bankAccountName: e.target.value
                                                }
                                            }))}
                                            placeholder="Name"
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Bank Name</label>
                                        <input
                                            value={branchEdits[activeBranchToConfigure.id]?.bankName || ''}
                                            onChange={e => setBranchEdits(prev => ({
                                                ...prev,
                                                [activeBranchToConfigure.id]: {
                                                    ...prev[activeBranchToConfigure.id],
                                                    bankName: e.target.value
                                                }
                                            }))}
                                            placeholder="Bank Name"
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Account Number</label>
                                        <input
                                            value={branchEdits[activeBranchToConfigure.id]?.bankAccountNumber || ''}
                                            onChange={e => setBranchEdits(prev => ({
                                                ...prev,
                                                [activeBranchToConfigure.id]: {
                                                    ...prev[activeBranchToConfigure.id],
                                                    bankAccountNumber: e.target.value
                                                }
                                            }))}
                                            placeholder="Account Number"
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>IFSC Code</label>
                                        <input
                                            value={branchEdits[activeBranchToConfigure.id]?.bankIFSC || ''}
                                            onChange={e => setBranchEdits(prev => ({
                                                ...prev,
                                                [activeBranchToConfigure.id]: {
                                                    ...prev[activeBranchToConfigure.id],
                                                    bankIFSC: e.target.value.toUpperCase()
                                                }
                                            }))}
                                            placeholder="IFSC"
                                            className={`${INPUT_CLASS} font-mono`}
                                        />
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className={LABEL_CLASS}>Legal Jurisdiction String</label>
                                        <input
                                            value={branchEdits[activeBranchToConfigure.id]?.jurisdictionCity || ''}
                                            onChange={e => setBranchEdits(prev => ({
                                                ...prev,
                                                [activeBranchToConfigure.id]: {
                                                    ...prev[activeBranchToConfigure.id],
                                                    jurisdictionCity: e.target.value
                                                }
                                            }))}
                                            placeholder="Subject to [City] jurisdiction"
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="flex items-center justify-end gap-2 border-t border-gray-200 px-5 py-3 bg-gray-50/50">
                            <Button variant="outline" size="sm" onClick={() => setEditingBranchId(null)} className="h-8 text-[12px]">
                                Cancel
                            </Button>
                            <Button
                                variant="fresh"
                                size="sm"
                                onClick={() => handleSaveFullBranch(activeBranchToConfigure)}
                                disabled={savingBranchId === activeBranchToConfigure.id}
                                className="h-8 text-[12px] !bg-blue-600 hover:!bg-blue-700 text-white font-medium shadow-sm"
                            >
                                {savingBranchId === activeBranchToConfigure.id ? 'Saving...' : 'Save Configuration'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* Edit User Modal */}
            {editingUserId && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-fade-in">
                    <div className="w-full max-w-lg rounded-lg border border-gray-200 bg-white shadow-xl overflow-hidden animate-scale-in">
                        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-3.5 bg-gray-50/50">
                            <div>
                                <h3 className="text-[14px] font-semibold text-gray-900">Reconfigure User Access</h3>
                                <p className="text-[11px] text-gray-500">Update roles, branch assignments, and module access permissions.</p>
                            </div>
                            <button onClick={() => setEditingUserId(null)} className="text-gray-400 hover:text-gray-700 p-1">
                                <X size={16} />
                            </button>
                        </div>
                        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="sm:col-span-2">
                                    <label className={LABEL_CLASS}>Email Address</label>
                                    <input value={userEditForm.email} disabled className={INPUT_CLASS} />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Phone Number</label>
                                    <input value={userEditForm.phone} onChange={e => setUserEditForm(prev => ({ ...prev, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))} placeholder="10 Digits" className={INPUT_CLASS} />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Role Assignment</label>
                                    <select value={userEditForm.role} onChange={e => setUserEditForm(prev => ({ ...prev, role: e.target.value as any }))} className={SELECT_CLASS}>
                                        <option value="TENANT_ADMIN">Tenant Admin</option>
                                        <option value="TENANT_USER">Standard User</option>
                                        <option value="TENANT_CA">Auditor (CA Read-Only)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Branch Segment</label>
                                    <select value={userEditForm.branchId} onChange={e => setUserEditForm(prev => ({ ...prev, branchId: e.target.value }))} className={SELECT_CLASS}>
                                        <option value="">All Outlets (Main)</option>
                                        {branches.map(b => (
                                            <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Reset Password (Optional)</label>
                                    <input type="password" value={userEditForm.password} onChange={e => setUserEditForm(prev => ({ ...prev, password: e.target.value }))} placeholder="New password" className={INPUT_CLASS} />
                                </div>
                            </div>

                            {userEditForm.role === 'TENANT_USER' && (
                                <div className="rounded-lg border border-gray-200 bg-gray-50/50 p-3 space-y-2">
                                    <label className="text-[11px] font-semibold text-gray-700 block">Modular Feature Permissions</label>
                                    <div className="grid grid-cols-2 gap-2">
                                        {[
                                            { id: 'INVOICES', label: 'Billing & Invoices' },
                                            { id: 'INVENTORY', label: 'Inventory & Stock' },
                                            { id: 'REPORTS', label: 'Financial Reports' },
                                            { id: 'SETTINGS', label: 'Store Settings' }
                                        ].map(perm => (
                                            <label key={perm.id} className="flex items-center gap-2 text-[12px] text-gray-700 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={userEditForm.permissions.includes(perm.id)}
                                                    onChange={e => {
                                                        const checked = e.target.checked;
                                                        setUserEditForm(prev => ({
                                                            ...prev,
                                                            permissions: checked ? [...prev.permissions, perm.id] : prev.permissions.filter(p => p !== perm.id)
                                                        }));
                                                    }}
                                                    className="h-3.5 w-3.5 rounded border-gray-300 text-blue-600 focus:ring-blue-600"
                                                />
                                                <span>{perm.label}</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className="flex items-center justify-end gap-2 border-t border-gray-200 px-5 py-3 bg-gray-50/50">
                            <Button variant="outline" size="sm" onClick={() => setEditingUserId(null)} className="h-8 text-[12px]">
                                Cancel
                            </Button>
                            <Button
                                variant="fresh"
                                size="sm"
                                onClick={() => {
                                    const targetUser = users.find(u => u.id === editingUserId);
                                    if (targetUser) handleSaveUserEdit(targetUser);
                                }}
                                disabled={!!savingUserActionId}
                                className="h-8 text-[12px] !bg-blue-600 hover:!bg-blue-700 text-white font-medium shadow-sm"
                            >
                                {savingUserActionId ? 'Saving...' : 'Save Permissions'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* Invite User Modal */}
            {showCreateUserDialog && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-fade-in">
                    <div className="w-full max-w-lg rounded-lg border border-gray-200 bg-white shadow-xl overflow-hidden animate-scale-in">
                        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-3.5 bg-gray-50/50">
                            <div>
                                <h3 className="text-[14px] font-semibold text-gray-900">Invite Team Member</h3>
                                <p className="text-[11px] text-gray-500">Provision a new account for staff or store operators.</p>
                            </div>
                            <button onClick={() => setShowCreateUserDialog(false)} className="text-gray-400 hover:text-gray-700 p-1">
                                <X size={16} />
                            </button>
                        </div>
                        <div className="p-5 space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="sm:col-span-2">
                                    <label className={LABEL_CLASS}>Email Address *</label>
                                    <input value={userForm.email} onChange={e => setUserForm(prev => ({ ...prev, email: e.target.value }))} placeholder="user@domain.com" className={INPUT_CLASS} />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Initial Password *</label>
                                    <input type="password" value={userForm.password} onChange={e => setUserForm(prev => ({ ...prev, password: e.target.value }))} placeholder="Min 6 characters" className={INPUT_CLASS} />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Phone Number</label>
                                    <input value={userForm.phone} onChange={e => setUserForm(prev => ({ ...prev, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))} placeholder="10 Digits" className={INPUT_CLASS} />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Role Assignment</label>
                                    <select value={userForm.role} onChange={e => setUserForm(prev => ({ ...prev, role: e.target.value as any }))} className={SELECT_CLASS}>
                                        <option value="TENANT_USER">Standard User</option>
                                        <option value="TENANT_ADMIN">Tenant Admin</option>
                                    </select>
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Branch Segment</label>
                                    <select value={userForm.branchId} onChange={e => setUserForm(prev => ({ ...prev, branchId: e.target.value }))} className={SELECT_CLASS}>
                                        <option value="">All Outlets (Main)</option>
                                        {branches.map(b => (
                                            <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {userForm.role === 'TENANT_USER' && (
                                <div className="rounded-lg border border-gray-200 bg-gray-50/50 p-3 space-y-2">
                                    <label className="text-[11px] font-semibold text-gray-700 block">Modular Feature Permissions</label>
                                    <div className="grid grid-cols-2 gap-2">
                                        {[
                                            { id: 'INVOICES', label: 'Billing & Invoices' },
                                            { id: 'INVENTORY', label: 'Inventory & Stock' },
                                            { id: 'REPORTS', label: 'Financial Reports' },
                                            { id: 'SETTINGS', label: 'Store Settings' }
                                        ].map(perm => (
                                            <label key={perm.id} className="flex items-center gap-2 text-[12px] text-gray-700 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={userForm.permissions.includes(perm.id)}
                                                    onChange={e => {
                                                        const checked = e.target.checked;
                                                        setUserForm(prev => ({
                                                            ...prev,
                                                            permissions: checked ? [...prev.permissions, perm.id] : prev.permissions.filter(p => p !== perm.id)
                                                        }));
                                                    }}
                                                    className="h-3.5 w-3.5 rounded border-gray-300 text-blue-600 focus:ring-blue-600"
                                                />
                                                <span>{perm.label}</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className="flex items-center justify-end gap-2 border-t border-gray-200 px-5 py-3 bg-gray-50/50">
                            <Button variant="outline" size="sm" onClick={() => setShowCreateUserDialog(false)} className="h-8 text-[12px]">
                                Cancel
                            </Button>
                            <Button
                                variant="fresh"
                                size="sm"
                                onClick={handleCreateUser}
                                disabled={creatingUser}
                                className="h-8 text-[12px] !bg-blue-600 hover:!bg-blue-700 text-white font-medium shadow-sm"
                            >
                                {creatingUser ? 'Creating...' : 'Invite Member'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* Add CA Modal */}
            {showCreateCADialog && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-fade-in">
                    <div className="w-full max-w-md rounded-lg border border-gray-200 bg-white shadow-xl overflow-hidden animate-scale-in">
                        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-3.5 bg-gray-50/50">
                            <div>
                                <h3 className="text-[14px] font-semibold text-gray-900">Provision Auditor (CA) Access</h3>
                                <p className="text-[11px] text-gray-500">Provide read-only audit &amp; GST compliance reporting access.</p>
                            </div>
                            <button onClick={() => setShowCreateCADialog(false)} className="text-gray-400 hover:text-gray-700 p-1">
                                <X size={16} />
                            </button>
                        </div>
                        <div className="p-5 space-y-3">
                            <div>
                                <label className={LABEL_CLASS}>Auditor Email *</label>
                                <input value={caForm.email} onChange={e => setCaForm(prev => ({ ...prev, email: e.target.value }))} placeholder="ca@firm.com" className={INPUT_CLASS} />
                            </div>
                            <div>
                                <label className={LABEL_CLASS}>Initial Password *</label>
                                <input type="password" value={caForm.password} onChange={e => setCaForm(prev => ({ ...prev, password: e.target.value }))} placeholder="Min 6 characters" className={INPUT_CLASS} />
                            </div>
                            <div>
                                <label className={LABEL_CLASS}>Phone Number</label>
                                <input value={caForm.phone} onChange={e => setCaForm(prev => ({ ...prev, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))} placeholder="10 Digits" className={INPUT_CLASS} />
                            </div>
                        </div>
                        <div className="flex items-center justify-end gap-2 border-t border-gray-200 px-5 py-3 bg-gray-50/50">
                            <Button variant="outline" size="sm" onClick={() => setShowCreateCADialog(false)} className="h-8 text-[12px]">
                                Cancel
                            </Button>
                            <Button
                                variant="fresh"
                                size="sm"
                                onClick={handleCreateCA}
                                disabled={creatingUser}
                                className="h-8 text-[12px] !bg-violet-600 hover:!bg-violet-700 text-white font-medium shadow-sm"
                            >
                                {creatingUser ? 'Creating...' : 'Provision CA Account'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* Add Branch Modal */}
            {showCreateBranchDialog && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-fade-in">
                    <div className="w-full max-w-xl rounded-lg border border-gray-200 bg-white shadow-xl overflow-hidden animate-scale-in">
                        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-3.5 bg-gray-50/50">
                            <div>
                                <h3 className="text-[14px] font-semibold text-gray-900">Add Operational Branch</h3>
                                <p className="text-[11px] text-gray-500">Configure regional store location or satellite counter.</p>
                            </div>
                            <button onClick={() => setShowCreateBranchDialog(false)} className="text-gray-400 hover:text-gray-700 p-1">
                                <X size={16} />
                            </button>
                        </div>
                        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="sm:col-span-2">
                                    <label className={LABEL_CLASS}>Branch Location Name *</label>
                                    <input value={branchForm.name} onChange={e => setBranchForm(prev => ({ ...prev, name: e.target.value }))} placeholder="e.g. South Counter" className={INPUT_CLASS} />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Branch Code</label>
                                    <input value={branchForm.code} onChange={e => setBranchForm(prev => ({ ...prev, code: sanitizeBranchCode(e.target.value) }))} placeholder="e.g. BLR-01" className={INPUT_CLASS} />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Phone Number</label>
                                    <input value={branchForm.phone} onChange={e => setBranchForm(prev => ({ ...prev, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))} placeholder="10 Digits" className={INPUT_CLASS} />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Contact Email</label>
                                    <input value={branchForm.email} onChange={e => setBranchForm(prev => ({ ...prev, email: e.target.value }))} placeholder="branch@corp.com" className={INPUT_CLASS} />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Branch GSTIN</label>
                                    <input value={branchForm.gstin} onChange={e => setBranchForm(prev => ({ ...prev, gstin: e.target.value.toUpperCase() }))} placeholder="15 Digits" className={INPUT_CLASS} />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className={LABEL_CLASS}>Address</label>
                                    <input value={branchForm.address} onChange={e => setBranchForm(prev => ({ ...prev, address: e.target.value }))} placeholder="Street, City, State" className={INPUT_CLASS} />
                                </div>
                            </div>
                        </div>
                        <div className="flex items-center justify-end gap-2 border-t border-gray-200 px-5 py-3 bg-gray-50/50">
                            <Button variant="outline" size="sm" onClick={() => setShowCreateBranchDialog(false)} className="h-8 text-[12px]">
                                Cancel
                            </Button>
                            <Button
                                variant="fresh"
                                size="sm"
                                onClick={handleCreateBranch}
                                disabled={creatingBranch}
                                className="h-8 text-[12px] !bg-blue-600 hover:!bg-blue-700 text-white font-medium shadow-sm"
                            >
                                {creatingBranch ? 'Creating...' : 'Create Branch'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
