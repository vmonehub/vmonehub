'use client';
import { useEffect, useState } from 'react';
import { SettingsSidebar } from './components/SettingsSidebar';
import { SettingsContent, SectionConfig } from './components/SettingsContent';
import {
    normalizeGstRate,
    normalizeGstRates
} from '@/utils/gstRates';

// --- CONFIGURATION SCHEMA (The Brain of the Admin) ---
const SECTIONS: { id: string; label: string; config: SectionConfig }[] = [
    {
        id: 'general',
        label: '1. Platform Core',
        config: {
            id: 'general',
            title: 'Platform Configuration',
            description: 'Core settings that apply globally to all tenants.',
            fields: [
                { type: 'text', key: 'platformName', label: 'Platform Name', placeholder: 'VMark Ledger' },
                { type: 'email', key: 'supportEmail', label: 'Support Email', description: 'Address for system notifications.' },
                { type: 'select', key: 'timezone', label: 'Timezone', options: ['Asia/Kolkata (IST)', 'UTC'] },
                { type: 'select', key: 'currency', label: 'Currency', options: ['INR (₹)', 'USD ($)'] },
                { type: 'boolean', key: 'maintenanceMode', label: 'Maintenance Mode', description: 'Prevents non-admin logins.' }
            ]
        }
    },
    {
        id: 'admin-controls',
        label: '2. Admin Controls',
        config: {
            id: 'admin-controls',
            title: 'Admin Runtime Flags',
            description: 'Global feature and operation flags enforced by backend routes.',
            fields: [
                { type: 'boolean', key: 'allowTenantSignup', label: 'Allow Tenant Signup', description: 'Controls tenant registration via auth/register.' },
                { type: 'boolean', key: 'allowSalesOnboarding', label: 'Allow Sales Onboarding', description: 'Controls sales tenant onboarding and sales-executive creation.' },
                { type: 'boolean', key: 'enableCommissionEngine', label: 'Enable Commission Engine', description: 'Controls commission views and commission rule updates.' },
                { type: 'boolean', key: 'allowPlanEdits', label: 'Allow Plan Edits', description: 'Controls create/update/delete on plans.' },
                { type: 'boolean', key: 'readOnlyMode', label: 'Read-Only Mode', description: 'Blocks key write operations in admin/sales flows.' },
                { type: 'boolean', key: 'requireStrongPassword', label: 'Require Strong Password', description: 'Enforces min password policy for registration.' },
                { type: 'boolean', key: 'enforceAdmin2FA', label: 'Enforce Admin 2FA', description: 'Reserved flag for OTP/2FA flow.' },
                { type: 'boolean', key: 'enableAuditLogging', label: 'Enable Audit Logging', description: 'Reserved flag for extended audit logs.' },
                { type: 'boolean', key: 'enableReminderAutomation', label: 'Enable Reminder Automation', description: 'Reserved flag for reminder scheduler.' },
                { type: 'boolean', key: 'enableFeatureFlags', label: 'Enable Feature Flags', description: 'Reserved flag for module-level feature gating.' },
            ]
        }
    },
    {
        id: 'gst-master',
        label: '3. GST Master',
        config: {
            id: 'gst-master',
            title: 'Global GST Master',
            description: 'Configure GST rate list shared by all tenants.',
            fields: []
        }
    }
];

const SECTION_SCOPE: Record<string, 'ADMIN' | 'TENANT' | 'SALES_EXECUTIVE'> = {
    general: 'ADMIN',
    'admin-controls': 'ADMIN',
    'gst-master': 'ADMIN',
};

const MOCK_DATA: Record<string, any> = {
    general: {
        platformName: 'VM BillX',
        supportEmail: 'admin@vmark.in',
        timezone: 'Asia/Kolkata (IST)',
        currency: 'INR (₹)',
        maintenanceMode: false
    },
    'admin-controls': {
        allowTenantSignup: true,
        allowSalesOnboarding: true,
        enforceAdmin2FA: false,
        requireStrongPassword: true,
        enableAuditLogging: true,
        enableCommissionEngine: true,
        enableReminderAutomation: false,
        enableFeatureFlags: false,
        allowPlanEdits: true,
        readOnlyMode: false
    },
    'gst-master': {
        rates: [],
        defaultPrimary: null,
        defaultSecondary: null
    }
};

