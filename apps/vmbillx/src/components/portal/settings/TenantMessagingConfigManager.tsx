'use client';

import { useEffect, useMemo, useState } from 'react';
import { getAuthClaimsFromStorage, getAuthTenantIdFromStorage, getTokenFromStorage } from '@/lib/auth/token';
import { Mail, MessageSquare, Send, Settings2, Lock, Loader2, CheckCircle2 } from 'lucide-react';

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

const INPUT_CLASS = 'w-full h-8 rounded-md border border-gray-200 bg-white px-3 text-[12px] text-gray-900 placeholder-gray-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600/10 disabled:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed transition-all';
const SELECT_CLASS = 'w-full h-8 rounded-md border border-gray-200 bg-white px-2.5 text-[12px] text-gray-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600/10 disabled:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed transition-all';
const LABEL_CLASS = 'block mb-1 text-[11px] font-medium text-gray-700';
const SECTION_CARD_CLASS = 'bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden';
const SECTION_BODY_CLASS = 'p-5 space-y-4';

export function TenantMessagingConfigManager() {
    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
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
        const storedToken = getTokenFromStorage() || '';
        const claims = getAuthClaimsFromStorage();
        setTenantId(getAuthTenantIdFromStorage() || '');
        setRole(String(claims?.role || ''));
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

            setMessage('Saved successfully');
            setForm((prev) => ({
                ...prev,
                emailApiKey: '',
                whatsappToken: '',
                clearEmailApiKey: false,
                clearWhatsappToken: false,
            }));
            await loadConfig();
            setTimeout(() => setMessage(''), 3000);
        } catch (err: any) {
            setError(err?.message || 'Failed to save messaging config');
        } finally {
            setSaving(false);
        }
    };

    if (!tenantId) return null;

    return (
        <div className="space-y-6">
            {!canManage && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] font-medium text-amber-800 flex items-center gap-2">
                    <Lock size={16} /> Only authorized personnel can modify transmission credentials.
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-4 rounded-lg border border-gray-200 bg-gray-50 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded border flex items-center justify-center ${form.emailEnabled && form.emailMode !== 'NONE' ? 'bg-blue-50 border-blue-200 text-blue-600' : 'bg-white border-gray-200 text-gray-400'}`}>
                            <Mail size={18} />
                        </div>
                        <div>
                            <p className="text-[13px] font-semibold text-gray-900">Email Status</p>
                            <p className="text-[12px] text-gray-500 mt-0.5">Mode: {form.emailMode}</p>
                        </div>
                    </div>
                    <div className={`px-2.5 py-1 rounded text-[11px] font-medium ${form.emailEnabled && form.emailMode !== 'NONE' ? 'bg-blue-100 text-blue-700' : 'bg-gray-200 text-gray-600'}`}>
                        {form.emailEnabled && form.emailMode !== 'NONE' ? 'ACTIVE' : 'DISABLED'}
                    </div>
                </div>

                <div className="p-4 rounded-lg border border-gray-200 bg-gray-50 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded border flex items-center justify-center ${form.whatsappEnabled && form.whatsappMode !== 'NONE' ? 'bg-emerald-50 border-emerald-200 text-emerald-600' : 'bg-white border-gray-200 text-gray-400'}`}>
                            <MessageSquare size={18} />
                        </div>
                        <div>
                            <p className="text-[13px] font-semibold text-gray-900">WhatsApp Status</p>
                            <p className="text-[12px] text-gray-500 mt-0.5">Mode: {form.whatsappMode}</p>
                        </div>
                    </div>
                    <div className={`px-2.5 py-1 rounded text-[11px] font-medium ${form.whatsappEnabled && form.whatsappMode !== 'NONE' ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-200 text-gray-600'}`}>
                        {form.whatsappEnabled && form.whatsappMode !== 'NONE' ? 'ACTIVE' : 'DISABLED'}
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Email Channel */}
                <div className={SECTION_CARD_CLASS}>
                    <div className="px-6 py-4 border-b border-gray-100 bg-white flex items-center justify-between">
                        <h3 className="text-[14px] font-semibold text-gray-900 flex items-center gap-2">
                            <Send size={16} className="text-blue-500" /> Email Protocol
                        </h3>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input type="checkbox" className="sr-only peer" checked={form.emailEnabled} disabled={!canManage} onChange={(e) => setForm((prev) => ({ ...prev, emailEnabled: e.target.checked }))} />
                            <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                        </label>
                    </div>

                    <div className={SECTION_BODY_CLASS}>
                        <div>
                            <label className={LABEL_CLASS}>Provider Identification</label>
                            <select value={form.emailMode} disabled={!canManage} onChange={(e) => setForm((prev) => ({ ...prev, emailMode: e.target.value as FormState['emailMode'] }))} className={SELECT_CLASS}>
                                <option value="NONE">Transmission Disabled</option>
                                <option value="RESEND">Resend API Pipeline</option>
                                <option value="WEBHOOK">Custom Webhook Logic</option>
                            </select>
                        </div>

                        {form.emailMode !== 'NONE' && (
                            <div className="grid grid-cols-1 gap-4 pt-2">
                                <div>
                                    <label className={LABEL_CLASS}>Display Name</label>
                                    <input value={form.emailFromName} disabled={!canManage} onChange={(e) => setForm((prev) => ({ ...prev, emailFromName: e.target.value }))} className={INPUT_CLASS} placeholder="Business Name" />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Sender Vector</label>
                                    <input value={form.emailFromAddress} disabled={!canManage} onChange={(e) => setForm((prev) => ({ ...prev, emailFromAddress: e.target.value }))} className={INPUT_CLASS} placeholder="billing@domain.com" />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Reply-To Tunnel</label>
                                    <input value={form.emailReplyTo} disabled={!canManage} onChange={(e) => setForm((prev) => ({ ...prev, emailReplyTo: e.target.value }))} className={INPUT_CLASS} placeholder="support@domain.com" />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Subject Pattern</label>
                                    <input value={form.emailSubjectPrefix} disabled={!canManage} onChange={(e) => setForm((prev) => ({ ...prev, emailSubjectPrefix: e.target.value }))} className={INPUT_CLASS} placeholder="[Prefix]" />
                                </div>
                            </div>
                        )}

                        {form.emailMode === 'WEBHOOK' && (
                            <div className="pt-2">
                                <label className={LABEL_CLASS}>Interrogation Endpoint</label>
                                <input value={form.emailWebhookUrl} disabled={!canManage} onChange={(e) => setForm((prev) => ({ ...prev, emailWebhookUrl: e.target.value }))} className={INPUT_CLASS} placeholder="https://endpoint-url" />
                            </div>
                        )}

                        {form.emailMode === 'RESEND' && (
                            <div className="space-y-4 pt-2">
                                <div>
                                    <label className={LABEL_CLASS}>Resend Infrastructure Key</label>
                                    <div className="relative">
                                        <input type="password" value={form.emailApiKey} disabled={!canManage} onChange={(e) => setForm((prev) => ({ ...prev, emailApiKey: e.target.value }))} className={INPUT_CLASS} placeholder={hasEmailApiKey ? '••••••••••••••••' : 'Enter API Key'} />
                                        {hasEmailApiKey && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-emerald-600 uppercase">Synchronized</span>}
                                    </div>
                                </div>
                                <div className="p-3 rounded bg-red-50 border border-red-100 flex items-center justify-between">
                                    <div>
                                        <p className="text-[12px] font-semibold text-red-900">Purge Credentials</p>
                                        <p className="text-[11px] text-red-700 mt-0.5">Disconnect Resend vector</p>
                                    </div>
                                    <input type="checkbox" checked={form.clearEmailApiKey} disabled={!canManage} onChange={(e) => setForm((prev) => ({ ...prev, clearEmailApiKey: e.target.checked }))} className="w-4 h-4 rounded border-gray-300 text-red-600 focus:ring-red-600" />
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* WhatsApp Channel */}
                <div className={SECTION_CARD_CLASS}>
                    <div className="px-6 py-4 border-b border-gray-100 bg-white flex items-center justify-between">
                        <h3 className="text-[14px] font-semibold text-gray-900 flex items-center gap-2">
                            <Settings2 size={16} className="text-emerald-500" /> WhatsApp Protocol
                        </h3>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input type="checkbox" className="sr-only peer" checked={form.whatsappEnabled} disabled={!canManage} onChange={(e) => setForm((prev) => ({ ...prev, whatsappEnabled: e.target.checked }))} />
                            <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
                        </label>
                    </div>

                    <div className={SECTION_BODY_CLASS}>
                        <div>
                            <label className={LABEL_CLASS}>Transmission Mode</label>
                            <select value={form.whatsappMode} disabled={!canManage} onChange={(e) => setForm((prev) => ({ ...prev, whatsappMode: e.target.value as FormState['whatsappMode'] }))} className={SELECT_CLASS}>
                                <option value="NONE">Transmission Disabled</option>
                                <option value="META">WhatsApp Official Cloud</option>
                                <option value="WEBHOOK">Custom Webhook Protocol</option>
                            </select>
                        </div>

                        {form.whatsappMode === 'META' && (
                            <div className="space-y-4 pt-2">
                                <div className="grid grid-cols-1 gap-4">
                                    <div>
                                        <label className={LABEL_CLASS}>Business Identifier</label>
                                        <input value={form.whatsappBusinessPhone} disabled={!canManage} onChange={(e) => setForm((prev) => ({ ...prev, whatsappBusinessPhone: e.target.value.replace(/\D/g, '') }))} className={INPUT_CLASS} placeholder="Phone Number" />
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Instance ID</label>
                                        <input value={form.whatsappPhoneNumberId} disabled={!canManage} onChange={(e) => setForm((prev) => ({ ...prev, whatsappPhoneNumberId: e.target.value }))} className={INPUT_CLASS} placeholder="Meta Phone ID" />
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Geo Prefix</label>
                                        <input value={form.whatsappDefaultCountryCode} disabled={!canManage} onChange={(e) => setForm((prev) => ({ ...prev, whatsappDefaultCountryCode: e.target.value.replace(/\D/g, '') }))} className={INPUT_CLASS} placeholder="91" />
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Cipher Key (Token)</label>
                                        <div className="relative">
                                            <input type="password" value={form.whatsappToken} disabled={!canManage} onChange={(e) => setForm((prev) => ({ ...prev, whatsappToken: e.target.value }))} className={INPUT_CLASS} placeholder={hasWhatsappToken ? '••••••••••••••••' : 'Enter Token'} />
                                            {hasWhatsappToken && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-emerald-600 uppercase">Authorized</span>}
                                        </div>
                                    </div>
                                </div>
                                <div className="p-3 rounded bg-red-50 border border-red-100 flex items-center justify-between">
                                    <div>
                                        <p className="text-[12px] font-semibold text-red-900">Invalidate Token</p>
                                        <p className="text-[11px] text-red-700 mt-0.5">Purge Meta session</p>
                                    </div>
                                    <input type="checkbox" checked={form.clearWhatsappToken} disabled={!canManage} onChange={(e) => setForm((prev) => ({ ...prev, clearWhatsappToken: e.target.checked }))} className="w-4 h-4 rounded border-gray-300 text-red-600 focus:ring-red-600" />
                                </div>
                            </div>
                        )}

                        {form.whatsappMode === 'WEBHOOK' && (
                            <div className="pt-2">
                                <label className={LABEL_CLASS}>Integration Endpoint</label>
                                <input value={form.whatsappWebhookUrl} disabled={!canManage} onChange={(e) => setForm((prev) => ({ ...prev, whatsappWebhookUrl: e.target.value }))} className={INPUT_CLASS} placeholder="https://endpoint-url" />
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between pt-4 border-t border-gray-100 gap-4">
                <div>
                    {error ? (
                        <p className="text-[13px] font-medium text-red-600 flex items-center gap-2">{error}</p>
                    ) : message ? (
                        <p className="text-[13px] font-medium text-green-600 flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> {message}</p>
                    ) : null}
                </div>
                <div className="flex items-center gap-3 w-full sm:w-auto">
                    <button onClick={loadConfig} disabled={loading || saving} className="flex-1 sm:flex-none h-9 px-4 bg-white border border-gray-300 text-gray-700 text-[13px] font-medium rounded-md hover:bg-gray-50 disabled:opacity-50">
                        Discard
                    </button>
                    <button onClick={handleSave} disabled={!canManage || loading || saving} className="flex-1 sm:flex-none h-9 px-6 bg-blue-600 text-white text-[13px] font-medium rounded-md hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2">
                        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null} {saving ? 'Saving...' : 'Save Changes'}
                    </button>
                </div>
            </div>
        </div>
    );
}
