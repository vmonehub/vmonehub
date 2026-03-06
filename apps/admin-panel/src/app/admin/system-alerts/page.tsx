'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
    Bell, Plus, Edit2, Trash2, Zap, ZapOff, RefreshCw,
    AlertCircle, AlertTriangle, Info, CheckCircle, Clock, XCircle
} from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

type AlertSeverity = 'info' | 'warning' | 'critical';
type AlertDisplayType = 'banner' | 'popup' | 'both';
type AlertStatus = 'active' | 'scheduled' | 'expired' | 'disabled';

// Admin login saves both 'token' and 'admin_token'. The portal login may
// overwrite the shared 'token' key. Always prefer 'admin_token' so admin
// API calls use the SUPER_ADMIN credential regardless of portal login state.
const getAdminToken = () =>
    typeof window !== 'undefined'
        ? localStorage.getItem('admin_token') || localStorage.getItem('token') || ''
        : '';


interface SystemAlert {
    id: string;
    title: string;
    message: string;
    severity: AlertSeverity;
    displayType: AlertDisplayType;
    forceLogout: boolean;
    countdownMinutes: number | null;
    startTime: string | null;
    endTime: string | null;
    targetProduct: string;
    targetTenants: string[];
    isActive: boolean;
    statusLabel: AlertStatus;
    createdAt: string;
}

const defaultForm = {
    title: '',
    message: '',
    severity: 'info' as AlertSeverity,
    displayType: 'banner' as AlertDisplayType,
    forceLogout: false,
    countdownMinutes: '',
    startTime: '',
    endTime: '',
    targetProduct: 'all',
    targetTenants: '',
};

const severityConfig: Record<AlertSeverity, { icon: React.ReactNode; color: string; bg: string }> = {
    info: { icon: <Info size={14} />, color: 'text-blue-400', bg: 'bg-blue-500/20 border-blue-500/30' },
    warning: { icon: <AlertTriangle size={14} />, color: 'text-amber-400', bg: 'bg-amber-500/20 border-amber-500/30' },
    critical: { icon: <AlertCircle size={14} />, color: 'text-red-400', bg: 'bg-red-500/20 border-red-500/30' },
};