interface GstMasterSnapshot {
    rates?: number[];
    defaultPrimary?: number | null;
    defaultSecondary?: number | null;
}

interface GstMasterAuditLogItem {
    id: string;
    createdAt: string;
    changedAt: string | null;
    syncedTenantCount: number | null;
    actor?: {
        email?: string | null;
        role?: string | null;
    } | null;
    previous?: GstMasterSnapshot | null;
    next?: GstMasterSnapshot | null;
}

export default function SettingsPage() {
    const [activeSection, setActiveSection] = useState('general');
    const [settingsData, setSettingsData] = useState<Record<string, any>>(MOCK_DATA);
    const [loading, setLoading] = useState(false);
    const [savingSectionId, setSavingSectionId] = useState<string | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    const [gstRateInput, setGstRateInput] = useState('');
    const [gstMasterAuditLogs, setGstMasterAuditLogs] = useState<GstMasterAuditLogItem[]>([]);
    const [gstMasterAuditLoading, setGstMasterAuditLoading] = useState(false);
    const [passwordForm, setPasswordForm] = useState({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
    });
    const [passwordLoading, setPasswordLoading] = useState(false);
    const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    const activeConfig = SECTIONS.find(s => s.id === activeSection)?.config;
    const activeData = settingsData[activeSection] || {};

    const normalizeGstMasterData = (raw: any) => {
        const rates = normalizeGstRates(raw?.rates);
        const parsedPrimary = normalizeGstRate(
            raw?.defaultPrimary ?? raw?.defaultGstRate
        );
        const defaultPrimary = parsedPrimary !== null && rates.includes(parsedPrimary)
            ? parsedPrimary
            : null;
        const parsedSecondary = normalizeGstRate(
            raw?.defaultSecondary ?? raw?.defaultGstRateSecondary
        );
        const defaultSecondary = defaultPrimary !== null
            && parsedSecondary !== null
            && parsedSecondary !== defaultPrimary
            && rates.includes(parsedSecondary)
            ? parsedSecondary
            : null;

        return {
            rates,
            defaultPrimary,
            defaultSecondary
        };
    };

    const parseJsonSafely = (raw: string) => {
        if (!raw || !raw.trim()) return null;
        try {
            return JSON.parse(raw);
        } catch {
            return null;
        }
    };

    const isNetworkFetchError = (error: unknown) => {
        return error instanceof TypeError && error.message.toLowerCase().includes('failed to fetch');
    };

    const formatRateList = (rates?: number[] | null) => {
        if (!Array.isArray(rates) || rates.length === 0) return '-';
        return rates.map((rate) => `${rate}%`).join(', ');
    };

    const formatRate = (rate?: number | null) => {
        if (rate === null || rate === undefined) return 'None';
        return `${rate}%`;
    };

    const loadGstMasterAuditLogs = async () => {
        const token = localStorage.getItem('token');
        if (!token) {
            setMessage('Session expired. Please login again.');
            return;
        }
        setGstMasterAuditLoading(true);
        try {
            const res = await fetch(`${API_URL}/settings/ADMIN/gst-master/audit-logs?limit=12`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const raw = await res.text();
            const payload = parseJsonSafely(raw);
            if (!res.ok) {
                throw new Error(payload?.message || `Failed to load audit logs (${res.status})`);
            }
            if (Array.isArray(payload)) {
                setGstMasterAuditLogs(payload as GstMasterAuditLogItem[]);
            } else if (Array.isArray(payload?.data)) {
                setGstMasterAuditLogs(payload.data as GstMasterAuditLogItem[]);
            } else {
                setGstMasterAuditLogs([]);
            }
        } catch (error: any) {
            if (isNetworkFetchError(error)) {
                setMessage('Backend not reachable. Please start backend server on port 4000.');
            } else {
                setMessage(error?.message || 'Failed to load GST audit logs');
            }
        } finally {
            setGstMasterAuditLoading(false);
        }
    };

    const loadSection = async (sectionId: string) => {
        const scope = SECTION_SCOPE[sectionId] || 'ADMIN';
        const token = localStorage.getItem('token');
        if (!token) {
            setMessage('Session expired. Please login again.');
            return;
        }

        setLoading(true);
        try {
            const res = await fetch(`${API_URL}/settings/${scope}/${sectionId}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const raw = await res.text();
            const payload = parseJsonSafely(raw);
            if (!res.ok) {
                throw new Error(payload?.message || `Failed to load settings (${res.status})`);
            }

            if (payload?.data) {
                const nextSectionData = sectionId === 'gst-master'
                    ? normalizeGstMasterData(payload.data)
                    : payload.data;
                setSettingsData((prev) => ({ ...prev, [sectionId]: nextSectionData }));
            }
        } catch (error: any) {
            if (isNetworkFetchError(error)) {
                setMessage('Backend not reachable. Please start backend server on port 4000.');
            } else {
                setMessage(error?.message || 'Failed to load settings');
            }
        } finally {
            setLoading(false);
        }
    };

    const saveSection = async (sectionId: string, data: any) => {
        const scope = SECTION_SCOPE[sectionId] || 'ADMIN';
        const token = localStorage.getItem('token');
        if (!token) {
            setMessage('Session expired. Please login again.');
            return;
        }

        setSavingSectionId(sectionId);
        setMessage(null);
        try {
            const payloadData = sectionId === 'gst-master'
                ? normalizeGstMasterData(data)
                : data;
            const res = await fetch(`${API_URL}/settings/${scope}/${sectionId}`, {
                method: 'PUT',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ data: payloadData }),
            });
            const raw = await res.text();
            const err = parseJsonSafely(raw) || {};
            if (!res.ok) throw new Error(err?.message || `Save failed (${res.status})`);

            setSettingsData((prev) => ({ ...prev, [sectionId]: payloadData }));
            if (sectionId === 'gst-master') {
                await loadGstMasterAuditLogs();
            }
            setMessage('Settings saved successfully');
        } catch (error: any) {
            if (isNetworkFetchError(error)) {
                setMessage('Save failed: backend not reachable on port 4000');
            } else {
                setMessage(`Save failed: ${error?.message || 'Unknown error'}`);
            }
        } finally {
            setSavingSectionId((prev) => (prev === sectionId ? null : prev));
        }
    };

    const handleChangePassword = async () => {
        const token = localStorage.getItem('token');
        if (!token) return;

        setPasswordMessage(null);

        if (!passwordForm.newPassword || !passwordForm.confirmPassword) {
            setPasswordMessage('Please enter new password and confirm password');
            return;
        }

        if (passwordForm.newPassword.length < 8) {
            setPasswordMessage('New password must be at least 8 characters');
            return;
        }

        if (passwordForm.newPassword !== passwordForm.confirmPassword) {
            setPasswordMessage('New password and confirm password do not match');
            return;
        }

        setPasswordLoading(true);
        try {
            const res = await fetch(`${API_URL}/auth/change-password`, {
                method: 'PATCH',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    currentPassword: passwordForm.currentPassword,
                    newPassword: passwordForm.newPassword,
                }),
            });

            if (!res.ok) {
                const raw = await res.text();
                const err = parseJsonSafely(raw) || {};
                throw new Error(err?.message || `Password change failed (${res.status})`);
            }

            setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
            setPasswordMessage('Password updated successfully');
        } catch (error: any) {
            if (isNetworkFetchError(error)) {
                setPasswordMessage('Backend not reachable. Please start backend server on port 4000.');
            } else {
                setPasswordMessage(error?.message || 'Failed to change password');
            }
        } finally {
            setPasswordLoading(false);
        }
    };

    const updateGstMasterDraft = (updater: (draft: any) => any) => {
        setSettingsData((prev) => {
            const current = normalizeGstMasterData(prev['gst-master'] || MOCK_DATA['gst-master']);
            const nextRaw = updater(current);
            return { ...prev, 'gst-master': normalizeGstMasterData(nextRaw) };
        });
    };

    const handleAddGlobalGstRate = () => {
        const parsed = normalizeGstRate(gstRateInput);
        if (parsed === null) {
            setMessage('Invalid GST rate. Enter a number between 0 and 100.');
            return;
        }
        updateGstMasterDraft((draft) => ({ ...draft, rates: [...draft.rates, parsed] }));
        setGstRateInput('');
    };

    const handleRemoveGlobalGstRate = (rate: number) => {
        if (rate === 0) {
            setMessage('0% rate cannot be removed.');
            return;
        }
        updateGstMasterDraft((draft) => ({
            ...draft,
            rates: draft.rates.filter((r: number) => r !== rate),
        }));
    };

    const renderSectionContent = () => {
        if (!activeConfig) return <div className="text-slate-400">Select a section</div>;
        if (loading) {
            return (
                <div className="rounded-xl border p-5 text-sm" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--card-bg)', color: 'var(--text-muted)' }}>
                    Loading section settings...
                </div>
            );
        }
        if (activeSection !== 'gst-master') {
            return (
                <SettingsContent
                    key={activeSection}
                    config={activeConfig}
                    data={activeData}
                    onSave={(d) => saveSection(activeSection, d)}
                    isSaving={savingSectionId === activeSection}
                />
            );
        }

        const gstMaster = normalizeGstMasterData(activeData);
        const isSavingGstMaster = savingSectionId === 'gst-master';

        return (
            <div className="space-y-6 animate-fade-in">
                <div>
                    <h2 className="text-2xl font-bold admin-section-title" style={{ color: 'var(--primary)' }}>
                        Global GST Master
                    </h2>
                    <p className="text-sm mt-1 admin-section-subtitle">
                        This list is enforced for all tenants. Tenant primary/secondary defaults must come from this list.
                    </p>
                </div>

                <div className="rounded-xl border p-5 space-y-5" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--card-bg)' }}>
                    <div className="flex flex-wrap items-center gap-2">
                        <input
                            type="text"
                            inputMode="decimal"
                            value={gstRateInput}
                            onChange={(e) => setGstRateInput(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleAddGlobalGstRate();
                                }
                            }}
                            placeholder="Add GST rate"
                            className="w-36 rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                            style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)', color: 'var(--text-primary)' }}
                        />
                        <button
                            type="button"
                            onClick={handleAddGlobalGstRate}
                            className="rounded-lg border px-3 py-2 text-sm font-semibold"
                            style={{ borderColor: 'var(--card-border)', color: 'var(--text-primary)' }}
                        >
                            Add Rate
                        </button>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        {gstMaster.rates.map((rate: number) => (
                            <div
                                key={rate}
                                className="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold"
                                style={{ borderColor: 'var(--card-border)', color: 'var(--text-primary)' }}
                            >
                                <span>{rate}%</span>
                                {rate !== 0 && (
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveGlobalGstRate(rate)}
                                        className="text-red-500"
                                    >
                                        ×
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>

                    <div className="pt-2">
                        <button
                            type="button"
                            onClick={() => saveSection('gst-master', gstMaster)}
                            disabled={isSavingGstMaster}
                            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center gap-2"
                        >
                            {isSavingGstMaster && (
                                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25" />
                                    <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" className="opacity-90" />
                                </svg>
                            )}
                            {isSavingGstMaster ? 'Saving GST Master...' : 'Save GST Master'}
                        </button>
                    </div>
                </div>

                <div className="rounded-xl border p-5 space-y-3" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--card-bg)' }}>
                    <div className="flex items-center justify-between gap-3">
                        <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                            Recent GST Master Changes
                        </h3>
                        <button
                            type="button"
                            onClick={loadGstMasterAuditLogs}
                            disabled={gstMasterAuditLoading}
                            className="rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center gap-2"
                            style={{ borderColor: 'var(--card-border)', color: 'var(--text-primary)' }}
                        >
                            {gstMasterAuditLoading && (
                                <svg className="animate-spin h-3.5 w-3.5" viewBox="0 0 24 24" fill="none">
                                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25" />
                                    <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" className="opacity-90" />
                                </svg>
                            )}
                            {gstMasterAuditLoading ? 'Refreshing...' : 'Refresh'}
                        </button>
                    </div>

                    {gstMasterAuditLoading ? (
                        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                            Loading change history...
                        </p>
                    ) : gstMasterAuditLogs.length === 0 ? (
                        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                            No GST master change logs yet.
                        </p>
                    ) : (
                        <div className="space-y-2">
                            {gstMasterAuditLogs.map((log) => (
                                <div
                                    key={log.id}
                                    className="rounded-lg border p-3 text-xs space-y-1"
                                    style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)' }}
                                >
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                        <span style={{ color: 'var(--text-primary)' }}>
                                            By: <b>{log.actor?.email || 'Unknown'}</b>
                                        </span>
                                        <span style={{ color: 'var(--text-muted)' }}>
                                            Role: {log.actor?.role || 'NA'}
                                        </span>
                                        <span style={{ color: 'var(--text-muted)' }}>
                                            On: {new Date(log.changedAt || log.createdAt).toLocaleString('en-IN')}
                                        </span>
                                        <span style={{ color: 'var(--text-muted)' }}>
                                            Synced Tenants: {log.syncedTenantCount ?? '-'}
                                        </span>
                                    </div>
                                    <div style={{ color: 'var(--text-muted)' }}>
                                        Rates: {formatRateList(log.previous?.rates)} {'->'} {formatRateList(log.next?.rates)}
                                    </div>
                                    <div style={{ color: 'var(--text-muted)' }}>
                                        Primary: {formatRate(log.previous?.defaultPrimary)} {'->'} {formatRate(log.next?.defaultPrimary)}
                                    </div>
                                    <div style={{ color: 'var(--text-muted)' }}>
                                        Secondary: {formatRate(log.previous?.defaultSecondary)} {'->'} {formatRate(log.next?.defaultSecondary)}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        );
    };

    useEffect(() => {
        if (!message || message.startsWith('Save failed')) return;
        const timer = window.setTimeout(() => setMessage(null), 2200);
        return () => window.clearTimeout(timer);
    }, [message]);

    useEffect(() => {
        if (!passwordMessage || !passwordMessage.startsWith('Password updated successfully')) return;
        const timer = window.setTimeout(() => setPasswordMessage(null), 2200);
        return () => window.clearTimeout(timer);
    }, [passwordMessage]);

    // Load persisted data on section switch
    useEffect(() => {
        loadSection(activeSection);
    }, [activeSection]);

    useEffect(() => {
        if (activeSection !== 'gst-master') return;
        loadGstMasterAuditLogs();
    }, [activeSection]);

    return (
        <div className="space-y-5 ap-fade-in">
            <div className="admin-hero-banner p-5 md:p-6">
                <div className="relative z-10">
                    <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-white/35 mb-1.5">Admin / Config</p>
                    <h1 className="text-2xl md:text-3xl font-black text-white leading-tight">Platform Settings</h1>
                    <p className="text-sm text-white/45 mt-1.5">Configure global behavior, onboarding controls and admin access safety.</p>
                    <div className="mt-4 grid grid-cols-3 gap-3">
                        {[{ label: 'Sections', val: SECTIONS.length, color: 'text-blue-400' }, { label: 'Scope', val: 'Admin', color: 'text-white/80' }, { label: 'Status', val: 'Live', color: 'text-emerald-400' }].map(c => (
                            <div key={c.label} className="admin-stat-card p-3">
                                <div className="text-[10px] uppercase tracking-wider font-semibold text-white/35">{c.label}</div>
                                <div className={`text-lg font-black mt-1 ${c.color}`}>{c.val}</div>
                            </div>
                        ))}
                    </div>
                    <div className="mt-3 text-xs text-white/35">
                        Operational modules: {' '}
                        <a className="text-blue-400 hover:underline" href="/admin/plans">Plans &amp; Pricing</a>
                        {' · '}
                        <a className="text-blue-400 hover:underline" href="/admin/master-data">Master Data</a>
                        {' · '}
                        <a className="text-blue-400 hover:underline" href="/admin/commissions">Commissions</a>
                    </div>
                    {message && (
                        <div className={`mt-3 text-sm font-medium ${message.startsWith('Save failed') ? 'text-rose-400' : 'text-emerald-400'}`}>
                            {message}
                        </div>
                    )}
                    {loading && <div className="mt-1 text-xs text-white/30">Loading section settings...</div>}
                </div>
            </div>

            {/* Mobile: Dropdown / Desktop: Tabs */}
            <div className="mb-4 md:mb-6 rounded-2xl border p-4 md:p-5" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--card-bg)' }}>
                {/* Mobile Dropdown */}
                <div className="lg:hidden">
                    <select
                        value={activeSection}
                        onChange={(e) => setActiveSection(e.target.value)}
                        className="w-full border rounded-lg px-4 py-3 text-sm font-medium focus:ring-2 focus:ring-indigo-500 outline-none"
                        style={{
                            backgroundColor: 'var(--card-bg)',
                            borderColor: 'var(--card-border)',
                            color: 'var(--text-primary)'
                        }}
                    >
                        {SECTIONS.map((section) => (
                            <option key={section.id} value={section.id}>
                                {section.label}
                            </option>
                        ))}
                    </select>
                </div>

                {/* Desktop: Sidebar Layout */}
                <div className="hidden lg:block">
                    <div className="flex gap-6">
                        {/* Left Sidebar */}
                        <div className="w-64 shrink-0">
                            <SettingsSidebar
                                activeSection={activeSection}
                                setActiveSection={setActiveSection}
                                sections={SECTIONS.map(s => ({ id: s.id, label: s.label }))}
                            />
                        </div>

                        {/* Main Content Area */}
                        <div className="flex-1 overflow-y-auto pr-2">
                            {renderSectionContent()}

                            <div className="mt-6 rounded-xl border p-5 md:p-6" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--card-bg)' }}>
                                <h3 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                                    Admin Password
                                </h3>
                                <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
                                    Update super admin login password.
                                </p>
                                <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
                                    <input
                                        type="password"
                                        placeholder="Current password (optional for first-time set)"
                                        value={passwordForm.currentPassword}
                                        onChange={(e) => setPasswordForm((prev) => ({ ...prev, currentPassword: e.target.value }))}
                                        className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                                        style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)', color: 'var(--text-primary)' }}
                                    />
                                    <input
                                        type="password"
                                        placeholder="New password (min 8 chars)"
                                        value={passwordForm.newPassword}
                                        onChange={(e) => setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }))}
                                        className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                                        style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)', color: 'var(--text-primary)' }}
                                    />
                                    <input
                                        type="password"
                                        placeholder="Confirm new password"
                                        value={passwordForm.confirmPassword}
                                        onChange={(e) => setPasswordForm((prev) => ({ ...prev, confirmPassword: e.target.value }))}
                                        className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                                        style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)', color: 'var(--text-primary)' }}
                                    />
                                </div>
                                {passwordMessage && (
                                    <div className={`mt-3 text-sm ${passwordMessage.startsWith('Password updated') ? 'text-emerald-600' : 'text-red-500'}`}>
                                        {passwordMessage}
                                    </div>
                                )}
                                <div className="mt-4">
                                    <button
                                        type="button"
                                        onClick={handleChangePassword}
                                        disabled={passwordLoading}
                                        className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
                                    >
                                        {passwordLoading ? 'Updating...' : 'Change Password'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Mobile: Content Below Dropdown */}
            <div className="lg:hidden">
                {activeConfig ? (
                    <div className="space-y-4">
                        {renderSectionContent()}
                        <div className="rounded-xl border p-4" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--card-bg)' }}>
                            <h3 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                                Admin Password
                            </h3>
                            <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
                                Update super admin login password.
                            </p>
                            <div className="mt-3 space-y-2">
                                <input
                                    type="password"
                                    placeholder="Current password (optional for first-time set)"
                                    value={passwordForm.currentPassword}
                                    onChange={(e) => setPasswordForm((prev) => ({ ...prev, currentPassword: e.target.value }))}
                                    className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                                    style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)', color: 'var(--text-primary)' }}
                                />
                                <input
                                    type="password"
                                    placeholder="New password (min 8 chars)"
                                    value={passwordForm.newPassword}
                                    onChange={(e) => setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }))}
                                    className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                                    style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)', color: 'var(--text-primary)' }}
                                />
                                <input
                                    type="password"
                                    placeholder="Confirm new password"
                                    value={passwordForm.confirmPassword}
                                    onChange={(e) => setPasswordForm((prev) => ({ ...prev, confirmPassword: e.target.value }))}
                                    className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                                    style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--glass-bg)', color: 'var(--text-primary)' }}
                                />
                            </div>
                            {passwordMessage && (
                                <div className={`mt-3 text-sm ${passwordMessage.startsWith('Password updated') ? 'text-emerald-600' : 'text-red-500'}`}>
                                    {passwordMessage}
                                </div>
                            )}
                            <div className="mt-3">
                                <button
                                    type="button"
                                    onClick={handleChangePassword}
                                    disabled={passwordLoading}
                                    className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
                                >
                                    {passwordLoading ? 'Updating...' : 'Change Password'}
                                </button>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="text-slate-400">Select a section</div>
                )}
            </div>
        </div>
    );
}
