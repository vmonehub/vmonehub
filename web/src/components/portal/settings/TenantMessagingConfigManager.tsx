'use client';

import { useEffect, useMemo, useState } from 'react';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';

type TenantMessagingConfig = {
    tenantId: string;
    emailEnabled: boolean;
    emailMode: 'NONE' | 'RESEND' | 'WEBHOOK';
    emailFromName?: string | null;
    emailFromAddress?: string | null;
    emailReplyTo?: string | null;
    emailSubjectPrefix?: string | null;
    emailWebhookUrl?: string | null;
    hasEmailApiKey: boolean;
    whatsappEnabled: boolean;
    whatsappMode: 'NONE' | 'META' | 'WEBHOOK';
    whatsappBusinessPhone?: string | null;
    whatsappPhoneNumberId?: string | null;
    whatsappWebhookUrl?: string | null;
    whatsappDefaultCountryCode?: string | null;
    hasWhatsappToken: boolean;
    updatedById?: string | null;
    updatedAt?: string | null;
};

type FormState = {
    emailEnabled: boolean;
    emailMode: 'NONE' | 'RESEND' | 'WEBHOOK';
    emailFromName: string;
    emailFromAddress: string;
    emailReplyTo: string;
    emailSubjectPrefix: string;
    emailWebhookUrl: string;
    emailApiKey: string;
    clearEmailApiKey: boolean;
    whatsappEnabled: boolean;
    whatsappMode: 'NONE' | 'META' | 'WEBHOOK';
    whatsappBusinessPhone: string;
    whatsappPhoneNumberId: string;
    whatsappWebhookUrl: string;
    whatsappDefaultCountryCode: string;
    whatsappToken: string;
    clearWhatsappToken: boolean;
};

const isRoleAllowed = (role: string) =>
    role === 'TENANT_ADMIN' || role === 'SUPER_ADMIN' || role === 'SALES_EXECUTIVE';

const emptyForm: FormState = {
    emailEnabled: false,
    emailMode: 'NONE',
    emailFromName: '',
    emailFromAddress: '',
    emailReplyTo: '',
    emailSubjectPrefix: '',
    emailWebhookUrl: '',
    emailApiKey: '',
    clearEmailApiKey: false,
    whatsappEnabled: false,
    whatsappMode: 'NONE',
    whatsappBusinessPhone: '',
    whatsappPhoneNumberId: '',
    whatsappWebhookUrl: '',
    whatsappDefaultCountryCode: '91',
    whatsappToken: '',
    clearWhatsappToken: false,
};

const INPUT_CLASS = 'w-full border rounded-lg px-3 py-2 text-sm outline-none';
const INPUT_STYLE = {
    backgroundColor: 'var(--glass-bg)',
    borderColor: 'var(--glass-border)',
    color: 'var(--text-primary)',
} as const;