const statusConfig: Record<AlertStatus, { label: string; color: string }> = {
    active: { label: 'Active', color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
    scheduled: { label: 'Scheduled', color: 'bg-blue-500/20 text-blue-400 border-blue-500/30' },
    expired: { label: 'Expired', color: 'bg-slate-500/20 text-slate-400 border-slate-500/30' },
    disabled: { label: 'Disabled', color: 'bg-orange-500/20 text-orange-400 border-orange-500/30' },
};

export default function SystemAlertsPage() {
    const [alerts, setAlerts] = useState<SystemAlert[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('all');
    const [showForm, setShowForm] = useState(false);
    const [editAlert, setEditAlert] = useState<SystemAlert | null>(null);
    const [form, setForm] = useState(defaultForm);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');




    const fetchAlerts = useCallback(async (status?: string) => {
        setLoading(true);
        setError('');
        try {
            const url = status && status !== 'all'
                ? `${API_URL}/admin/system-alerts?status=${status}`
                : `${API_URL}/admin/system-alerts`;
            const res = await fetch(url, { headers: { Authorization: `Bearer ${getAdminToken()}` } });
            if (!res.ok) throw new Error('Failed to load');
            const data = await res.json();
            setAlerts(Array.isArray(data) ? data : []);
        } catch {
            setError('Failed to load system alerts');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void fetchAlerts(activeTab === 'all' ? undefined : activeTab);
    }, [activeTab, fetchAlerts]);

    const openCreate = () => {
        setEditAlert(null);
        setForm(defaultForm);
        setShowForm(true);
    };

    const openEdit = (alert: SystemAlert) => {
        setEditAlert(alert);
        setForm({
            title: alert.title,
            message: alert.message,
            severity: alert.severity,
            displayType: alert.displayType,
            forceLogout: alert.forceLogout,
            countdownMinutes: alert.countdownMinutes?.toString() || '',
            startTime: alert.startTime ? alert.startTime.slice(0, 16) : '',
            endTime: alert.endTime ? alert.endTime.slice(0, 16) : '',
            targetProduct: alert.targetProduct,
            targetTenants: alert.targetTenants.join('\n'),
        });
        setShowForm(true);
    };

    const closeForm = () => {
        setShowForm(false);
        setEditAlert(null);
        setForm(defaultForm);
    };

    const handleSave = async () => {
        if (!form.title.trim() || !form.message.trim()) {
            setError('Title and Message are required.');
            return;
        }
        setSaving(true);
        setError('');
        try {
            const payload = {
                title: form.title.trim(),
                message: form.message.trim(),
                severity: form.severity,
                displayType: form.displayType,
                forceLogout: form.forceLogout,
                countdownMinutes: form.countdownMinutes ? parseInt(form.countdownMinutes) : undefined,
                startTime: form.startTime || undefined,
                endTime: form.endTime || undefined,
                targetProduct: form.targetProduct || 'all',
                targetTenants: form.targetTenants
                    ? form.targetTenants.split(/[\n,]/).map(s => s.trim()).filter(Boolean)
                    : [],
            };
            const isEdit = Boolean(editAlert);
            const url = isEdit
                ? `${API_URL}/admin/system-alerts/${editAlert!.id}`
                : `${API_URL}/admin/system-alerts`;
            const res = await fetch(url, {
                method: isEdit ? 'PUT' : 'POST',
                headers: { Authorization: `Bearer ${getAdminToken()}`, 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            if (!res.ok) throw new Error('Save failed');
            closeForm();
            void fetchAlerts(activeTab === 'all' ? undefined : activeTab);
        } catch {
            setError('Failed to save alert.');
        } finally {
            setSaving(false);
        }
    };

    const doAction = async (id: string, action: 'activate' | 'deactivate' | 'delete') => {
        try {
            const method = action === 'delete' ? 'DELETE' : 'PATCH';
            const url = action === 'delete'
                ? `${API_URL}/admin/system-alerts/${id}`
                : `${API_URL}/admin/system-alerts/${id}/${action}`;
            await fetch(url, { method, headers: { Authorization: `Bearer ${getAdminToken()}` } });
            void fetchAlerts(activeTab === 'all' ? undefined : activeTab);
        } catch {
            // ignore
        }
    };

    const tabCounts = {
        all: alerts.length,
    };

    const tabs = [
        { key: 'all', label: 'All' },
        { key: 'active', label: 'Active' },
        { key: 'scheduled', label: 'Scheduled' },
        { key: 'expired', label: 'Expired' },
        { key: 'disabled', label: 'Disabled' },
    ];

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-500 to-orange-500 flex items-center justify-center text-white shadow-lg">
                        <Bell size={20} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-[var(--text-primary)]">System Alerts</h1>
                        <p className="text-sm text-[var(--text-secondary)]">Broadcast SOS & maintenance alerts to tenants</p>
                    </div>
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={() => void fetchAlerts(activeTab === 'all' ? undefined : activeTab)}
                        className="p-2 rounded-xl bg-[var(--glass-bg)] border border-[var(--card-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                    >
                        <RefreshCw size={16} />
                    </button>
                    <button
                        onClick={openCreate}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-red-600 to-orange-600 text-white font-semibold shadow hover:opacity-90 transition-opacity"
                    >
                        <Plus size={16} />
                        New Alert
                    </button>
                </div>
            </div>

            {/* Error */}
            {error && (
                <div className="p-3 rounded-xl bg-red-500/20 border border-red-500/30 text-red-400 text-sm">{error}</div>
            )}

            {/* Tabs */}
            <div className="flex gap-1 p-1 rounded-xl bg-[var(--bg-secondary)] border border-[var(--card-border)]">
                {tabs.map(t => (
                    <button
                        key={t.key}
                        onClick={() => setActiveTab(t.key)}
                        className={`flex-1 py-2 px-3 rounded-lg text-sm font-semibold transition-all ${activeTab === t.key
                            ? 'bg-[var(--card-bg)] text-[var(--text-primary)] shadow-sm'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                    >
                        {t.label}
                    </button>
                ))}
            </div>

            {/* Alerts List */}
            {loading ? (
                <div className="flex items-center justify-center h-32 text-[var(--text-secondary)]">
                    <RefreshCw size={20} className="animate-spin mr-2" /> Loading...
                </div>
            ) : alerts.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-32 text-[var(--text-muted)]">
                    <Bell size={32} className="mb-2 opacity-30" />
                    <p className="text-sm">No alerts found</p>
                </div>
            ) : (
                <div className="space-y-3">
                    {alerts.map(alert => {
                        const sev = severityConfig[alert.severity] || severityConfig.info;
                        const stat = statusConfig[alert.statusLabel] || statusConfig.disabled;
                        return (
                            <div
                                key={alert.id}
                                className="p-4 rounded-2xl bg-[var(--card-bg)] border border-[var(--card-border)] shadow-sm hover:shadow-md transition-shadow"
                            >
                                <div className="flex items-start justify-between gap-4">
                                    <div className="flex items-start gap-3 min-w-0">
                                        <div className={`mt-0.5 p-1.5 rounded-lg border ${sev.bg} ${sev.color}`}>
                                            {sev.icon}
                                        </div>
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <span className="font-bold text-[var(--text-primary)] text-sm">{alert.title}</span>
                                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${stat.color}`}>
                                                    {stat.label}
                                                </span>
                                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${sev.bg} ${sev.color}`}>
                                                    {alert.severity.toUpperCase()}
                                                </span>
                                                <span className="text-[10px] text-[var(--text-muted)] bg-[var(--bg-secondary)] px-2 py-0.5 rounded-full border border-[var(--card-border)]">
                                                    {alert.displayType}
                                                </span>
                                                {alert.forceLogout && (
                                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 border border-red-500/30">
                                                        Force Logout {alert.countdownMinutes ? `${alert.countdownMinutes}min` : ''}
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2">{alert.message}</p>
                                            <div className="flex items-center gap-3 mt-2 text-[10px] text-[var(--text-muted)]">
                                                <span>Product: <strong className="text-[var(--text-secondary)]">{alert.targetProduct}</strong></span>
                                                <span>Tenants: <strong className="text-[var(--text-secondary)]">{alert.targetTenants.length === 0 ? 'All' : alert.targetTenants.length}</strong></span>
                                                {alert.startTime && <span className="flex items-center gap-1"><Clock size={10} /> {new Date(alert.startTime).toLocaleString('en-IN')}</span>}
                                                {alert.endTime && <span>→ {new Date(alert.endTime).toLocaleString('en-IN')}</span>}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                        {!alert.isActive ? (
                                            <button
                                                onClick={() => void doAction(alert.id, 'activate')}
                                                title="Activate"
                                                className="p-2 rounded-lg text-emerald-400 hover:bg-emerald-500/20 transition-colors"
                                            >
                                                <Zap size={16} />
                                            </button>
                                        ) : (
                                            <button
                                                onClick={() => void doAction(alert.id, 'deactivate')}
                                                title="Deactivate"
                                                className="p-2 rounded-lg text-orange-400 hover:bg-orange-500/20 transition-colors"
                                            >
                                                <ZapOff size={16} />
                                            </button>
                                        )}
                                        <button
                                            onClick={() => openEdit(alert)}
                                            title="Edit"
                                            className="p-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--glass-bg)] transition-colors"
                                        >
                                            <Edit2 size={16} />
                                        </button>
                                        <button
                                            onClick={() => void doAction(alert.id, 'delete')}
                                            title="Delete"
                                            className="p-2 rounded-lg text-red-400 hover:bg-red-500/20 transition-colors"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Create / Edit Modal */}
            {showForm && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="w-full max-w-2xl bg-[var(--card-bg)] border border-[var(--card-border)] rounded-3xl shadow-2xl overflow-y-auto max-h-[90vh]">
                        <div className="p-6 border-b border-[var(--card-border)] flex justify-between items-center">
                            <h2 className="text-lg font-bold text-[var(--text-primary)]">
                                {editAlert ? 'Edit Alert' : 'Create New Alert'}
                            </h2>
                            <button onClick={closeForm} className="p-2 rounded-xl hover:bg-[var(--glass-bg)] transition-colors">
                                <XCircle size={20} className="text-[var(--text-muted)]" />
                            </button>
                        </div>
                        <div className="p-6 space-y-4">
                            {error && <div className="p-3 rounded-xl bg-red-500/20 text-red-400 text-sm">{error}</div>}

                            <FormField label="Title *">
                                <input
                                    className="input-field w-full"
                                    value={form.title}
                                    onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                                    placeholder="e.g. Scheduled Maintenance Tonight"
                                />
                            </FormField>

                            <FormField label="Message *">
                                <textarea
                                    className="input-field w-full h-24 resize-none"
                                    value={form.message}
                                    onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
                                    placeholder="Describe the maintenance or alert..."
                                />
                            </FormField>

                            <div className="grid grid-cols-2 gap-4">
                                <FormField label="Severity">
                                    <select className="input-field w-full" value={form.severity} onChange={e => setForm(f => ({ ...f, severity: e.target.value as AlertSeverity }))}>
                                        <option value="info">Info</option>
                                        <option value="warning">Warning</option>
                                        <option value="critical">Critical</option>
                                    </select>
                                </FormField>
                                <FormField label="Display Type">
                                    <select className="input-field w-full" value={form.displayType} onChange={e => setForm(f => ({ ...f, displayType: e.target.value as AlertDisplayType }))}>
                                        <option value="banner">Banner Only</option>
                                        <option value="popup">Popup Only</option>
                                        <option value="both">Banner + Popup</option>
                                    </select>
                                </FormField>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <FormField label="Start Time (optional)">
                                    <input type="datetime-local" className="input-field w-full" value={form.startTime} onChange={e => setForm(f => ({ ...f, startTime: e.target.value }))} />
                                </FormField>
                                <FormField label="End Time (optional)">
                                    <input type="datetime-local" className="input-field w-full" value={form.endTime} onChange={e => setForm(f => ({ ...f, endTime: e.target.value }))} />
                                </FormField>
                            </div>

                            <FormField label="Target Product">
                                <select className="input-field w-full" value={form.targetProduct} onChange={e => setForm(f => ({ ...f, targetProduct: e.target.value }))}>
                                    <option value="all">All Products</option>
                                    <option value="vmbillx">VMBillX</option>
                                    <option value="fleetx">FleetX</option>
                                    <option value="taskx">TaskX</option>
                                </select>
                            </FormField>

                            <FormField label="Target Tenants (leave blank for all, or enter tenant IDs, one per line)">
                                <textarea
                                    className="input-field w-full h-20 resize-none font-mono text-xs"
                                    value={form.targetTenants}
                                    onChange={e => setForm(f => ({ ...f, targetTenants: e.target.value }))}
                                    placeholder="Leave blank to target ALL tenants&#10;Or enter tenant IDs, one per line"
                                />
                            </FormField>

                            {/* Force Logout */}
                            <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 space-y-3">
                                <label className="flex items-center gap-3 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={form.forceLogout}
                                        onChange={e => setForm(f => ({ ...f, forceLogout: e.target.checked }))}
                                        className="w-4 h-4 accent-red-500"
                                    />
                                    <span className="text-sm font-bold text-red-400">Enable Force Logout (Critical only)</span>
                                </label>
                                {form.forceLogout && (
                                    <FormField label="Countdown (minutes)">
                                        <input
                                            type="number"
                                            min={1}
                                            className="input-field w-full"
                                            value={form.countdownMinutes}
                                            onChange={e => setForm(f => ({ ...f, countdownMinutes: e.target.value }))}
                                            placeholder="5"
                                        />
                                    </FormField>
                                )}
                            </div>
                        </div>
                        <div className="p-6 border-t border-[var(--card-border)] flex justify-end gap-3">
                            <button onClick={closeForm} className="px-4 py-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--glass-bg)] transition-colors">
                                Cancel
                            </button>
                            <button
                                onClick={() => void handleSave()}
                                disabled={saving}
                                className="px-6 py-2 rounded-xl bg-gradient-to-r from-red-600 to-orange-600 text-white font-bold shadow hover:opacity-90 transition-opacity disabled:opacity-50"
                            >
                                {saving ? 'Saving...' : editAlert ? 'Update Alert' : 'Create Alert'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function FormField({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">{label}</label>
            {children}
        </div>
    );
}
