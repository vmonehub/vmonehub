'use client';

import { useEffect, useMemo, useState } from 'react';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { useShop } from '@/context/ShopContext';
import { getAuthClaimsFromStorage, getAuthTenantIdFromStorage, getTokenFromStorage } from '@/lib/auth/token';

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
    caLimit: number; // Added CA Limit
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

export function TenantAccountsManager({ tenantBankDetails: tenantDetails }: { tenantBankDetails?: TenantContactDetails }) {
    const { fetchShopDetails } = useShop();
    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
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
    const [showCreateBranchDialog, setShowCreateBranchDialog] = useState(false);
    const [showCreateUserDialog, setShowCreateUserDialog] = useState(false);
    const [showCreateCADialog, setShowCreateCADialog] = useState(false);
    const [savingUserActionId, setSavingUserActionId] = useState<string | null>(null);
    const [editingUserId, setEditingUserId] = useState<string | null>(null);
    const [savingBranchConfigId, setSavingBranchConfigId] = useState<string | null>(null);
    const [savingBranchContactId, setSavingBranchContactId] = useState<string | null>(null);
    // Accordion: which branch is currently expanded (null = all collapsed)
    const [expandedBranchId, setExpandedBranchId] = useState<string | null>(null);
    // Per-branch local configuration edits (tax mode, upi, bank details)
    const [branchConfigEdits, setBranchConfigEdits] = useState<Record<string, Partial<Branch>>>({});
    // Per-branch editable contact fields (name, address, phone, email, gstin)
    const [branchContactEdits, setBranchContactEdits] = useState<Record<string, {
        name: string; address: string; phone: string; email: string; gstin: string;
    }>>({});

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

    const [userForm, setUserForm] = useState({
        email: '',
        password: '',
        phone: '',
        role: 'TENANT_USER' as 'TENANT_USER' | 'TENANT_ADMIN' | 'TENANT_CA',
        branchId: '',
    });
    const [caForm, setCaForm] = useState({
        email: '',
        password: '',
        phone: '',
    });
    const [userEditForm, setUserEditForm] = useState({
        email: '',
        phone: '',
        password: '',
        role: 'TENANT_USER' as 'TENANT_USER' | 'TENANT_ADMIN' | 'TENANT_CA',
        branchId: '',
        isActive: true,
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

    // Initialise per-branch contact edits whenever branches or tenant details load
    useEffect(() => {
        setBranchContactEdits(prev => {
            const next = { ...prev };
            branches.forEach(b => {
                const existing = next[b.id];
                if (!existing) {
                    // First time seeing this branch - seed from branch data + tenant fallbacks for Main
                    next[b.id] = {
                        name: b.name || (b.isMain ? tenantDetails?.name : '') || '',
                        address: b.address || '',
                        phone: b.phone || (b.isMain ? tenantDetails?.phone : '') || '',
                        email: b.email || (b.isMain ? tenantDetails?.email : '') || '',
                        gstin: b.gstin || (b.isMain ? tenantDetails?.gstin : '') || '',
                    };
                } else if (b.isMain) {
                    // For Main Branch: backfill any empty contact fields from tenant details
                    next[b.id] = {
                        ...existing,
                        phone: existing.phone || tenantDetails?.phone || '',
                        email: existing.email || tenantDetails?.email || '',
                        gstin: existing.gstin || tenantDetails?.gstin || '',
                    };
                }
            });
            return next;
        });
        // Also seed per-branch config local state
        setBranchConfigEdits(prev => {
            const next = { ...prev };
            branches.forEach(b => {
                if (!(b.id in next)) {
                    next[b.id] = {
                        taxMode: (b.taxMode as "GST" | "NON_GST" | null) ?? null,
                        nonGstBillingMode: b.nonGstBillingMode || undefined,
                        upiId: b.upiId || undefined,
                        upiPayeeName: b.upiPayeeName || undefined,
                        upiQrEnabled: b.upiQrEnabled ?? undefined,
                        bankAccountName: b.bankAccountName || undefined,
                        bankAccountNumber: b.bankAccountNumber || undefined,
                        bankIFSC: b.bankIFSC || undefined,
                        bankName: b.bankName || undefined,
                        bankBranch: b.bankBranch || undefined,
                        jurisdictionCity: b.jurisdictionCity || undefined,
                    };
                }
            });
            return next;
        });
        // Auto-expand the Main Branch when branches first load
        setExpandedBranchId(prev => {
            if (prev) return prev; // keep user's choice if already set
            const main = branches.find(b => b.isMain);
            return main ? main.id : (branches[0]?.id || null);
        });
    }, [branches, tenantDetails]);


    const handleSaveBranchContact = async (branch: Branch) => {
        clearFlash();
        if (!canManage) { setError('Only tenant admin can update branch settings.'); return; }
        const edits = branchContactEdits[branch.id];
        if (!edits) return;

        const inputGstin = edits.gstin.trim().toUpperCase();
        if (inputGstin && tenantDetails?.gstin) {
            if (inputGstin !== tenantDetails.gstin.toUpperCase()) {
                setError(`Branch GSTIN must match the main business GSTIN (${tenantDetails.gstin}).`);
                return;
            }
        }

        setSavingBranchContactId(branch.id);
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
                }),
            });
            const payload = await res.json().catch(() => ({}));
            if (!res.ok) {
                const msg = Array.isArray(payload?.message) ? payload.message.join(', ') : payload?.message || 'Failed to save';
                throw new Error(msg);
            }
            setMessage(`Saved contact details for ${edits.name || branch.name}`);
            await loadData();
        } catch (err: any) {
            setError(err?.message || 'Failed to save branch contact details');
        } finally {
            setSavingBranchContactId(null);
        }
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
        const storedToken = getTokenFromStorage() || '';
        const claims = getAuthClaimsFromStorage();
        setTenantId(getAuthTenantIdFromStorage() || '');
        setActorRole(String(claims?.role || '').trim());
        setToken(storedToken);
    }, []);

    useEffect(() => {
        loadData();
    }, [tenantId, token, canManage]);

    useEffect(() => {
        if (!showCreateBranchDialog && !showCreateUserDialog && !showCreateCADialog) return;
        const onEsc = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setShowCreateBranchDialog(false);
                setShowCreateUserDialog(false);
                setShowCreateCADialog(false);
            }
        };
        window.addEventListener('keydown', onEsc);
        return () => window.removeEventListener('keydown', onEsc);
    }, [showCreateBranchDialog, showCreateUserDialog, showCreateCADialog]);

    useEffect(() => {
        if (!showCreateBranchDialog && !showCreateUserDialog && !showCreateCADialog) return;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, [showCreateBranchDialog, showCreateUserDialog, showCreateCADialog]);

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

        if (branchForm.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(branchForm.email.trim())) {
            setError('Please enter a valid email address for branch');
            return;
        }

        if (branchForm.phone.trim()) {
            const normalizedPhone = branchForm.phone.replace(/\D/g, '').slice(0, 10);
            if (!/^[6-9]\d{9}$/.test(normalizedPhone)) {
                setError('Please enter a valid 10-digit mobile number for branch');
                return;
            }
        }

        const inputGstin = branchForm.gstin.trim().toUpperCase();
        if (inputGstin && tenantDetails?.gstin) {
            if (inputGstin !== tenantDetails.gstin.toUpperCase()) {
                setError(`Branch GSTIN must match the main business GSTIN (${tenantDetails.gstin}).`);
                return;
            }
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
            setShowCreateBranchDialog(false);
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
            taxMode?: '' | 'GST' | 'NON_GST' | null;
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
                            ? (updates.upiId?.trim().toLowerCase() || null)
                            : branch.upiId || null,
                    upiPayeeName:
                        updates.upiPayeeName !== undefined
                            ? (updates.upiPayeeName?.trim() || null)
                            : branch.upiPayeeName || null,
                    upiQrEnabled:
                        updates.upiQrEnabled !== undefined
                            ? updates.upiQrEnabled
                            : (branch.upiQrEnabled ?? null),
                    bankAccountName:
                        updates.bankAccountName !== undefined
                            ? (updates.bankAccountName?.trim() || null)
                            : branch.bankAccountName || null,
                    bankAccountNumber:
                        updates.bankAccountNumber !== undefined
                            ? (updates.bankAccountNumber?.trim() || null)
                            : branch.bankAccountNumber || null,
                    bankIFSC:
                        updates.bankIFSC !== undefined
                            ? (updates.bankIFSC?.trim().toUpperCase() || null)
                            : branch.bankIFSC || null,
                    bankName:
                        updates.bankName !== undefined
                            ? (updates.bankName?.trim() || null)
                            : branch.bankName || null,
                    bankBranch:
                        updates.bankBranch !== undefined
                            ? (updates.bankBranch?.trim() || null)
                            : branch.bankBranch || null,
                    jurisdictionCity:
                        updates.jurisdictionCity !== undefined
                            ? (updates.jurisdictionCity?.trim() || null)
                            : branch.jurisdictionCity || null,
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

            // Clear local edits for this branch now that it's saved
            setBranchConfigEdits(prev => {
                const next = { ...prev };
                delete next[branch.id];
                return next;
            });

            // Trigger global shop context refresh to update billing mode immediately
            if (fetchShopDetails) {
                await fetchShopDetails();
            }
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
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            setError('Please enter a valid email address');
            return;
        }

        if (userForm.phone.trim()) {
            const normalizedPhone = userForm.phone.replace(/\D/g, '').slice(0, 10);
            if (!/^[6-9]\d{9}$/.test(normalizedPhone)) {
                setError('Please enter a valid 10-digit mobile number for user');
                return;
            }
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
            setShowCreateUserDialog(false);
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
            setError('Only tenant admin can create CA users.');
            return;
        }

        const email = caForm.email.trim().toLowerCase();
        if (!email) {
            setError('CA email is required');
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            setError('Please enter a valid email address');
            return;
        }

        if (caForm.phone.trim()) {
            const normalizedPhone = caForm.phone.replace(/\D/g, '').slice(0, 10);
            if (!/^[6-9]\d{9}$/.test(normalizedPhone)) {
                setError('Please enter a valid 10-digit mobile number for CA user');
                return;
            }
        }
        if (!caForm.password || caForm.password.length < 6) {
            setError('Password must be at least 6 characters');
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
                    branchId: undefined,
                }),
            });

            const payload = await res.json().catch(() => ({}));
            if (!res.ok) {
                const msg = Array.isArray(payload?.message)
                    ? payload.message.join(', ')
                    : payload?.message || 'Failed to add CA account';
                throw new Error(msg);
            }

            setCaForm({
                email: '',
                password: '',
                phone: '',
            });
            setMessage('CA account added successfully');
            setShowCreateCADialog(false);
            await loadData();
        } catch (err: any) {
            setError(err?.message || 'Failed to add CA account');
        } finally {
            setCreatingUser(false);
        }
    };

    const formatLimit = (value: number | undefined) => {
        if (typeof value !== 'number') return '-';
        if (value >= 999999) return 'Unlimited';
        return String(value);
    };

    const canManageTargetUser = (user: TenantUser) => {
        if (!canManage) return false;
        if (actorRole === 'TENANT_ADMIN') return user.role === 'TENANT_USER';
        return true;
    };

    const startEditUser = (user: TenantUser) => {
        setEditingUserId(user.id);
        setUserEditForm({
            email: user.email || '',
            phone: user.phone || '',
            password: '',
            role: user.role === 'TENANT_ADMIN' ? 'TENANT_ADMIN' : user.role === 'TENANT_CA' ? 'TENANT_CA' : 'TENANT_USER',
            branchId: user.branch?.id || '',
            isActive: user.isActive !== false,
        });
        clearFlash();
    };

    const cancelEditUser = () => {
        setEditingUserId(null);
        setUserEditForm({
            email: '',
            phone: '',
            password: '',
            role: 'TENANT_USER',
            branchId: '',
            isActive: true,
        });
    };

    const handleSaveUserEdit = async (user: TenantUser) => {
        clearFlash();
        if (!canManageTargetUser(user)) {
            setError('Only tenant admin can update tenant user accounts.');
            return;
        }
        const email = userEditForm.email.trim().toLowerCase();
        if (!email) {
            setError('User email is required');
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            setError('Please enter a valid email address');
            return;
        }

        setSavingUserActionId(user.id);
        try {
            const body: Record<string, unknown> = {
                email,
                phone: normalizePhone(userEditForm.phone) || null,
                role: userEditForm.role,
                branchId: userEditForm.branchId || null,
                isActive: Boolean(userEditForm.isActive),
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
                const msg = Array.isArray(payload?.message)
                    ? payload.message.join(', ')
                    : payload?.message || 'Failed to update user';
                throw new Error(msg);
            }

            setMessage('User updated successfully');
            cancelEditUser();
            await loadData();
        } catch (err: any) {
            setError(err?.message || 'Failed to update user');
        } finally {
            setSavingUserActionId(null);
        }
    };

    const handleToggleUserStatus = async (user: TenantUser) => {
        clearFlash();
        if (!canManageTargetUser(user)) {
            setError('Only tenant admin can pause or resume tenant users.');
            return;
        }
        const nextActive = !(user.isActive !== false);
        setSavingUserActionId(user.id);
        try {
            const res = await fetch(`${API_URL}/tenants/${tenantId}/users/${user.id}`, {
                method: 'PATCH',
                headers: authHeaders(true),
                body: JSON.stringify({ isActive: nextActive }),
            });
            const payload = await res.json().catch(() => ({}));
            if (!res.ok) {
                const msg = Array.isArray(payload?.message)
                    ? payload.message.join(', ')
                    : payload?.message || 'Failed to update user status';
                throw new Error(msg);
            }
            setMessage(nextActive ? 'User resumed' : 'User paused');
            await loadData();
        } catch (err: any) {
            setError(err?.message || 'Failed to update user status');
        } finally {
            setSavingUserActionId(null);
        }
    };

    const handleDeleteUser = async (user: TenantUser) => {
        clearFlash();
        if (!canManageTargetUser(user)) {
            setError('Only tenant admin can delete tenant users.');
            return;
        }
        const confirmed = window.confirm(`Delete user ${user.email}? This cannot be undone.`);
        if (!confirmed) return;

        setSavingUserActionId(user.id);
        try {
            const res = await fetch(`${API_URL}/tenants/${tenantId}/users/${user.id}`, {
                method: 'DELETE',
                headers: authHeaders(),
            });
            const payload = await res.json().catch(() => ({}));
            if (!res.ok) {
                const msg = Array.isArray(payload?.message)
                    ? payload.message.join(', ')
                    : payload?.message || 'Failed to delete user';
                throw new Error(msg);
            }
            setMessage('User deleted successfully');
            if (editingUserId === user.id) cancelEditUser();
            await loadData();
        } catch (err: any) {
            setError(err?.message || 'Failed to delete user');
        } finally {
            setSavingUserActionId(null);
        }
    };

    const getUsagePercent = (used: number, limit: number | undefined) => {
        if (typeof limit !== 'number' || limit <= 0 || limit >= 999999) return null;
        return Math.max(0, Math.min(100, Math.round((used / limit) * 100)));
    };

    const branchUsagePercent = getUsagePercent(branches.length, limits?.branchLimit);
    
    const regularUsers = users.filter(u => u.role !== 'TENANT_CA');
    const caUsers = users.filter(u => u.role === 'TENANT_CA');
    
    const userUsagePercent = canManage ? getUsagePercent(regularUsers.length, limits?.userLimit) : null;
    const caUsagePercent = canManage ? getUsagePercent(caUsers.length, limits?.caLimit) : null;

    const getUserInitials = (email: string) => {
        const trimmed = String(email || '').trim().toUpperCase();
        if (!trimmed) return 'U';
        return trimmed.slice(0, 2);
    };
    const getBranchInitials = (name: string) => {
        const words = String(name || '').trim().split(/\s+/).filter(Boolean);
        if (!words.length) return 'BR';
        if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
        return `${words[0][0]}${words[1][0]}`.toUpperCase();
    };
    const getRoleLabel = (role: string) => role.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
    const getRoleStyle = (role: string) => {
        if (role === 'TENANT_ADMIN') {
            return {
                borderColor: 'rgba(16,185,129,0.35)',
                color: '#059669',
                backgroundColor: 'rgba(16,185,129,0.12)',
            };
        }
        if (role === 'TENANT_CA') {
            return {
                borderColor: 'rgba(168,85,247,0.35)',
                color: '#9333ea',
                backgroundColor: 'rgba(168,85,247,0.12)',
            };
        }
        return {
            borderColor: 'rgba(59,130,246,0.35)',
            color: '#2563eb',
            backgroundColor: 'rgba(59,130,246,0.12)',
        };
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
        <section className="space-y-4">
            <GlassCard variant="fresh" className="relative overflow-hidden p-0">
                <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                        background: 'linear-gradient(110deg, color-mix(in srgb, var(--primary) 14%, transparent) 0%, transparent 55%), radial-gradient(circle at 85% 12%, color-mix(in srgb, var(--primary) 22%, transparent), transparent 45%)'
                    }}
                />
                <div className="relative space-y-4 p-4 md:p-5">
                    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <div>
                            <p className="text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--text-muted)' }}>
                                Tenant Control Center
                            </p>
                            <h2 className="mt-1 text-xl font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>
                                Team & Branch Management
                            </h2>
                            <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
                                Structured workspace for branch operations, user control, and subscription limit tracking.
                            </p>
                        </div>
                        <div className="flex items-center gap-2">
                            <span
                                className="rounded-full border px-3 py-1 text-[11px] font-semibold"
                                style={{
                                    borderColor: canManage ? 'rgba(16,185,129,0.35)' : 'rgba(245,158,11,0.35)',
                                    color: canManage ? '#059669' : '#d97706',
                                    backgroundColor: canManage ? 'rgba(16,185,129,0.1)' : 'rgba(245,158,11,0.1)',
                                }}
                            >
                                {canManage ? 'Admin Access' : 'Read Only'}
                            </span>
                            <Button type="button" variant="ghost" size="sm" onClick={loadData} disabled={loading}>
                                {loading ? 'Refreshing...' : 'Refresh'}
                            </Button>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                        <div
                            className="rounded-xl border px-4 py-3"
                            style={{
                                borderColor: 'var(--glass-border)',
                                backgroundColor: 'color-mix(in srgb, var(--card-bg) 92%, white 8%)',
                            }}
                        >
                            <p className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: 'var(--text-muted)' }}>Branches</p>
                            <p className="mt-1 text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
                                {branches.length} <span className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>/ {formatLimit(limits?.branchLimit)}</span>
                            </p>
                            {branchUsagePercent !== null && (
                                <div className="mt-3 h-1.5 rounded-full bg-black/5 overflow-hidden">
                                    <div
                                        className="h-full rounded-full transition-all"
                                        style={{ width: `${branchUsagePercent}%`, backgroundColor: 'var(--primary)' }}
                                    />
                                </div>
                            )}
                        </div>
                        <div
                            className="rounded-xl border px-4 py-3"
                            style={{
                                borderColor: 'var(--glass-border)',
                                backgroundColor: 'color-mix(in srgb, var(--card-bg) 92%, white 8%)',
                            }}
                        >
                            <p className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: 'var(--text-muted)' }}>Users</p>
                            <div className="flex justify-between items-end mt-1">
                                <div>
                                    <p className="text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
                                        {canManage ? regularUsers.length : '-'} <span className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>/ {formatLimit(limits?.userLimit)}</span>
                                    </p>
                                    <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-muted)' }}>Regular Team</p>
                                </div>
                                
                                <div className="text-right">
                                    <p className="text-[13px] font-semibold" style={{ color: '#9333ea' }}>
                                        {canManage ? caUsers.length : '-'} <span className="text-[11px] opacity-75">/ {formatLimit(limits?.caLimit)}</span>
                                    </p>
                                    <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>CA Accounts</p>
                                </div>
                            </div>
                            
                            {userUsagePercent !== null && (
                                <div className="mt-3 h-1.5 rounded-full bg-black/5 overflow-hidden">
                                    <div
                                        className="h-full rounded-full transition-all"
                                        style={{ width: `${userUsagePercent}%`, backgroundColor: 'var(--primary)' }}
                                    />
                                </div>
                            )}
                        </div>
                        <div
                            className="rounded-xl border px-4 py-3"
                            style={{
                                borderColor: 'var(--glass-border)',
                                backgroundColor: 'color-mix(in srgb, var(--card-bg) 92%, white 8%)',
                            }}
                        >
                            <p className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: 'var(--text-muted)' }}>Invoice Limit</p>
                            <p className="mt-1 text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
                                {formatLimit(limits?.invoiceLimit)}
                            </p>
                            <p className="mt-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                Plan cap from current subscription snapshot.
                            </p>
                        </div>
                    </div>
                </div>
            </GlassCard>

            {(error || message) && !showCreateBranchDialog && !showCreateUserDialog && !showCreateCADialog && (
                <div className={`rounded-xl border px-4 py-3 text-sm animate-fade-in flex items-center gap-2 ${error ? 'border-red-500/35 bg-red-500/10 text-red-600' : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700'}`}>
                    {!error && <span>✓</span>}
                    <span>{error || message}</span>
                </div>
            )}

            {!canManage && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-700">
                    You can view branch usage. Creating or updating users/branches requires tenant admin access.
                </div>
            )}

            <GlassCard variant="fresh" className="p-4 md:p-5">
                <div className="space-y-5">
                    <div className="rounded-xl border px-3 py-2.5 text-xs" style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg)', color: 'var(--text-muted)' }}>
                        Branch and user changes are applied instantly once you click <span className="font-semibold">Create</span> or <span className="font-semibold">Save</span>.
                    </div>

                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                        <div
                            className="rounded-2xl border p-4 md:p-5 space-y-4"
                            style={{
                                borderColor: 'var(--glass-border)',
                                backgroundColor: 'color-mix(in srgb, var(--card-bg) 95%, white 5%)',
                            }}
                        >
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-semibold tracking-wide" style={{ color: 'var(--text-primary)' }}>
                                    Branches
                                </h3>
                                <div className="flex items-center gap-2">
                                    {canManage && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            onClick={() => {
                                                clearFlash();
                                                setShowCreateBranchDialog(true);
                                            }}
                                        >
                                            Add Branch
                                        </Button>
                                    )}
                                    <span className="text-[11px] px-2.5 py-1 rounded-full border" style={{ borderColor: 'var(--glass-border)', color: 'var(--text-muted)' }}>
                                        Existing
                                    </span>
                                </div>
                            </div>

                            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                                Configure each branch profile, payment override, and tax mode from one expandable list.
                            </p>
                            <div className="space-y-2.5 max-h-[34rem] overflow-auto pr-1.5 scroll-wrapper">
                                {branches.map((branch) => {
                                    // seed contact + UPI fallbacks for Main Branch
                                    const initialPhone = branch.phone || (branch.isMain ? tenantDetails?.phone : '') || '';
                                    const initialEmail = branch.email || (branch.isMain ? tenantDetails?.email : '') || '';
                                    const initialGstin = branch.gstin || (branch.isMain ? tenantDetails?.gstin : '') || '';

                                    const contactEdit = branchContactEdits[branch.id] || {
                                        name: branch.name,
                                        address: branch.address || '',
                                        phone: initialPhone,
                                        email: initialEmail,
                                        gstin: initialGstin,
                                    };
                                    const effectiveBankAccountName = branch.bankAccountName || (branch.isMain ? tenantDetails?.bankAccountName : '') || '';
                                    const effectiveBankAccountNumber = branch.bankAccountNumber || (branch.isMain ? tenantDetails?.bankAccountNumber : '') || '';
                                    const effectiveBankIFSC = branch.bankIFSC || (branch.isMain ? tenantDetails?.bankIFSC : '') || '';
                                    const effectiveBankName = branch.bankName || (branch.isMain ? tenantDetails?.bankName : '') || '';
                                    const effectiveBankBranch = branch.bankBranch || (branch.isMain ? tenantDetails?.bankBranch : '') || '';
                                    const effectiveUpiId = branch.upiId || (branch.isMain ? tenantDetails?.upiId : '') || '';
                                    const effectiveUpiPayeeName = branch.upiPayeeName || (branch.isMain ? tenantDetails?.upiPayeeName : '') || '';

                                    const isSavingContact = savingBranchContactId === branch.id;
                                    const isSavingConfig = savingBranchConfigId === branch.id;
                                    const isExpanded = expandedBranchId === branch.id;
                                    // local config edits
                                    const configEdit = branchConfigEdits[branch.id] || {};
                                    const localTaxMode = configEdit.taxMode ?? (branch.taxMode || '');
                                    const localNonGstBillingMode = configEdit.nonGstBillingMode ?? (branch.nonGstBillingMode || 'CUSTOMER_OPTIONAL');
                                    const tenantDefaultTaxMode = tenantDetails?.defaultTaxMode || 'GST';
                                    const resolvedTaxModeForEdit = (localTaxMode || tenantDefaultTaxMode) as 'GST' | 'NON_GST';
                                    const localUpiId = configEdit.upiId ?? (branch.upiId || (branch.isMain ? tenantDetails?.upiId : '') || '');
                                    const localUpiPayeeName = configEdit.upiPayeeName ?? (branch.upiPayeeName || (branch.isMain ? tenantDetails?.upiPayeeName : '') || '');
                                    const taxModeLabel = localTaxMode || (branch.isMain ? tenantDefaultTaxMode : 'INHERIT');
                                    const taxModeTone = taxModeLabel === 'NON_GST'
                                        ? { borderColor: 'rgba(245,158,11,0.35)', color: '#b45309', backgroundColor: 'rgba(245,158,11,0.12)' }
                                        : taxModeLabel === 'GST'
                                            ? { borderColor: 'rgba(59,130,246,0.35)', color: '#1d4ed8', backgroundColor: 'rgba(59,130,246,0.12)' }
                                            : { borderColor: 'var(--glass-border)', color: 'var(--text-muted)', backgroundColor: 'var(--card-bg)' };

                                    return (
                                        <div
                                            key={branch.id}
                                            className="rounded-2xl border text-xs overflow-hidden shadow-sm transition-all hover:shadow-md"
                                            style={{
                                                borderColor: branch.isMain ? 'var(--primary)' : 'var(--glass-border)',
                                                borderLeftWidth: branch.isMain ? '3px' : '1px',
                                                background: 'linear-gradient(180deg, color-mix(in srgb, var(--glass-bg) 94%, white 6%) 0%, var(--glass-bg) 100%)',
                                            }}
                                        >
                                            {/* ── Accordion header ── */}
                                            <button
                                                type="button"
                                                className="w-full flex items-center justify-between gap-3 px-3.5 py-3.5 text-left transition-colors"
                                                style={{ backgroundColor: isExpanded ? 'var(--glass-bg)' : (branch.isMain ? 'color-mix(in srgb, var(--primary) 6%, transparent)' : 'transparent') }}
                                                onClick={() => setExpandedBranchId(isExpanded ? null : branch.id)}
                                            >
                                                <span className="flex items-center gap-3 min-w-0">
                                                    <span
                                                        className="h-10 w-10 rounded-xl border flex items-center justify-center text-[11px] font-bold shrink-0"
                                                        style={{
                                                            borderColor: 'var(--glass-border)',
                                                            color: 'var(--primary)',
                                                            backgroundColor: 'color-mix(in srgb, var(--primary) 12%, white 88%)',
                                                        }}
                                                    >
                                                        {getBranchInitials(branch.name)}
                                                    </span>
                                                    <span className="min-w-0">
                                                        <span className="flex items-center gap-1.5 flex-wrap">
                                                            <span className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                                                                {branch.name}
                                                            </span>
                                                            {branch.isMain && (
                                                                <span className="text-[10px] px-2 py-0.5 rounded-full border font-semibold" style={{ borderColor: 'rgba(16,185,129,0.35)', color: '#059669', backgroundColor: 'rgba(16,185,129,0.12)' }}>
                                                                    Main
                                                                </span>
                                                            )}
                                                            <span className="text-[10px] px-2 py-0.5 rounded-full border font-semibold" style={taxModeTone}>
                                                                {taxModeLabel}
                                                            </span>
                                                        </span>
                                                        <span className="block text-[11px] truncate mt-0.5" style={{ color: 'var(--text-muted)' }}>
                                                            {branch.code || 'No code'} • {contactEdit.email || 'No email set'}
                                                        </span>
                                                    </span>
                                                </span>
                                                <span className="flex items-center gap-2" style={{ color: 'var(--text-muted)' }}>
                                                    <span className="text-[10px] uppercase tracking-wide">{branch.code || '----'}</span>
                                                    <span className="text-base font-light">{isExpanded ? '-' : '+'}</span>
                                                </span>
                                            </button>

                                            {/* ── Expandable body ── */}
                                            {isExpanded && (
                                                <div className="px-3.5 pb-3.5 space-y-3.5">
                                                    <div className="rounded-xl border p-3" style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg)' }}>
                                                        <div className="text-[10px] font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
                                                            Contact Details
                                                        </div>
                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                                                        <label className="text-[11px] font-medium md:col-span-2" style={{ color: 'var(--text-secondary)' }}>
                                                            Branch Name
                                                            <input
                                                                value={contactEdit.name}
                                                                onChange={e => setBranchContactEdits(prev => ({ ...prev, [branch.id]: { ...contactEdit, name: e.target.value } }))}
                                                                disabled={isSavingContact || !canManage}
                                                                className={`${INPUT_CLASS} mt-1`}
                                                                style={INPUT_STYLE}
                                                            />
                                                        </label>
                                                        <label className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                                                            Phone
                                                            <input
                                                                value={contactEdit.phone}
                                                                onChange={e => setBranchContactEdits(prev => ({ ...prev, [branch.id]: { ...contactEdit, phone: e.target.value.replace(/\D/g, '').slice(0, 10) } }))}
                                                                disabled={isSavingContact || !canManage}
                                                                placeholder="Phone number"
                                                                className={`${INPUT_CLASS} mt-1`}
                                                                style={INPUT_STYLE}
                                                            />
                                                        </label>
                                                        <label className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                                                            Email
                                                            <input
                                                                value={contactEdit.email}
                                                                onChange={e => setBranchContactEdits(prev => ({ ...prev, [branch.id]: { ...contactEdit, email: e.target.value } }))}
                                                                disabled={isSavingContact || !canManage}
                                                                placeholder="branch@company.com"
                                                                className={`${INPUT_CLASS} mt-1`}
                                                                style={INPUT_STYLE}
                                                            />
                                                        </label>
                                                        <label className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                                                            GSTIN
                                                            <input
                                                                value={contactEdit.gstin}
                                                                onChange={e => setBranchContactEdits(prev => ({ ...prev, [branch.id]: { ...contactEdit, gstin: e.target.value.toUpperCase() } }))}
                                                                disabled={isSavingContact || !canManage}
                                                                placeholder="15 character GSTIN"
                                                                className={`${INPUT_CLASS} mt-1`}
                                                                style={INPUT_STYLE}
                                                            />
                                                        </label>
                                                        <label className="text-[11px] font-medium md:col-span-2" style={{ color: 'var(--text-secondary)' }}>
                                                            Address
                                                            <input
                                                                value={contactEdit.address}
                                                                onChange={e => setBranchContactEdits(prev => ({ ...prev, [branch.id]: { ...contactEdit, address: e.target.value } }))}
                                                                disabled={isSavingContact || !canManage}
                                                                placeholder="Street, area, city"
                                                                className={`${INPUT_CLASS} mt-1`}
                                                                style={INPUT_STYLE}
                                                            />
                                                        </label>
                                                        </div>
                                                    </div>
                                                    {canManage && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleSaveBranchContact(branch)}
                                                            disabled={isSavingContact}
                                                            className="text-[11px] font-semibold px-3 py-1.5 rounded-lg border transition-colors"
                                                            style={{
                                                                borderColor: 'var(--primary)',
                                                                color: 'var(--primary)',
                                                                backgroundColor: 'var(--glass-bg)',
                                                                opacity: isSavingContact ? 0.5 : 1,
                                                            }}
                                                        >
                                                            {isSavingContact ? 'Saving…' : 'Save Contact Details'}
                                                        </button>
                                                    )}

                                                    {/* ── Config (With explicit Save button) ── */}
                                                    <div className="rounded-xl border p-3 space-y-2.5" style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg)' }}>
                                                        <div className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                                                            Payment & Tax Overrides
                                                        </div>
                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                                            <label className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                                                                Branch Tax Mode
                                                                <p className="text-[10px] font-normal mb-1" style={{ color: 'var(--text-muted)' }}>
                                                                    Inherit follows tenant mode: {tenantDefaultTaxMode}.
                                                                </p>
                                                                <select
                                                                    value={localTaxMode || 'INHERIT'}
                                                                    onChange={(e) => {
                                                                        const value = e.target.value as 'INHERIT' | 'GST' | 'NON_GST';
                                                                        setBranchConfigEdits(prev => ({
                                                                            ...prev,
                                                                            [branch.id]: {
                                                                                ...configEdit,
                                                                                taxMode: value === 'INHERIT' ? null : value,
                                                                            },
                                                                        }));
                                                                    }}
                                                                    disabled={isSavingConfig || !canManage}
                                                                    className={`${INPUT_CLASS} mt-1`}
                                                                    style={INPUT_STYLE}
                                                                >
                                                                    <option value="INHERIT">Inherit Tenant Setting</option>
                                                                    <option value="GST">GST</option>
                                                                    <option value="NON_GST">Non-GST</option>
                                                                </select>
                                                            </label>
                                                            {resolvedTaxModeForEdit === 'NON_GST' && (
                                                                <label className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                                                                    Non-GST Billing Flow
                                                                    <p className="text-[10px] font-normal mb-1" style={{ color: 'var(--text-muted)' }}>
                                                                        Choose whether customer details are required for non-GST billing.
                                                                    </p>
                                                                    <select
                                                                        value={localNonGstBillingMode}
                                                                        onChange={(e) => {
                                                                            const value = e.target.value as 'CUSTOMER_OPTIONAL' | 'CUSTOMER_DISABLED';
                                                                            setBranchConfigEdits(prev => ({
                                                                                ...prev,
                                                                                [branch.id]: {
                                                                                    ...configEdit,
                                                                                    nonGstBillingMode: value,
                                                                                },
                                                                            }));
                                                                        }}
                                                                        disabled={isSavingConfig || !canManage}
                                                                        className={`${INPUT_CLASS} mt-1`}
                                                                        style={INPUT_STYLE}
                                                                    >
                                                                        <option value="CUSTOMER_OPTIONAL">Allow customer selection</option>
                                                                        <option value="CUSTOMER_DISABLED">No customer selection</option>
                                                                    </select>
                                                                </label>
                                                            )}
                                                        </div>
                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                                        <label className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                                                            UPI ID Override
                                                            <input
                                                                value={localUpiId}
                                                                placeholder="branch@upi"
                                                                onChange={(e) =>
                                                                    setBranchConfigEdits(prev => ({
                                                                        ...prev,
                                                                        [branch.id]: { ...configEdit, upiId: e.target.value }
                                                                    }))
                                                                }
                                                                disabled={isSavingConfig || !canManage}
                                                                className={`${INPUT_CLASS} mt-1`}
                                                                style={INPUT_STYLE}
                                                            />
                                                        </label>
                                                        <label className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                                                            UPI Payee Name
                                                            <input
                                                                value={localUpiPayeeName}
                                                                placeholder="Branch payee name"
                                                                onChange={(e) =>
                                                                    setBranchConfigEdits(prev => ({
                                                                        ...prev,
                                                                        [branch.id]: { ...configEdit, upiPayeeName: e.target.value }
                                                                    }))
                                                                }
                                                                disabled={isSavingConfig || !canManage}
                                                                className={`${INPUT_CLASS} mt-1`}
                                                                style={INPUT_STYLE}
                                                            />
                                                        </label>
                                                        </div>

                                                    <label className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                                                        Invoice QR Preference
                                                        <p className="text-[10px] font-normal mb-1" style={{ color: 'var(--text-muted)' }}>
                                                            Inherit = use tenant-level QR on/off setting.
                                                        </p>
                                                        <select
                                                            defaultValue={resolveQrPreference(branch.upiQrEnabled)}
                                                            onChange={(e) =>
                                                                handleSaveBranchConfig(branch, {
                                                                    upiQrEnabled: toNullableQrFlag(
                                                                        e.target.value as QrPreference,
                                                                    ),
                                                                } as any)
                                                            }
                                                            disabled={isSavingConfig || !canManage}
                                                            className={`${INPUT_CLASS} mt-1`}
                                                            style={INPUT_STYLE}
                                                        >
                                                            <option value="INHERIT">Inherit Tenant Setting</option>
                                                            <option value="ENABLED">Enabled (always show QR)</option>
                                                            <option value="DISABLED">Disabled (never show QR)</option>
                                                        </select>
                                                    </label>
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                                    <label className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                                                        Account Holder Name
                                                        <input
                                                            defaultValue={effectiveBankAccountName}
                                                            key={`${branch.id}-bankAccName`}
                                                            placeholder="Account holder"
                                                            onBlur={(e) =>
                                                                handleSaveBranchConfig(branch, {
                                                                    bankAccountName: e.target.value,
                                                                } as any)
                                                            }
                                                            disabled={isSavingConfig || !canManage}
                                                            className={`${INPUT_CLASS} mt-1`}
                                                            style={INPUT_STYLE}
                                                        />
                                                    </label>
                                                    <label className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                                                        Account Number
                                                        <input
                                                            defaultValue={effectiveBankAccountNumber}
                                                            key={`${branch.id}-bankAccNum`}
                                                            placeholder="Account number"
                                                            onBlur={(e) =>
                                                                handleSaveBranchConfig(branch, {
                                                                    bankAccountNumber: e.target.value,
                                                                } as any)
                                                            }
                                                            disabled={isSavingConfig || !canManage}
                                                            className={`${INPUT_CLASS} mt-1`}
                                                            style={INPUT_STYLE}
                                                        />
                                                    </label>
                                                    <label className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                                                        IFSC
                                                        <input
                                                            defaultValue={effectiveBankIFSC}
                                                            key={`${branch.id}-bankIFSC`}
                                                            placeholder="ABCD0123456"
                                                            onBlur={(e) =>
                                                                handleSaveBranchConfig(branch, {
                                                                    bankIFSC: e.target.value,
                                                                } as any)
                                                            }
                                                            disabled={isSavingConfig || !canManage}
                                                            className={`${INPUT_CLASS} mt-1`}
                                                            style={INPUT_STYLE}
                                                        />
                                                    </label>
                                                    <label className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                                                        Bank Name
                                                        <input
                                                            defaultValue={effectiveBankName}
                                                            key={`${branch.id}-bankName`}
                                                            placeholder="Bank name"
                                                            onBlur={(e) =>
                                                                handleSaveBranchConfig(branch, {
                                                                    bankName: e.target.value,
                                                                } as any)
                                                            }
                                                            disabled={isSavingConfig || !canManage}
                                                            className={`${INPUT_CLASS} mt-1`}
                                                            style={INPUT_STYLE}
                                                        />
                                                    </label>
                                                    <label className="text-[11px] font-medium md:col-span-2" style={{ color: 'var(--text-secondary)' }}>
                                                        Bank Branch
                                                        <input
                                                            defaultValue={effectiveBankBranch}
                                                            key={`${branch.id}-bankBranch`}
                                                            placeholder="Branch name"
                                                            onBlur={(e) =>
                                                                handleSaveBranchConfig(branch, {
                                                                    bankBranch: e.target.value,
                                                                } as any)
                                                            }
                                                            disabled={isSavingConfig || !canManage}
                                                            className={`${INPUT_CLASS} mt-1`}
                                                            style={INPUT_STYLE}
                                                        />
                                                     </label>
                                                     <label className="text-[11px] font-medium md:col-span-2" style={{ color: 'var(--text-secondary)' }}>
                                                         Jurisdiction City
                                                         <p className="text-[10px] font-normal mb-1" style={{ color: 'var(--text-muted)' }}>
                                                             City for invoice dispute clause (e.g. Chennai).
                                                         </p>
                                                         <input
                                                             defaultValue={branch.jurisdictionCity || ''}
                                                             key={`${branch.id}-jurisdictionCity`}
                                                             placeholder="e.g. Chennai"
                                                             onBlur={(e) =>
                                                                 handleSaveBranchConfig(branch, {
                                                                     jurisdictionCity: e.target.value,
                                                                 } as any)
                                                             }
                                                             disabled={isSavingConfig || !canManage}
                                                             className={`${INPUT_CLASS} mt-1`}
                                                             style={INPUT_STYLE}
                                                         />
                                                     </label>
                                                     </div>

                                                    <div className="flex justify-end pt-2">
                                                        <Button
                                                            size="sm"
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleSaveBranchConfig(branch, configEdit);
                                                            }}
                                                            disabled={isSavingConfig || !canManage}
                                                            className="gap-2"
                                                            style={{ backgroundColor: 'var(--primary)', color: '#fff' }}
                                                        >
                                                            {isSavingConfig ? 'Saving...' : 'Save Branch Settings'}
                                                        </Button>
                                                    </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}

                                {!branches.length && (
                                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                        No branches found.
                                    </p>
                                )}
                            </div>

                        </div>

                        <div
                            className="rounded-2xl border p-4 md:p-5 space-y-4"
                            style={{
                                borderColor: 'var(--glass-border)',
                                backgroundColor: 'color-mix(in srgb, var(--card-bg) 95%, white 5%)',
                            }}
                        >
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-semibold tracking-wide" style={{ color: 'var(--text-primary)' }}>
                                    Tenant Users
                                </h3>
                                <div className="flex items-center gap-2">
                                    {canManage && (
                                        <>
                                            {(!limits?.caLimit || limits.caLimit === 0) ? (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="secondary"
                                                    title="Upgrade plan to add CA account"
                                                    disabled
                                                    className="opacity-50"
                                                >
                                                    + Add CA (Upgrade Plan)
                                                </Button>
                                            ) : (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="secondary"
                                                    disabled={caUsers.length >= limits.caLimit}
                                                    title={caUsers.length >= limits.caLimit ? 'CA limit reached' : 'Add CA Account'}
                                                    onClick={() => {
                                                        clearFlash();
                                                        setShowCreateCADialog(true);
                                                    }}
                                                    className="border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                                                >
                                                    + Add CA {caUsers.length >= limits.caLimit ? '(Limit Reached)' : ''}
                                                </Button>
                                            )}
                                            <Button
                                                type="button"
                                                size="sm"
                                                onClick={() => {
                                                    clearFlash();
                                                    setShowCreateUserDialog(true);
                                                }}
                                            >
                                                Add User
                                            </Button>
                                        </>
                                    )}
                                    <span className="text-[11px] px-2.5 py-1 rounded-full border" style={{ borderColor: 'var(--glass-border)', color: 'var(--text-muted)' }}>
                                        Directory
                                    </span>
                                </div>
                            </div>

                            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                                Manage active users, role assignments, and branch access without leaving this page.
                            </p>
                            <div className="space-y-2.5 max-h-[24rem] overflow-auto pr-1.5 scroll-wrapper">
                                {canManage && users.map((user) => {
                                    const roleStyle = getRoleStyle(user.role);
                                    const isPaused = user.isActive === false;
                                    return (
                                        <div
                                            key={user.id}
                                            className="rounded-2xl border p-4 text-xs shadow-sm transition-all hover:shadow-md"
                                            style={{
                                                borderColor: 'var(--glass-border)',
                                                background: 'linear-gradient(180deg, color-mix(in srgb, var(--glass-bg) 94%, white 6%) 0%, var(--glass-bg) 100%)',
                                            }}
                                        >
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <div
                                                        className="h-10 w-10 rounded-xl border flex items-center justify-center text-[11px] font-bold shrink-0"
                                                        style={{
                                                            borderColor: 'var(--glass-border)',
                                                            color: 'var(--primary)',
                                                            backgroundColor: 'color-mix(in srgb, var(--primary) 12%, white 88%)',
                                                        }}
                                                    >
                                                        {getUserInitials(user.email)}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                                                            {user.email}
                                                        </p>
                                                        <p className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                                                            {user.phone ? `+91 ${user.phone}` : 'Phone not set'}
                                                        </p>
                                                    </div>
                                                </div>
                                                <span className="text-[10px] font-semibold px-2.5 py-1 rounded-full border whitespace-nowrap" style={roleStyle}>
                                                    {getRoleLabel(user.role)}
                                                </span>
                                            </div>

                                            <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                                                <div className="rounded-lg border px-2.5 py-2" style={{ borderColor: 'var(--glass-border)' }}>
                                                    <p className="text-[10px] uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>Branch</p>
                                                    <p className="text-[12px] font-semibold mt-0.5 truncate" style={{ color: 'var(--text-primary)' }}>
                                                        {user.branch?.name || 'Main Branch'}
                                                    </p>
                                                </div>
                                                <div className="rounded-lg border px-2.5 py-2" style={{ borderColor: 'var(--glass-border)' }}>
                                                    <p className="text-[10px] uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>Status</p>
                                                    <p
                                                        className="text-[12px] font-semibold mt-0.5"
                                                        style={{ color: isPaused ? '#d97706' : '#059669' }}
                                                    >
                                                        {isPaused ? 'Paused' : 'Active'}
                                                    </p>
                                                </div>
                                                <div className="rounded-lg border px-2.5 py-2" style={{ borderColor: 'var(--glass-border)' }}>
                                                    <p className="text-[10px] uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>Verification</p>
                                                    <p
                                                        className="text-[12px] font-semibold mt-0.5"
                                                        style={{ color: user.isVerified ? '#059669' : '#6b7280' }}
                                                    >
                                                        {user.isVerified ? 'Verified' : 'Not verified'}
                                                    </p>
                                                </div>
                                            </div>

                                            {canManageTargetUser(user) && (
                                                <div className="mt-3 flex flex-wrap gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => startEditUser(user)}
                                                        disabled={savingUserActionId === user.id}
                                                        className="px-2.5 py-1.5 rounded-lg border text-[11px] font-medium"
                                                        style={{ borderColor: 'var(--glass-border)', color: 'var(--text-primary)', backgroundColor: 'var(--card-bg)' }}
                                                    >
                                                        Edit Profile
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleToggleUserStatus(user)}
                                                        disabled={savingUserActionId === user.id}
                                                        className="px-2.5 py-1.5 rounded-lg border text-[11px] font-medium"
                                                        style={{
                                                            borderColor: isPaused ? 'rgba(16,185,129,0.35)' : 'rgba(245,158,11,0.35)',
                                                            color: isPaused ? '#059669' : '#d97706',
                                                            backgroundColor: 'var(--card-bg)',
                                                        }}
                                                    >
                                                        {isPaused ? 'Resume Access' : 'Pause Access'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteUser(user)}
                                                        disabled={savingUserActionId === user.id}
                                                        className="px-2.5 py-1.5 rounded-lg border text-[11px] font-medium"
                                                        style={{ borderColor: 'rgba(239,68,68,0.4)', color: '#dc2626', backgroundColor: 'var(--card-bg)' }}
                                                    >
                                                        Remove User
                                                    </button>
                                                </div>
                                            )}

                                            {editingUserId === user.id && (
                                                <div className="mt-3 rounded-xl border p-3 space-y-2.5" style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--card-bg)' }}>
                                                    <div className="text-[10px] font-semibold uppercase tracking-[0.12em]" style={{ color: 'var(--text-muted)' }}>
                                                        Edit User Profile
                                                    </div>
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                                        <input
                                                            value={userEditForm.email}
                                                            onChange={(e) => setUserEditForm((prev) => ({ ...prev, email: e.target.value }))}
                                                            placeholder="Email"
                                                            className={INPUT_CLASS}
                                                            style={INPUT_STYLE}
                                                        />
                                                        <input
                                                            value={userEditForm.phone}
                                                            onChange={(e) => setUserEditForm((prev) => ({ ...prev, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))}
                                                            placeholder="Phone"
                                                            className={INPUT_CLASS}
                                                            style={INPUT_STYLE}
                                                        />
                                                        <select
                                                            value={userEditForm.role}
                                                            onChange={(e) =>
                                                                setUserEditForm((prev) => ({
                                                                    ...prev,
                                                                    role: e.target.value as 'TENANT_USER' | 'TENANT_ADMIN' | 'TENANT_CA',
                                                                }))
                                                            }
                                                            className={INPUT_CLASS}
                                                            style={INPUT_STYLE}
                                                        >
                                                            <option value="TENANT_USER">Tenant User</option>
                                                            {limits?.caLimit && limits.caLimit > 0 ? (
                                                                <option 
                                                                    value="TENANT_CA" 
                                                                    disabled={user.role !== 'TENANT_CA' && caUsers.length >= limits.caLimit}
                                                                >
                                                                    CA Account (Read Only) {user.role !== 'TENANT_CA' && caUsers.length >= limits.caLimit ? '(Limit Reached)' : ''}
                                                                </option>
                                                            ) : (
                                                                <option value="TENANT_CA" disabled>CA Account (Upgrade Plan)</option>
                                                            )}
                                                            {canCreateTenantAdmin && <option value="TENANT_ADMIN">Tenant Admin</option>}
                                                        </select>
                                                        <select
                                                            value={userEditForm.branchId}
                                                            onChange={(e) => setUserEditForm((prev) => ({ ...prev, branchId: e.target.value }))}
                                                            className={INPUT_CLASS}
                                                            style={INPUT_STYLE}
                                                        >
                                                            <option value="">System Default (Main Branch)</option>
                                                            {branches.map((branch) => (
                                                                <option key={branch.id} value={branch.id}>
                                                                    {branch.name} ({branch.code})
                                                                </option>
                                                            ))}
                                                        </select>
                                                        <input
                                                            type="password"
                                                            value={userEditForm.password}
                                                            onChange={(e) => setUserEditForm((prev) => ({ ...prev, password: e.target.value }))}
                                                            placeholder="New password (optional)"
                                                            className={`${INPUT_CLASS} md:col-span-2`}
                                                            style={INPUT_STYLE}
                                                        />
                                                    </div>
                                                    <div className="flex items-center justify-between">
                                                        <label className="flex items-center gap-2 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                                                            <input
                                                                type="checkbox"
                                                                checked={userEditForm.isActive}
                                                                onChange={(e) => setUserEditForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                                                            />
                                                            Active user
                                                        </label>
                                                        <div className="flex gap-2">
                                                            <button
                                                                type="button"
                                                                onClick={cancelEditUser}
                                                                className="px-2.5 py-1.5 rounded-lg border text-[11px]"
                                                                style={{ borderColor: 'var(--glass-border)', color: 'var(--text-secondary)' }}
                                                            >
                                                                Cancel
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleSaveUserEdit(user)}
                                                                disabled={savingUserActionId === user.id}
                                                                className="px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold"
                                                                style={{ borderColor: 'var(--primary)', color: 'var(--primary)' }}
                                                            >
                                                                {savingUserActionId === user.id ? 'Saving...' : 'Save'}
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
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

                        </div>
                    </div>
                </div>
            </GlassCard>

            {canManage && showCreateBranchDialog && (
                <div
                    className="fixed inset-0 z-[120] flex items-center justify-center bg-black/45 p-4"
                    onClick={() => {
                        setShowCreateBranchDialog(false);
                        clearFlash();
                    }}
                >
                    <div
                        className="w-full max-w-5xl max-h-[90vh] overflow-y-auto rounded-2xl border shadow-2xl"
                        style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="sticky top-0 z-10 flex items-center justify-between border-b px-4 py-3 backdrop-blur" style={{ borderColor: 'var(--glass-border)', backgroundColor: 'color-mix(in srgb, var(--card-bg) 88%, white 12%)' }}>
                            <div>
                                <p className="text-[11px] uppercase tracking-[0.14em] font-semibold" style={{ color: 'var(--text-muted)' }}>
                                    Branch Setup
                                </p>
                                <h4 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>Add New Branch</h4>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setShowCreateBranchDialog(false);
                                    clearFlash();
                                }}
                                className="h-8 w-8 rounded-md border text-sm"
                                style={{ borderColor: 'var(--glass-border)', color: 'var(--text-secondary)' }}
                                aria-label="Close"
                            >
                                x
                            </button>
                        </div>

                        <div className="p-4 md:p-5 space-y-4">
                            {(error || message) && (
                                <div className={`rounded-xl border px-4 py-3 text-sm animate-fade-in flex items-center gap-2 ${error ? 'border-red-500/35 bg-red-500/10 text-red-600' : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700'}`}>
                                    {!error && <span>✓</span>}
                                    <span>{error || message}</span>
                                </div>
                            )}
                            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                Required: Branch name. Everything else is optional and can be updated later.
                            </p>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div className="md:col-span-2">
                                    <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                        Branch Name *
                                    </label>
                                    <input
                                        value={branchForm.name}
                                        onChange={(e) => setBranchForm((prev) => ({ ...prev, name: e.target.value }))}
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
                                        onChange={(e) => setBranchForm((prev) => ({ ...prev, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))}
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
                                        onChange={(e) => setBranchForm((prev) => ({ ...prev, email: e.target.value }))}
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
                                        UPI ID Override
                                    </label>
                                    <input
                                        value={branchForm.upiId}
                                        onChange={(e) => setBranchForm((prev) => ({ ...prev, upiId: e.target.value }))}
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
                                        onChange={(e) => setBranchForm((prev) => ({ ...prev, address: e.target.value }))}
                                        placeholder="Street, area, city"
                                        className={INPUT_CLASS}
                                        style={INPUT_STYLE}
                                    />
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-2">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={() => {
                                        setShowCreateBranchDialog(false);
                                        clearFlash();
                                    }}
                                    className="border border-[var(--glass-border)]"
                                >
                                    Cancel
                                </Button>
                                <Button type="button" variant="fresh" onClick={handleCreateBranch} disabled={creatingBranch}>
                                    {creatingBranch ? 'Creating...' : 'Create Branch'}
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {canManage && showCreateCADialog && (
                <div
                    className="fixed inset-0 z-[120] flex items-center justify-center bg-black/45 p-4"
                    onClick={() => {
                        setShowCreateCADialog(false);
                        clearFlash();
                    }}
                >
                    <div
                        className="w-full max-w-2xl rounded-2xl border shadow-2xl"
                        style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between border-b px-4 py-3" style={{ borderColor: 'var(--glass-border)' }}>
                            <div>
                                <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-amber-600">
                                    CA Access
                                </p>
                                <h4 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>Add CA Account (Read Only)</h4>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setShowCreateCADialog(false);
                                    clearFlash();
                                }}
                                className="h-8 w-8 rounded-md border text-sm"
                                style={{ borderColor: 'var(--glass-border)', color: 'var(--text-secondary)' }}
                                aria-label="Close"
                            >
                                x
                            </button>
                        </div>

                        <div className="p-4 md:p-5 space-y-4">
                            {(error || message) && (
                                <div className={`rounded-xl border px-4 py-3 text-sm animate-fade-in flex items-center gap-2 ${error ? 'border-red-500/35 bg-red-500/10 text-red-600' : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700'}`}>
                                    {!error && <span>✓</span>}
                                    <span>{error || message}</span>
                                </div>
                            )}
                            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                CA accounts have read-only access to billing, purchases, and expenses. They cannot perform write operations.
                            </p>

                            <div className="grid grid-cols-1 gap-3">
                                <div>
                                    <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                        CA Email *
                                    </label>
                                    <input
                                        value={caForm.email}
                                        onChange={(e) => setCaForm((prev) => ({ ...prev, email: e.target.value }))}
                                        placeholder="ca@firm.com"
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
                                        value={caForm.password}
                                        onChange={(e) => setCaForm((prev) => ({ ...prev, password: e.target.value }))}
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
                                        value={caForm.phone}
                                        onChange={(e) => setCaForm((prev) => ({ ...prev, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))}
                                        placeholder="Phone number"
                                        className={INPUT_CLASS}
                                        style={INPUT_STYLE}
                                    />
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-2 mt-4">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={() => {
                                        setShowCreateCADialog(false);
                                        clearFlash();
                                    }}
                                    className="border border-[var(--glass-border)]"
                                >
                                    Cancel
                                </Button>
                                <Button type="button" variant="fresh" onClick={handleCreateCA} disabled={creatingUser}>
                                    {creatingUser ? 'Creating...' : 'Create CA Account'}
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {canManage && showCreateUserDialog && (
                <div
                    className="fixed inset-0 z-[120] flex items-center justify-center bg-black/45 p-4"
                    onClick={() => {
                        setShowCreateUserDialog(false);
                        clearFlash();
                    }}
                >
                    <div
                        className="w-full max-w-2xl rounded-2xl border shadow-2xl"
                        style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between border-b px-4 py-3" style={{ borderColor: 'var(--glass-border)' }}>
                            <div>
                                <p className="text-[11px] uppercase tracking-[0.14em] font-semibold" style={{ color: 'var(--text-muted)' }}>
                                    Team Access
                                </p>
                                <h4 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>Add New User</h4>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setShowCreateUserDialog(false);
                                    clearFlash();
                                }}
                                className="h-8 w-8 rounded-md border text-sm"
                                style={{ borderColor: 'var(--glass-border)', color: 'var(--text-secondary)' }}
                                aria-label="Close"
                            >
                                x
                            </button>
                        </div>

                        <div className="p-4 md:p-5 space-y-4">
                            {(error || message) && (
                                <div className={`rounded-xl border px-4 py-3 text-sm animate-fade-in flex items-center gap-2 ${error ? 'border-red-500/35 bg-red-500/10 text-red-600' : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700'}`}>
                                    {!error && <span>✓</span>}
                                    <span>{error || message}</span>
                                </div>
                            )}
                            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                Required: user email and password (minimum 6 characters).
                            </p>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div className="md:col-span-2">
                                    <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                        User Email *
                                    </label>
                                    <input
                                        value={userForm.email}
                                        onChange={(e) => setUserForm((prev) => ({ ...prev, email: e.target.value }))}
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
                                        onChange={(e) => setUserForm((prev) => ({ ...prev, password: e.target.value }))}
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
                                        onChange={(e) => setUserForm((prev) => ({ ...prev, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))}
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
                                                role: e.target.value as 'TENANT_USER' | 'TENANT_ADMIN' | 'TENANT_CA',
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
                                        onChange={(e) => setUserForm((prev) => ({ ...prev, branchId: e.target.value }))}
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

                            <div className="flex items-center justify-end gap-2">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={() => {
                                        setShowCreateUserDialog(false);
                                        clearFlash();
                                    }}
                                    className="border border-[var(--glass-border)]"
                                >
                                    Cancel
                                </Button>
                                <Button type="button" variant="fresh" onClick={handleCreateUser} disabled={creatingUser}>
                                    {creatingUser ? 'Creating...' : 'Create User'}
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </section >
    );
}
