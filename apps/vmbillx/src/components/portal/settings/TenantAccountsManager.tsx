'use client';

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { useShop } from '@/context/ShopContext';
import { getAuthClaimsFromStorage, getAuthTenantIdFromStorage, getTokenFromStorage } from '@/lib/auth/token';
import { 
    Users, 
    ShieldCheck, 
    MapPin, 
    Plus, 
    UserCog, 
    ChevronDown, 
    ChevronUp, 
    Save, 
    Mail, 
    Phone, 
    CreditCard, 
    Building2, 
    X,
    UserPlus,
    Lock,
    Globe,
    RefreshCw,
    Settings2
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

const PREMIUM_INPUT_CLASS = 'w-full h-9 rounded-md border border-gray-300 bg-white px-3 text-[13px] text-gray-900 placeholder-gray-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/12 disabled:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed transition-all';
const LABEL_CLASS = 'block mb-1.5 text-[12px] font-medium text-gray-700';
const SECTION_HEADER_ICON_CLASS = 'w-8 h-8 rounded shrink-0 flex items-center justify-center border border-gray-200 bg-gray-50';
const INPUT_CLASS = PREMIUM_INPUT_CLASS;
const INPUT_STYLE = {};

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
        role: 'TENANT_USER' as 'TENANT_ADMIN' | 'TENANT_USER' | 'TENANT_CA',
        branchId: '',
        permissions: [] as string[]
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
        role: 'TENANT_USER' as 'TENANT_ADMIN' | 'TENANT_USER' | 'TENANT_CA',
        branchId: '',
        isActive: true,
        permissions: [] as string[]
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
                    permissions: userForm.role === 'TENANT_USER' ? userForm.permissions : []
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
                role: "TENANT_USER",
                permissions: [],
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
            permissions: user.permissions || [],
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
            permissions: []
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
                permissions: userEditForm.role === 'TENANT_USER' ? userEditForm.permissions : []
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
                <p className="text-sm text-muted">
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
                            <p className="text-[12px] font-medium text-gray-500" style={{ color: 'var(--text-muted)' }}>
                                
                            </p>
                            <h2 className="mt-1 text-[15px] font-semibold text-gray-900" style={{ color: 'var(--text-primary)' }}>
                                Users & Permissions
                            </h2>
                            <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
                                Manage your branches and user access roles across your organization.
                            </p>
                        </div>
                        <div className="flex items-center gap-2">
                            <span
                                className="rounded-full border px-3 py-1 text-[12px] font-semibold"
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
                            className="rounded-md border px-4 py-3"
                            style={{
                                borderColor: 'var(--glass-border)',
                                
                            }}
                        >
                            <p className="text-[12px] font-medium text-gray-500" style={{ color: 'var(--text-muted)' }}>Branches</p>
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
                        <div className="p-4 rounded-lg border border-gray-200 bg-white flex-1">
                            <div className="flex items-center justify-between mb-4">
                                <div>
                                    <h4 className="text-[12px] font-semibold text-gray-900 text-muted mb-1">Scale Thresholds</h4>
                                    <p className="text-[13px] font-semibold text-gray-900">Active Personnel Allocation</p>
                                </div>
                                <ShieldCheck className="text-slate-300" size={20} />
                            </div>
                            
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <p className="text-2xl font-semibold text-gray-900">
                                        {canManage ? (users.length - caUsers.length) : '-'} <span className="text-xs text-muted">/ {formatLimit(limits?.userLimit)}</span>
                                    </p>
                                    <p className="text-[12px] font-medium text-gray-500">Global Users</p>
                                </div>
                                <div className="space-y-1 border-l border-gray-200 pl-4">
                                    <p className="text-2xl font-semibold text-gray-900">
                                        {canManage ? caUsers.length : '-'} <span className="text-xs text-muted">/ {formatLimit(limits?.caLimit)}</span>
                                    </p>
                                    <p className="text-[12px] font-medium text-gray-500">Auditor Access</p>
                                </div>
                            </div>
                            
                            {userUsagePercent !== null && (
                                <div className="mt-4 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                    <div
                                        className="h-full rounded-full bg-slate-900 transition-all"
                                        style={{ width: `${userUsagePercent}%` }}
                                    />
                                </div>
                            )}
                        </div>
                        <div className="p-4 rounded-lg border border-gray-200 bg-white flex-1">
                             <div className="flex items-center justify-between mb-4">
                                <div>
                                    <h4 className="text-[12px] font-semibold text-gray-900 text-muted mb-1">Operational Cap</h4>
                                    <p className="text-[13px] font-semibold text-gray-900">Transaction Persistence</p>
                                </div>
                                <Settings2 className="text-slate-300" size={20} />
                            </div>
                            <p className="text-2xl font-semibold text-gray-900">
                                {formatLimit(limits?.invoiceLimit)}
                            </p>
                            <p className="mt-2 text-[12px] font-medium text-gray-500">
                                Plan snapshot inheritance active
                            </p>
                        </div>
                    </div>
                </div>
            </GlassCard>

            {(error || message) && !showCreateBranchDialog && !showCreateUserDialog && !showCreateCADialog && (
                <div className={`rounded-md border px-4 py-3 text-sm animate-fade-in flex items-center gap-2 ${error ? 'border-red-500/35 bg-red-500/10 text-danger' : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700'}`}>
                    {!error && <span>✓</span>}
                    <span>{error || message}</span>
                </div>
            )}

            {!canManage && (
                <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-700">
                    You can view branch usage. Creating or updating users/branches requires tenant admin access.
                </div>
            )}

            <GlassCard variant="fresh" className="p-4 md:p-5">
                <div className="space-y-5">
                    <div className="rounded-md border px-3 py-2.5 text-xs" style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg)', color: 'var(--text-muted)' }}>
                        Branch and user changes are applied instantly once you click <span className="font-semibold">Create</span> or <span className="font-semibold">Save</span>.
                    </div>

                    <div className="flex flex-col gap-6">
                        <div className="p-4 rounded-lg border border-border-hover/40 bg-slate-100/40 space-y-6 shadow-inner">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className={`${SECTION_HEADER_ICON_CLASS} bg-indigo-50 text-indigo-600 border-indigo-100`}>
                                        <MapPin size={18} />
                                    </div>
                                    <div>
                                        <h3 className="text-[15px] font-semibold text-gray-900">Branch Matrix</h3>
                                        <p className="text-[13px] text-gray-500 mt-1">Configure operational geo-segments</p>
                                    </div>
                                </div>
                                {canManage && (
                                    <Button
                                        variant="fresh"
                                        onClick={() => {
                                            clearFlash();
                                            setShowCreateBranchDialog(true);
                                        }}
                                        className="bg-slate-900 text-white rounded-md text-[12px] font-semibold text-gray-900 px-6"
                                    >
                                        + Add Branch
                                    </Button>
                                )}
                            </div>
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
                                            className="rounded-lg border border-border text-xs overflow-hidden shadow-md hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300"
                                            style={{
                                                borderLeft: branch.isMain ? '4px solid #1e293b' : '1px solid #e2e8f0',
                                                background: 'white',
                                            }}
                                        >
                                            <button
                                                type="button"
                                                className="w-full flex items-center justify-between gap-4 px-6 py-5 text-left transition-colors"
                                                onClick={() => setExpandedBranchId(isExpanded ? null : branch.id)}
                                            >
                                                <div className="flex items-center gap-4 min-w-0">
                                                    <div className="h-10 w-10 rounded-md bg-blue-50 text-blue-700 flex items-center justify-center font-medium shrink-0">
                                                        {getBranchInitials(branch.name)}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-2 flex-wrap mb-1">
                                                            <h4 className="text-[15px] font-semibold text-gray-900 truncate">
                                                                {branch.name}
                                                            </h4>
                                                            {branch.isMain && (
                                                                <span className="text-[11px] px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-medium">
                                                                    Main
                                                                </span>
                                                            )}
                                                            <span className={`text-[11px] px-2 py-0.5 rounded font-medium border ${taxModeLabel === 'NON_GST' ? 'bg-amber-50 text-amber-600 border-amber-100' : 'bg-indigo-50 text-indigo-600 border-indigo-100'}`}>
                                                                {taxModeLabel}
                                                            </span>
                                                        </div>
                                                        <p className="text-[12px] font-bold text-muted   flex items-center gap-2">
                                                            ID: {branch.code || 'NULL_PTR'} <span className="w-1 h-1 rounded-full bg-slate-200" /> {contactEdit.email || 'NO_MAIL_SYNC'}
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className={`w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-slate-300 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`}>
                                                    <RefreshCw size={14} className={isSavingConfig || isSavingContact ? 'animate-spin' : ''} />
                                                </div>
                                            </button>

                                            {/* ── Expandable body ── */}
                                            {isExpanded && (
                                                <div className="px-6 pb-6 space-y-6">
                                                    <div className="p-4 rounded-[20px] bg-white border border-gray-200 space-y-4">
                                                        <h5 className="text-[12px] font-semibold text-gray-900 text-foreground border-b border-gray-200 pb-2 flex items-center gap-2">
                                                            <Globe size={12} /> Contact Intelligence
                                                        </h5>
                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                            <div className="md:col-span-2">
                                                                <label className={LABEL_CLASS}>Branch Identity</label>
                                                                <input value={contactEdit.name} onChange={e => setBranchContactEdits(prev => ({ ...prev, [branch.id]: { ...contactEdit, name: e.target.value } }))} disabled={isSavingContact || !canManage} className={PREMIUM_INPUT_CLASS} />
                                                            </div>
                                                            <div>
                                                                <label className={LABEL_CLASS}>Phone Number</label>
                                                                <input value={contactEdit.phone} onChange={e => setBranchContactEdits(prev => ({ ...prev, [branch.id]: { ...contactEdit, phone: e.target.value.replace(/\D/g, '').slice(0, 10) } }))} disabled={isSavingContact || !canManage} placeholder="Phone" className={PREMIUM_INPUT_CLASS} />
                                                            </div>
                                                            <div>
                                                                <label className={LABEL_CLASS}>Email Address</label>
                                                                <input value={contactEdit.email} onChange={e => setBranchContactEdits(prev => ({ ...prev, [branch.id]: { ...contactEdit, email: e.target.value } }))} disabled={isSavingContact || !canManage} placeholder="Email" className={PREMIUM_INPUT_CLASS} />
                                                            </div>
                                                            <div>
                                                                <label className={LABEL_CLASS}>Fiscal Identifier (GSTIN)</label>
                                                                <input value={contactEdit.gstin} onChange={e => setBranchContactEdits(prev => ({ ...prev, [branch.id]: { ...contactEdit, gstin: e.target.value.toUpperCase() } }))} disabled={isSavingContact || !canManage} placeholder="GSTIN" className={PREMIUM_INPUT_CLASS} />
                                                            </div>
                                                            <div className="md:col-span-2">
                                                                <label className={LABEL_CLASS}>Geospatial Address</label>
                                                                <input value={contactEdit.address} onChange={e => setBranchContactEdits(prev => ({ ...prev, [branch.id]: { ...contactEdit, address: e.target.value } }))} disabled={isSavingContact || !canManage} placeholder="Street, City" className={PREMIUM_INPUT_CLASS} />
                                                            </div>
                                                        </div>
                                                        {canManage && (
                                                            <div className="pt-2">
                                                                <Button onClick={() => handleSaveBranchContact(branch)} disabled={isSavingContact} className="w-full h-10 bg-slate-900 text-white rounded-md text-[12px] font-semibold text-gray-900 shadow-lg shadow-black/5 hover:scale-[1.02] active:scale-[0.98] transition-all">
                                                                    {isSavingContact ? 'SYNCING...' : 'COMMIT CONTACT'}
                                                                </Button>
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* ── Fiscal Overrides ── */}


                                                        <div className="p-4 rounded-[20px] bg-white border border-gray-200 space-y-6">
                                                        <h5 className="text-[12px] font-semibold text-gray-900 text-foreground border-b border-gray-200 pb-2 flex items-center gap-2">
                                                            <CreditCard size={12} /> Fiscal Matrix Overrides
                                                        </h5>
                                                        
                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                            <div>
                                                                <label className={LABEL_CLASS}>Segment Tax Protocol</label>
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
                                                                    className={PREMIUM_INPUT_CLASS}
                                                                >
                                                                    <option value="INHERIT">Inherit Strategy ({tenantDefaultTaxMode})</option>
                                                                    <option value="GST">GST Protocol</option>
                                                                    <option value="NON_GST">Non-GST Registry</option>
                                                                </select>
                                                            </div>

                                                            {resolvedTaxModeForEdit === 'NON_GST' && (
                                                                <div>
                                                                    <label className={LABEL_CLASS}>Non-GST Flow Logic</label>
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
                                                                        className={PREMIUM_INPUT_CLASS}
                                                                    >
                                                                        <option value="CUSTOMER_OPTIONAL">Client Selection Enabled</option>
                                                                        <option value="CUSTOMER_DISABLED">Anonymized Flow</option>
                                                                    </select>
                                                                </div>
                                                            )}
                                                        </div>

                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                            <div>
                                                                <label className={LABEL_CLASS}>UPI Signature (ID)</label>
                                                                <input value={localUpiId} placeholder="branch@upi" onChange={(e) => setBranchConfigEdits(prev => ({ ...prev, [branch.id]: { ...configEdit, upiId: e.target.value } }))} disabled={isSavingConfig || !canManage} className={PREMIUM_INPUT_CLASS} />
                                                            </div>
                                                            <div>
                                                                <label className={LABEL_CLASS}>Payee Identity</label>
                                                                <input value={localUpiPayeeName} placeholder="Payee name" onChange={(e) => setBranchConfigEdits(prev => ({ ...prev, [branch.id]: { ...configEdit, upiPayeeName: e.target.value } }))} disabled={isSavingConfig || !canManage} className={PREMIUM_INPUT_CLASS} />
                                                            </div>
                                                        </div>

                                                        <div className="p-4 rounded-md bg-background border border-gray-200 grid grid-cols-1 md:grid-cols-2 gap-4">
                                                            <div className="md:col-span-2">
                                                                <label className={LABEL_CLASS}>UPI QR Code on Invoices</label>
                                                                <select defaultValue={resolveQrPreference(branch.upiQrEnabled)} onChange={(e) => handleSaveBranchConfig(branch, { upiQrEnabled: toNullableQrFlag(e.target.value as QrPreference) } as any)} disabled={isSavingConfig || !canManage} className={PREMIUM_INPUT_CLASS}>
                                                                    <option value="INHERIT">Inherit Root Policy</option>
                                                                    <option value="ENABLED">Force Persistent QR</option>
                                                                    <option value="DISABLED">Suppress Interface QR</option>
                                                                </select>
                                                            </div>
                                                            <div>
                                                                <label className={LABEL_CLASS}>Account Holder Name</label>
                                                                <input defaultValue={effectiveBankAccountName} placeholder="Name" onBlur={(e) => handleSaveBranchConfig(branch, { bankAccountName: e.target.value } as any)} disabled={isSavingConfig || !canManage} className={PREMIUM_INPUT_CLASS} />
                                                            </div>
                                                            <div>
                                                                <label className={LABEL_CLASS}>Account Number</label>
                                                                <input defaultValue={effectiveBankAccountNumber} placeholder="Number" onBlur={(e) => handleSaveBranchConfig(branch, { bankAccountNumber: e.target.value } as any)} disabled={isSavingConfig || !canManage} className={PREMIUM_INPUT_CLASS} />
                                                            </div>
                                                            <div>
                                                                <label className={LABEL_CLASS}>IFSC Code</label>
                                                                <input defaultValue={effectiveBankIFSC} placeholder="IFSC" onBlur={(e) => handleSaveBranchConfig(branch, { bankIFSC: e.target.value } as any)} disabled={isSavingConfig || !canManage} className={PREMIUM_INPUT_CLASS} />
                                                            </div>
                                                            <div>
                                                                <label className={LABEL_CLASS}>Bank Name</label>
                                                                <input defaultValue={effectiveBankName} placeholder="Bank" onBlur={(e) => handleSaveBranchConfig(branch, { bankName: e.target.value } as any)} disabled={isSavingConfig || !canManage} className={PREMIUM_INPUT_CLASS} />
                                                            </div>
                                                            <div className="md:col-span-2">
                                                                <label className={LABEL_CLASS}>Legal Jurisdiction (City)</label>
                                                                <input defaultValue={branch.jurisdictionCity || ''} placeholder="City" onBlur={(e) => handleSaveBranchConfig(branch, { jurisdictionCity: e.target.value } as any)} disabled={isSavingConfig || !canManage} className={PREMIUM_INPUT_CLASS} />
                                                            </div>
                                                        </div>

                                                        {canManage && (
                                                            <div className="pt-2">
                                                                <Button onClick={() => handleSaveBranchConfig(branch, configEdit)} disabled={isSavingConfig} className="w-full h-10 bg-slate-900 text-white rounded-md text-[12px] font-semibold text-gray-900 shadow-lg shadow-black/5">
                                                                    {isSavingConfig ? 'Saving...' : 'Save Settings'}
                                                                </Button>
                                                            </div>
                                                        )}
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

                        <div className="p-4 rounded-lg border border-border-hover/40 bg-slate-100/40 space-y-6 shadow-inner">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className={`${SECTION_HEADER_ICON_CLASS} bg-violet-50 text-violet-600 border-violet-100`}>
                                        <Users size={18} />
                                    </div>
                                    <div>
                                        <h3 className="text-[15px] font-semibold text-gray-900">Users & Permissions</h3>
                                        <p className="text-[13px] text-gray-500 mt-1">Manage user access and roles</p>
                                    </div>
                                </div>
                                {canManage && (
                                    <div className="flex gap-2">
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            disabled={!limits?.caLimit || limits.caLimit === 0 || caUsers.length >= limits.caLimit}
                                            onClick={() => {
                                                clearFlash();
                                                setShowCreateCADialog(true);
                                            }}
                                            className="rounded-md text-[12px] font-semibold text-gray-900 px-4 border border-gray-200"
                                        >
                                            + CA
                                        </Button>
                                        <Button
                                            variant="fresh"
                                            size="sm"
                                            onClick={() => {
                                                clearFlash();
                                                setShowCreateUserDialog(true);
                                            }}
                                            className="bg-slate-900 text-white rounded-md text-[12px] font-semibold text-gray-900 px-6 shadow-lg shadow-black/5"
                                        >
                                            + Invite User
                                        </Button>
                                    </div>
                                )}
                            </div>
                            <div className="space-y-2.5 max-h-[24rem] overflow-auto pr-1.5 scroll-wrapper">
                                {canManage && users.map((user) => {
                                    const roleStyle = getRoleStyle(user.role);
                                    const isPaused = user.isActive === false;
                                    return (
                                        <div
                                            key={user.id}
                                            className="rounded-lg border border-border p-4 bg-background shadow-sm hover:shadow-md transition-all duration-300"
                                        >
                                            <div className="flex items-start justify-between gap-4">
                                                <div className="flex items-center gap-4 min-w-0">
                                                    <div className="h-10 w-10 rounded-md bg-indigo-50 text-indigo-700 flex items-center justify-center font-medium shrink-0">
                                                        {getUserInitials(user.email)}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <h4 className="text-[15px] font-semibold text-gray-900 truncate mb-1">
                                                            {user.email}
                                                        </h4>
                                                        <p className="text-[12px] font-bold text-muted   flex items-center gap-2">
                                                            {user.phone ? `+91 ${user.phone}` : 'NO_VOICE_LINK'} <span className="w-1 h-1 rounded-full bg-slate-200" /> {user.branch?.name || 'ROOT_SEGMENT'}
                                                        </p>
                                                    </div>
                                                </div>
                                                <span className={`text-[11px] px-2 py-0.5 rounded font-medium border ${user.role === 'TENANT_ADMIN' ? 'bg-blue-50 text-blue-700 border-blue-200' : user.role === 'TENANT_CA' ? 'bg-violet-50 text-violet-600 border-violet-100' : 'bg-surface text-slate-600 border-gray-200'}`}>
                                                    {getRoleLabel(user.role)}
                                                </span>
                                            </div>

                                            <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-50 pt-4">
                                                <div className="p-3 rounded-lg bg-white border border-gray-200">
                                                    <p className="text-[12px] font-semibold text-gray-900 text-muted mb-1">Segment</p>
                                                    <p className="text-[12px] font-medium text-foreground   truncate">
                                                        {user.branch?.name || 'Main Branch'}
                                                    </p>
                                                </div>
                                                <div className="p-3 rounded-lg bg-white border border-gray-200">
                                                    <p className="text-[12px] font-semibold text-gray-900 text-muted mb-1">Pulse</p>
                                                    <p className={`text-[12px] font-medium   ${isPaused ? 'text-amber-600' : 'text-success'}`}>
                                                        {isPaused ? 'Paused' : 'Active'}
                                                    </p>
                                                </div>
                                                <div className="p-3 rounded-lg bg-white border border-gray-200">
                                                    <p className="text-[12px] font-semibold text-gray-900 text-muted mb-1">Audit</p>
                                                    <p className={`text-[12px] font-medium   ${user.isVerified ? 'text-success' : 'text-muted'}`}>
                                                        {user.isVerified ? 'Verified' : 'Pending'}
                                                    </p>
                                                </div>
                                            </div>

                                            {canManageTargetUser(user) && (
                                                <div className="mt-6 flex flex-wrap gap-2">
                                                    <Button variant="ghost" onClick={() => startEditUser(user)} disabled={savingUserActionId === user.id} className="h-9 px-4 rounded-md border border-gray-200 text-[12px] font-semibold text-gray-900">
                                                        Reconfigure
                                                    </Button>
                                                    <Button variant="ghost" onClick={() => handleToggleUserStatus(user)} disabled={savingUserActionId === user.id} className={`h-9 px-4 rounded-md border text-[12px] font-semibold text-gray-900 ${isPaused ? 'border-emerald-100 text-success' : 'border-amber-100 text-amber-600'}`}>
                                                        {isPaused ? 'Resume' : 'Suspend'}
                                                    </Button>
                                                    <Button variant="ghost" onClick={() => handleDeleteUser(user)} disabled={savingUserActionId === user.id} className="h-9 px-4 rounded-md border border-rose-100 text-rose-600 text-[12px] font-semibold text-gray-900">
                                                        Purge
                                                    </Button>
                                                </div>
                                            )}

                                            {editingUserId === user.id && (
                                                <div className="mt-3 rounded-md border p-3 space-y-2.5" style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--card-bg)' }}>
                                                    <div className="text-[12px] font-semibold  tracking-[0.12em]" style={{ color: 'var(--text-muted)' }}>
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
                                                    
                                                    {userEditForm.role === 'TENANT_USER' && (
                                                        <div className="mt-4 p-4 rounded-md border border-slate-200 bg-slate-50/50">
                                                            <label className="block text-[12px] font-semibold text-gray-900 text-slate-500 mb-3">Modular Access Permissions</label>
                                                            <div className="flex flex-wrap gap-4">
                                                                {['INVOICES', 'INVENTORY', 'REPORTS', 'SETTINGS'].map((perm) => (
                                                                    <label key={perm} className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                                                                        <input
                                                                            type="checkbox"
                                                                            checked={userEditForm.permissions.includes(perm)}
                                                                            onChange={(e) => {
                                                                                const checked = e.target.checked;
                                                                                setUserEditForm(prev => ({
                                                                                    ...prev,
                                                                                    permissions: checked
                                                                                        ? [...prev.permissions, perm]
                                                                                        : prev.permissions.filter(p => p !== perm)
                                                                                }));
                                                                            }}
                                                                            className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                                                                        />
                                                                        {perm.charAt(0) + perm.slice(1).toLowerCase()}
                                                                    </label>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}

                                                    <div className="flex items-center justify-between mt-6">
                                                        <label className="flex items-center gap-2 text-[12px]" style={{ color: 'var(--text-secondary)' }}>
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
                                                                className="px-2.5 py-1.5 rounded-lg border text-[12px]"
                                                                style={{ borderColor: 'var(--glass-border)', color: 'var(--text-secondary)' }}
                                                            >
                                                                Cancel
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleSaveUserEdit(user)}
                                                                disabled={savingUserActionId === user.id}
                                                                className="px-2.5 py-1.5 rounded-lg border text-[12px] font-semibold"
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

            {canManage && showCreateBranchDialog && typeof window !== 'undefined' && createPortal(
                <div
                    className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 animate-in fade-in duration-300"
                    onClick={() => { setShowCreateBranchDialog(false); clearFlash(); }}
                >
                    <div
                        className="w-full max-w-xl rounded-lg border border-gray-200 bg-background shadow-2xl shadow-black/10 overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between border-b border-gray-200 px-8 py-6 bg-white">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-lg bg-slate-900 flex items-center justify-center text-white shadow-lg shadow-black/10">
                                    <MapPin size={24} />
                                </div>
                                <div>
                                    <h4 className="text-[18px] font-semibold text-gray-900">Add Branch</h4>
                                    <p className="text-[13px] text-gray-500 mt-1">Create a new branch for your organization</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => { setShowCreateBranchDialog(false); clearFlash(); }}
                                className="w-10 h-10 rounded-full border border-gray-200 flex items-center justify-center text-muted hover:text-foreground hover:bg-surface transition-all"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className="p-4 space-y-8 max-h-[70vh] overflow-y-auto scroll-wrapper">
                            {(error || message) && (
                                <div className={`rounded-[20px] border px-6 py-4 text-[12px] font-semibold text-gray-900 animate-in slide-in-from-top-2 duration-300 flex items-center gap-3 ${error ? 'border-rose-100 bg-rose-50 text-rose-600' : 'border-emerald-100 bg-success/10 text-emerald-700'}`}>
                                    <div className={`w-6 h-6 rounded-lg flex items-center justify-center ${error ? 'bg-rose-100' : 'bg-emerald-100'}`}>
                                        {error ? '!' : '✓'}
                                    </div>
                                    {error || message}
                                </div>
                            )}

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="md:col-span-2">
                                    <label className={LABEL_CLASS}>Branch Name *</label>
                                    <input value={branchForm.name} onChange={(e) => setBranchForm((prev) => ({ ...prev, name: e.target.value }))} placeholder="Eg: Chennai Hub" className={PREMIUM_INPUT_CLASS} />
                                </div>

                                <div>
                                    <label className={LABEL_CLASS}>Branch Code</label>
                                    <input value={branchForm.code} onChange={(e) => setBranchForm((prev) => ({ ...prev, code: sanitizeBranchCode(e.target.value) }))} placeholder="Eg: CHN01" className={PREMIUM_INPUT_CLASS} />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Phone Number</label>
                                    <input value={branchForm.phone} onChange={(e) => setBranchForm((prev) => ({ ...prev, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))} placeholder="10 Digits" className={PREMIUM_INPUT_CLASS} />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Email Address</label>
                                    <input value={branchForm.email} onChange={(e) => setBranchForm((prev) => ({ ...prev, email: e.target.value }))} placeholder="branch@corp.com" className={PREMIUM_INPUT_CLASS} />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Fiscal Identifier (GSTIN)</label>
                                    <input value={branchForm.gstin} onChange={(e) => setBranchForm((prev) => ({ ...prev, gstin: e.target.value.toUpperCase() }))} placeholder="GSTIN" className={PREMIUM_INPUT_CLASS} />
                                </div>

                                <div className="md:col-span-2 p-4 rounded-lg bg-white border border-gray-200 space-y-6">
                                    <h5 className="text-[12px] font-semibold text-gray-900 text-foreground flex items-center gap-2">
                                        <CreditCard size={14} /> Settlement Matrix
                                    </h5>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className={LABEL_CLASS}>UPI Signature (ID)</label>
                                            <input value={branchForm.upiId} onChange={(e) => setBranchForm((prev) => ({ ...prev, upiId: e.target.value }))} placeholder="branch@upi" className={PREMIUM_INPUT_CLASS} />
                                        </div>
                                        <div>
                                            <label className={LABEL_CLASS}>Payee Identity</label>
                                            <input value={branchForm.upiPayeeName} onChange={(e) => setBranchForm((prev) => ({ ...prev, upiPayeeName: e.target.value }))} placeholder="Payee name" className={PREMIUM_INPUT_CLASS} />
                                        </div>
                                        <div>
                                            <label className={LABEL_CLASS}>UPI QR Code</label>
                                            <select value={branchForm.upiQrPreference} onChange={(e) => setBranchForm((prev) => ({ ...prev, upiQrPreference: e.target.value as QrPreference }))} className={PREMIUM_INPUT_CLASS}>
                                                <option value="INHERIT">Inherit Root Policy</option>
                                                <option value="ENABLED">Enabled</option>
                                                <option value="DISABLED">Disabled</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className={LABEL_CLASS}>Account Holder Name</label>
                                            <input value={branchForm.bankAccountName} onChange={(e) => setBranchForm((prev) => ({ ...prev, bankAccountName: e.target.value }))} placeholder="Account holder" className={PREMIUM_INPUT_CLASS} />
                                        </div>
                                        <div>
                                            <label className={LABEL_CLASS}>Account Number</label>
                                            <input value={branchForm.bankAccountNumber} onChange={(e) => setBranchForm((prev) => ({ ...prev, bankAccountNumber: e.target.value }))} placeholder="Number" className={PREMIUM_INPUT_CLASS} />
                                        </div>
                                        <div>
                                            <label className={LABEL_CLASS}>IFSC Code</label>
                                            <input value={branchForm.bankIFSC} onChange={(e) => setBranchForm((prev) => ({ ...prev, bankIFSC: e.target.value.toUpperCase() }))} placeholder="IFSC" className={PREMIUM_INPUT_CLASS} />
                                        </div>
                                    </div>
                                </div>

                                <div className="md:col-span-2">
                                    <label className={LABEL_CLASS}>Address</label>
                                    <input value={branchForm.address} onChange={(e) => setBranchForm((prev) => ({ ...prev, address: e.target.value }))} placeholder="Street, Hub" className={PREMIUM_INPUT_CLASS} />
                                </div>
                            </div>
                        </div>

                        <div className="p-4 border-t border-gray-200 flex items-center justify-end gap-3 bg-white">
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={() => { setShowCreateBranchDialog(false); clearFlash(); }}
                                className="h-9 px-4 rounded-md text-[13px] font-medium text-gray-700 border border-gray-300 hover:bg-gray-50"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                variant="fresh"
                                onClick={handleCreateBranch}
                                disabled={creatingBranch}
                                className="h-12 px-10 bg-slate-900 text-white rounded-md text-[12px] font-semibold text-gray-900 shadow-xl shadow-black/10 hover:scale-[1.02] active:scale-[0.98] transition-all"
                            >
                                {creatingBranch ? 'Saving...' : 'Create Branch'}
                            </Button>
                        </div>
                    </div>
                </div>
            , document.body)}

            {canManage && showCreateCADialog && typeof window !== 'undefined' && createPortal(
                <div
                    className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 animate-in fade-in duration-300"
                    onClick={() => { setShowCreateCADialog(false); clearFlash(); }}
                >
                    <div
                        className="w-full max-w-md rounded-lg border border-gray-200 bg-background shadow-2xl shadow-black/10 overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between border-b border-gray-200 px-8 py-6 bg-white">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-lg bg-violet-600 flex items-center justify-center text-white shadow-lg shadow-violet-200">
                                    <ShieldCheck size={24} />
                                </div>
                                <div>
                                    <h4 className="text-[18px] font-semibold text-gray-900">Add Auditor</h4>
                                    <p className="text-[13px] text-gray-500 mt-1">Provision read-only CA access</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => { setShowCreateCADialog(false); clearFlash(); }}
                                className="w-10 h-10 rounded-full border border-gray-200 flex items-center justify-center text-muted hover:text-foreground transition-all"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className="p-4 space-y-6">
                            {(error || message) && (
                                <div className={`rounded-lg border px-6 py-4 text-[12px] font-semibold text-gray-900 flex items-center gap-3 ${error ? 'border-rose-100 bg-rose-50 text-rose-600' : 'border-emerald-100 bg-success/10 text-emerald-700'}`}>
                                    {error ? '!' : '✓'} {error || message}
                                </div>
                            )}

                            <div className="space-y-4">
                                <div>
                                    <label className={LABEL_CLASS}>Email Address *</label>
                                    <input value={caForm.email} onChange={(e) => setCaForm((prev) => ({ ...prev, email: e.target.value }))} placeholder="ca@firm.com" className={PREMIUM_INPUT_CLASS} />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Password *</label>
                                    <input type="password" value={caForm.password} onChange={(e) => setCaForm((prev) => ({ ...prev, password: e.target.value }))} placeholder="Min. 6 characters" className={PREMIUM_INPUT_CLASS} />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Phone Number</label>
                                    <input value={caForm.phone} onChange={(e) => setCaForm((prev) => ({ ...prev, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))} placeholder="Phone number" className={PREMIUM_INPUT_CLASS} />
                                </div>
                            </div>
                        </div>

                        <div className="p-4 border-t border-gray-200 flex items-center justify-end gap-3 bg-white">
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={() => { setShowCreateCADialog(false); clearFlash(); }}
                                className="h-9 px-4 rounded-md text-[13px] font-medium text-gray-700 border border-gray-300 hover:bg-gray-50"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                variant="fresh"
                                onClick={handleCreateCA}
                                disabled={creatingUser}
                                className="h-9 px-4 bg-blue-600 text-white rounded-md text-[13px] font-medium hover:bg-blue-700"
                            >
                                {creatingUser ? 'Saving...' : 'Create CA Account'}
                            </Button>
                        </div>
                    </div>
                </div>
            , document.body)}

            {canManage && showCreateUserDialog && typeof window !== 'undefined' && createPortal(
                <div
                    className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 animate-in fade-in duration-300"
                    onClick={() => { setShowCreateUserDialog(false); clearFlash(); }}
                >
                    <div
                        className="w-full max-w-md rounded-lg border border-gray-200 bg-background shadow-2xl shadow-black/10 overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between border-b border-gray-200 px-8 py-6 bg-white">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-lg bg-indigo-600 flex items-center justify-center text-white shadow-lg shadow-indigo-200">
                                    <UserPlus size={24} />
                                </div>
                                <div>
                                    <h4 className="text-[18px] font-semibold text-gray-900">Invite User</h4>
                                    <p className="text-[13px] text-gray-500 mt-1">Send an email invitation to join your workspace</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => { setShowCreateUserDialog(false); clearFlash(); }}
                                className="w-10 h-10 rounded-full border border-gray-200 flex items-center justify-center text-muted hover:text-foreground transition-all"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className="p-4 space-y-6">
                            {(error || message) && (
                                <div className={`rounded-lg border px-6 py-4 text-[12px] font-semibold text-gray-900 flex items-center gap-3 ${error ? 'border-rose-100 bg-rose-50 text-rose-600' : 'border-emerald-100 bg-success/10 text-emerald-700'}`}>
                                    {error ? '!' : '✓'} {error || message}
                                </div>
                            )}

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="md:col-span-2">
                                    <label className={LABEL_CLASS}>Email Address *</label>
                                    <input value={userForm.email} onChange={(e) => setUserForm((prev) => ({ ...prev, email: e.target.value }))} placeholder="staff@corp.com" className={PREMIUM_INPUT_CLASS} />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Password *</label>
                                    <input type="password" value={userForm.password} onChange={(e) => setUserForm((prev) => ({ ...prev, password: e.target.value }))} placeholder="Min. 6 characters" className={PREMIUM_INPUT_CLASS} />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Phone Number</label>
                                    <input value={userForm.phone} onChange={(e) => setUserForm((prev) => ({ ...prev, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))} placeholder="Phone number" className={PREMIUM_INPUT_CLASS} />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>User Role</label>
                                    <select value={userForm.role} onChange={(e) => setUserForm((prev) => ({ ...prev, role: e.target.value as any }))} className={PREMIUM_INPUT_CLASS}>
                                        <option value="TENANT_USER">Standard User</option>
                                        {canCreateTenantAdmin && <option value="TENANT_ADMIN">Admin</option>}
                                    </select>
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Branch</label>
                                    <select value={userForm.branchId} onChange={(e) => setUserForm((prev) => ({ ...prev, branchId: e.target.value }))} className={PREMIUM_INPUT_CLASS}>
                                        <option value="">Root Configuration (Main)</option>
                                        {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name} ({branch.code})</option>)}
                                    </select>
                                </div>
                            </div>

                            {userForm.role === 'TENANT_USER' && (
                                <div className="p-4 rounded-md border border-slate-200 bg-slate-50/50">
                                    <label className="block text-[12px] font-semibold text-gray-900 text-slate-500 mb-3">Modular Access Permissions</label>
                                    <div className="flex flex-wrap gap-4">
                                        {['INVOICES', 'INVENTORY', 'REPORTS', 'SETTINGS'].map((perm) => (
                                            <label key={perm} className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={userForm.permissions.includes(perm)}
                                                    onChange={(e) => {
                                                        const checked = e.target.checked;
                                                        setUserForm(prev => ({
                                                            ...prev,
                                                            permissions: checked
                                                                ? [...prev.permissions, perm]
                                                                : prev.permissions.filter(p => p !== perm)
                                                        }));
                                                    }}
                                                    className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                                                />
                                                {perm.charAt(0) + perm.slice(1).toLowerCase()}
                                            </label>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="p-4 border-t border-gray-200 flex items-center justify-end gap-3 bg-white">
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={() => { setShowCreateUserDialog(false); clearFlash(); }}
                                className="h-9 px-4 rounded-md text-[13px] font-medium text-gray-700 border border-gray-300 hover:bg-gray-50"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                variant="fresh"
                                onClick={handleCreateUser}
                                disabled={creatingUser}
                                className="h-9 px-4 bg-blue-600 text-white rounded-md text-[13px] font-medium hover:bg-blue-700"
                            >
                                {creatingUser ? 'INVITING...' : 'Send Invite'}
                            </Button>
                        </div>
                    </div>
                </div>
            , document.body)}
        </section>
    );
}