export function TenantMessagingConfigManager() {
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
    const [tenantId, setTenantId] = useState('');
    const [role, setRole] = useState('');
    const [token, setToken] = useState('');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [hasEmailApiKey, setHasEmailApiKey] = useState(false);
    const [hasWhatsappToken, setHasWhatsappToken] = useState(false);
    const [form, setForm] = useState<FormState>(emptyForm);

    const canManage = useMemo(() => isRoleAllowed(role), [role]);

    useEffect(() => {
        const storedToken = localStorage.getItem('token') || '';
        const userRaw = localStorage.getItem('user');
        if (userRaw) {
            try {
                const parsed = JSON.parse(userRaw);
                setTenantId(String(parsed?.tenantId || ''));
                setRole(String(parsed?.role || ''));
            } catch {
                setTenantId('');
                setRole('');
            }
        }
        setToken(storedToken);
    }, []);

    const authHeaders = (json = false) => ({
        ...(json ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    });

    const loadConfig = async () => {
        if (!tenantId || !token || !canManage) return;
        setLoading(true);
        setError('');
        setMessage('');
        try {
            const res = await fetch(`${API_URL}/tenants/${tenantId}/messaging-config`, {
                headers: authHeaders(),
            });
            const payload = await res.json().catch(() => ({}));
            if (!res.ok) {
                const msg = Array.isArray(payload?.message)
                    ? payload.message.join(', ')
                    : payload?.message || 'Failed to load messaging config';
                throw new Error(msg);
            }

            const config = payload as TenantMessagingConfig;
            setHasEmailApiKey(Boolean(config.hasEmailApiKey));
            setHasWhatsappToken(Boolean(config.hasWhatsappToken));
            setForm({
                emailEnabled: Boolean(config.emailEnabled),
                emailMode: (config.emailMode || 'NONE') as FormState['emailMode'],
                emailFromName: config.emailFromName || '',
                emailFromAddress: config.emailFromAddress || '',
                emailReplyTo: config.emailReplyTo || '',
                emailSubjectPrefix: config.emailSubjectPrefix || '',
                emailWebhookUrl: config.emailWebhookUrl || '',
                emailApiKey: '',
                clearEmailApiKey: false,
                whatsappEnabled: Boolean(config.whatsappEnabled),
                whatsappMode: (config.whatsappMode || 'NONE') as FormState['whatsappMode'],
                whatsappBusinessPhone: config.whatsappBusinessPhone || '',
                whatsappPhoneNumberId: config.whatsappPhoneNumberId || '',
                whatsappWebhookUrl: config.whatsappWebhookUrl || '',
                whatsappDefaultCountryCode: config.whatsappDefaultCountryCode || '91',
                whatsappToken: '',
                clearWhatsappToken: false,
            });
        } catch (err: any) {
            setError(err?.message || 'Failed to load messaging config');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void loadConfig();
    }, [tenantId, token, canManage]);

    const handleSave = async () => {
        if (!tenantId || !token || !canManage) return;

        setSaving(true);
        setError('');
        setMessage('');
        try {
            const body: any = {
                emailEnabled: form.emailEnabled,
                emailMode: form.emailMode,
                emailFromName: form.emailFromName || undefined,
                emailFromAddress: form.emailFromAddress || undefined,
                emailReplyTo: form.emailReplyTo || undefined,
                emailSubjectPrefix: form.emailSubjectPrefix || undefined,
                emailWebhookUrl: form.emailWebhookUrl || undefined,
                clearEmailApiKey: form.clearEmailApiKey,
                whatsappEnabled: form.whatsappEnabled,
                whatsappMode: form.whatsappMode,
                whatsappBusinessPhone: form.whatsappBusinessPhone || undefined,
                whatsappPhoneNumberId: form.whatsappPhoneNumberId || undefined,
                whatsappWebhookUrl: form.whatsappWebhookUrl || undefined,
                whatsappDefaultCountryCode: form.whatsappDefaultCountryCode || '91',
                clearWhatsappToken: form.clearWhatsappToken,
            };

            if (form.emailApiKey.trim()) {
                body.emailApiKey = form.emailApiKey.trim();
            }
            if (form.whatsappToken.trim()) {
                body.whatsappToken = form.whatsappToken.trim();
            }

            const res = await fetch(`${API_URL}/tenants/${tenantId}/messaging-config`, {
                method: 'PUT',
                headers: authHeaders(true),
                body: JSON.stringify(body),
            });
            const payload = await res.json().catch(() => ({}));
            if (!res.ok) {
                const msg = Array.isArray(payload?.message)
                    ? payload.message.join(', ')
                    : payload?.message || 'Failed to save messaging config';
                throw new Error(msg);
            }

            setMessage('Messaging configuration saved successfully.');
            setForm((prev) => ({
                ...prev,
                emailApiKey: '',
                whatsappToken: '',
                clearEmailApiKey: false,
                clearWhatsappToken: false,
            }));
            await loadConfig();
        } catch (err: any) {
            setError(err?.message || 'Failed to save messaging config');
        } finally {
            setSaving(false);
        }
    };

    if (!tenantId) {
        return (
            <section>
                <h2 className="text-sm font-bold uppercase mb-3 ml-1" style={{ color: 'var(--text-muted)' }}>
                    Invoice Sharing Channels
                </h2>
                <GlassCard variant="fresh">
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        Tenant context not found. Please login again.
                    </p>
                </GlassCard>
            </section>
        );
    }

    return (
        <section>
            <h2 className="text-sm font-bold uppercase mb-3 ml-1" style={{ color: 'var(--text-muted)' }}>
                Invoice Sharing Channels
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
                        Configure channel providers once. Use <span className="font-semibold">Save Sharing Config</span> to apply changes.
                    </div>

                    {(error || message) && (
                        <div
                            className={`rounded-lg border px-3 py-2 text-sm ${error
                                ? 'border-red-500/30 bg-red-500/10 text-red-500'
                                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600'
                                }`}
                        >
                            {error || message}
                        </div>
                    )}

                    {!canManage && (
                        <p className="text-xs text-amber-500">
                            Only tenant admin (or platform admin/sales) can manage sharing credentials.
                        </p>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="rounded-lg border p-3" style={{ borderColor: 'var(--glass-border)' }}>
                            <p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Email Status</p>
                            <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                                {form.emailEnabled && form.emailMode !== 'NONE' ? 'Enabled' : 'Disabled'}
                            </p>
                            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                                Mode: {form.emailMode}
                            </p>
                            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                API key: {hasEmailApiKey ? 'Saved' : 'Not saved'}
                            </p>
                        </div>
                        <div className="rounded-lg border p-3" style={{ borderColor: 'var(--glass-border)' }}>
                            <p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>WhatsApp Status</p>
                            <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                                {form.whatsappEnabled && form.whatsappMode !== 'NONE' ? 'Enabled' : 'Disabled'}
                            </p>
                            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                                Mode: {form.whatsappMode}
                            </p>
                            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                Token: {hasWhatsappToken ? 'Saved' : 'Not saved'}
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <div className="rounded-lg border p-4 space-y-3" style={{ borderColor: 'var(--glass-border)' }}>
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                                    Email Channel
                                </h3>
                                <label className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                                    <input
                                        type="checkbox"
                                        className="mr-2"
                                        checked={form.emailEnabled}
                                        disabled={!canManage}
                                        onChange={(e) => setForm((prev) => ({ ...prev, emailEnabled: e.target.checked }))}
                                    />
                                    Enabled
                                </label>
                            </div>

                            <div>
                                <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                    Provider Mode
                                </label>
                                <select
                                    value={form.emailMode}
                                    disabled={!canManage}
                                    onChange={(e) => setForm((prev) => ({ ...prev, emailMode: e.target.value as FormState['emailMode'] }))}
                                    className={INPUT_CLASS}
                                    style={INPUT_STYLE}
                                >
                                    <option value="NONE">Disabled</option>
                                    <option value="RESEND">Resend API</option>
                                    <option value="WEBHOOK">Webhook</option>
                                </select>
                            </div>

                            {form.emailMode !== 'NONE' && (
                                <>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                        <div>
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                From Name
                                            </label>
                                            <input
                                                value={form.emailFromName}
                                                disabled={!canManage}
                                                onChange={(e) => setForm((prev) => ({ ...prev, emailFromName: e.target.value }))}
                                                placeholder="VM Billing"
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                From Email
                                            </label>
                                            <input
                                                value={form.emailFromAddress}
                                                disabled={!canManage}
                                                onChange={(e) => setForm((prev) => ({ ...prev, emailFromAddress: e.target.value }))}
                                                placeholder="billing@company.com"
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                        <div>
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                Reply-To
                                            </label>
                                            <input
                                                value={form.emailReplyTo}
                                                disabled={!canManage}
                                                onChange={(e) => setForm((prev) => ({ ...prev, emailReplyTo: e.target.value }))}
                                                placeholder="support@company.com"
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                Subject Prefix
                                            </label>
                                            <input
                                                value={form.emailSubjectPrefix}
                                                disabled={!canManage}
                                                onChange={(e) => setForm((prev) => ({ ...prev, emailSubjectPrefix: e.target.value }))}
                                                placeholder="[VM Billing]"
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            />
                                        </div>
                                    </div>
                                </>
                            )}

                            {form.emailMode === 'WEBHOOK' && (
                                <div>
                                    <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                        Webhook URL
                                    </label>
                                    <input
                                        value={form.emailWebhookUrl}
                                        disabled={!canManage}
                                        onChange={(e) => setForm((prev) => ({ ...prev, emailWebhookUrl: e.target.value }))}
                                        placeholder="https://your-domain.com/email-hook"
                                        className={INPUT_CLASS}
                                        style={INPUT_STYLE}
                                    />
                                </div>
                            )}

                            {form.emailMode === 'RESEND' && (
                                <>
                                    <div>
                                        <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                            Resend API Key
                                        </label>
                                        <input
                                            type="password"
                                            value={form.emailApiKey}
                                            disabled={!canManage}
                                            onChange={(e) => setForm((prev) => ({ ...prev, emailApiKey: e.target.value }))}
                                            placeholder={hasEmailApiKey ? 'API key exists. Enter only to rotate.' : 'Enter Resend API key'}
                                            className={INPUT_CLASS}
                                            style={INPUT_STYLE}
                                        />
                                    </div>
                                    <label className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                                        <input
                                            type="checkbox"
                                            className="mr-2"
                                            checked={form.clearEmailApiKey}
                                            disabled={!canManage}
                                            onChange={(e) => setForm((prev) => ({ ...prev, clearEmailApiKey: e.target.checked }))}
                                        />
                                        Remove saved email API key
                                    </label>
                                </>
                            )}
                        </div>

                        <div className="rounded-lg border p-4 space-y-3" style={{ borderColor: 'var(--glass-border)' }}>
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                                    WhatsApp Channel
                                </h3>
                                <label className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                                    <input
                                        type="checkbox"
                                        className="mr-2"
                                        checked={form.whatsappEnabled}
                                        disabled={!canManage}
                                        onChange={(e) => setForm((prev) => ({ ...prev, whatsappEnabled: e.target.checked }))}
                                    />
                                    Enabled
                                </label>
                            </div>

                            <div>
                                <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                    Provider Mode
                                </label>
                                <select
                                    value={form.whatsappMode}
                                    disabled={!canManage}
                                    onChange={(e) => setForm((prev) => ({ ...prev, whatsappMode: e.target.value as FormState['whatsappMode'] }))}
                                    className={INPUT_CLASS}
                                    style={INPUT_STYLE}
                                >
                                    <option value="NONE">Disabled</option>
                                    <option value="META">WhatsApp Cloud API</option>
                                    <option value="WEBHOOK">Webhook</option>
                                </select>
                            </div>

                            {form.whatsappMode === 'META' && (
                                <>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                        <div>
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                Business Phone
                                            </label>
                                            <input
                                                value={form.whatsappBusinessPhone}
                                                disabled={!canManage}
                                                onChange={(e) => setForm((prev) => ({ ...prev, whatsappBusinessPhone: e.target.value.replace(/\D/g, '') }))}
                                                placeholder="Digits only"
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                Phone Number ID
                                            </label>
                                            <input
                                                value={form.whatsappPhoneNumberId}
                                                disabled={!canManage}
                                                onChange={(e) => setForm((prev) => ({ ...prev, whatsappPhoneNumberId: e.target.value }))}
                                                placeholder="Meta phone number ID"
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                        <div>
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                Default Country Code
                                            </label>
                                            <input
                                                value={form.whatsappDefaultCountryCode}
                                                disabled={!canManage}
                                                onChange={(e) => setForm((prev) => ({ ...prev, whatsappDefaultCountryCode: e.target.value.replace(/\D/g, '') }))}
                                                placeholder="91"
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                                WhatsApp Token
                                            </label>
                                            <input
                                                type="password"
                                                value={form.whatsappToken}
                                                disabled={!canManage}
                                                onChange={(e) => setForm((prev) => ({ ...prev, whatsappToken: e.target.value }))}
                                                placeholder={hasWhatsappToken ? 'Token exists. Enter only to rotate.' : 'Enter WhatsApp API token'}
                                                className={INPUT_CLASS}
                                                style={INPUT_STYLE}
                                            />
                                        </div>
                                    </div>

                                    <label className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                                        <input
                                            type="checkbox"
                                            className="mr-2"
                                            checked={form.clearWhatsappToken}
                                            disabled={!canManage}
                                            onChange={(e) => setForm((prev) => ({ ...prev, clearWhatsappToken: e.target.checked }))}
                                        />
                                        Remove saved WhatsApp token
                                    </label>
                                </>
                            )}

                            {form.whatsappMode === 'WEBHOOK' && (
                                <div>
                                    <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>
                                        Webhook URL
                                    </label>
                                    <input
                                        value={form.whatsappWebhookUrl}
                                        disabled={!canManage}
                                        onChange={(e) => setForm((prev) => ({ ...prev, whatsappWebhookUrl: e.target.value }))}
                                        placeholder="https://your-domain.com/whatsapp-hook"
                                        className={INPUT_CLASS}
                                        style={INPUT_STYLE}
                                    />
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center justify-end gap-2">
                        <Button variant="ghost" onClick={loadConfig} disabled={loading || saving}>
                            Refresh
                        </Button>
                        <Button variant="fresh" onClick={handleSave} disabled={!canManage || loading || saving}>
                            {saving ? 'Saving...' : 'Save Sharing Config'}
                        </Button>
                    </div>
                </div>
            </GlassCard>
        </section>
    );
}
