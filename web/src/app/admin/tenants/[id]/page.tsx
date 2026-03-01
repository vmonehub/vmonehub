'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';

export default function TenantDetailPage() {
    const params = useParams();
    const [activeTab, setActiveTab] = useState('overview');
    const [tenant, setTenant] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [reconcilingPayment, setReconcilingPayment] = useState(false);
    const [actionMessage, setActionMessage] = useState('');
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    useEffect(() => {
        const tenantId = String(params?.id || '');
        if (!tenantId) return;

        const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
        setLoading(true);
        setError('');

        fetch(`${API_URL}/tenants/${tenantId}`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
            .then(async (res) => {
                if (!res.ok) {
                    const raw = await res.text();
                    throw new Error(raw || `HTTP ${res.status}`);
                }
                return res.json();
            })
            .then((data) => setTenant(data))
            .catch(() => {
                setError('Unable to load tenant details.');
                setTenant(null);
            })
            .finally(() => setLoading(false));
    }, [API_URL, params?.id]);

    const tenantModules = useMemo(() => {
        const features = tenant?.subscription?.plan?.features || [];
        if (!Array.isArray(features) || features.length === 0) return [];
        return features.map((f: any) => ({
            key: f?.featureKey || 'feature',
            enabled: Boolean(f?.isEnabled),
        }));
    }, [tenant]);
    const subscription = tenant?.subscription;
    const plan = subscription?.plan;
    const startDate = subscription?.startDate ? new Date(subscription.startDate) : null;
    const endDate = subscription?.endDate ? new Date(subscription.endDate) : null;
    const trialEndDate = tenant?.trialEndDate ? new Date(tenant.trialEndDate) : null;
    const planExpiryDate = endDate || trialEndDate || null;
    const daysRemaining = planExpiryDate
        ? Math.ceil((planExpiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
        : null;
    const businessConfigEntries = tenant?.businessConfig && typeof tenant.businessConfig === 'object'
        ? Object.entries(tenant.businessConfig)
        : [];
    const overrideFeatures = Array.isArray(tenant?.overrides?.overrideFeatures)
        ? tenant.overrides.overrideFeatures
        : [];
    const subscriptionAddOns = Array.isArray(subscription?.addOns) ? subscription.addOns : [];
    const tenantAddOns = Array.isArray(tenant?.tenantAddons) ? tenant.tenantAddons : [];

    const tabs = [
        { id: 'overview', label: 'Overview' },
        { id: 'settings', label: 'Feature Config' },
        { id: 'users', label: 'Users & Roles' },
        { id: 'billing', label: 'Subscription' }
    ];

    const handleReconcilePayment = async () => {
        const tenantId = String(params?.id || tenant?.id || '');
        if (!tenantId) return;
        const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
        if (!token) {
            setActionMessage('Missing admin token. Please login again.');
            return;
        }

        setReconcilingPayment(true);
        setActionMessage('');
        try {
            const res = await fetch(`${API_URL}/sales/tenants/${tenantId}/reconcile-payment-status`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}` },
            });
            const raw = await res.text();
            let payload: any = null;
            try {
                payload = raw ? JSON.parse(raw) : null;
            } catch {
                payload = null;
            }

            if (!res.ok) {
                const msg = payload?.message || raw || `Failed (${res.status})`;
                setActionMessage(`Reconcile failed: ${msg}`);
                return;
            }

            if (payload?.ok) {
                setActionMessage(`Reconciled successfully. Payment status is now ${payload?.paymentStatus || 'updated'}.`);
            } else {
                setActionMessage(payload?.message || 'No matching paid payment found to reconcile.');
            }

            const tenantRes = await fetch(`${API_URL}/tenants/${tenantId}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (tenantRes.ok) {
                const updated = await tenantRes.json();
                setTenant(updated);
            }
        } catch {
            setActionMessage('Reconcile failed due to network/backend error.');
        } finally {
            setReconcilingPayment(false);
        }
    };

    return (
        <div className="pt-14 pl-16 md:pt-0 md:pl-0">
            {loading && (
                <GlassCard variant="cosmos" className="mb-6">
                    <div className="text-sm" style={{ color: 'var(--text-secondary)' }}>Loading tenant details...</div>
                </GlassCard>
            )}
            {error && (
                <GlassCard variant="cosmos" className="mb-6 border border-red-300">
                    <div className="text-sm text-red-500">{error}</div>
                </GlassCard>
            )}
            {actionMessage && (
                <GlassCard variant="cosmos" className="mb-6">
                    <div className="text-sm" style={{ color: actionMessage.toLowerCase().includes('failed') ? '#ef4444' : 'var(--text-primary)' }}>
                        {actionMessage}
                    </div>
                </GlassCard>
            )}

            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start gap-4 mb-6 md:mb-8">
                <div>
                    <div className="flex flex-wrap items-center gap-3 mb-2">
                        <h1 className="text-responsive-2xl font-bold" style={{ color: 'var(--text-primary)' }}>{tenant?.name || 'Tenant'}</h1>
                        {(() => {
                            let color = 'slate';
                            const status = tenant?.status?.toUpperCase();
                            if (status === 'ACTIVE') color = 'emerald';
                            else if (status === 'INACTIVE') color = 'orange';
                            else if (status === 'SUSPENDED') color = 'red';
                            else if (status === 'TRIAL') color = 'blue';

                            return (
                                <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase border bg-${color}-100 text-${color}-700 border-${color}-200 dark:bg-${color}-900/30 dark:text-${color}-400 dark:border-${color}-900`}>
                                    {tenant?.status || 'UNKNOWN'}
                                </span>
                            );
                        })()}
                    </div>
                    <div className="flex flex-wrap gap-2 md:gap-4 text-sm" style={{ color: 'var(--text-secondary)' }}>
                        <span>{tenant?.id || params?.id}</span>
                        <span className="hidden sm:inline">•</span>
                        <span>{tenant?.subscription?.plan?.name || 'No Plan'}</span>
                        <span className="hidden sm:inline">•</span>
                        <span>{tenant?.phone || '-'}</span>
                    </div>
                </div>
                <div className="flex gap-2 md:gap-3 w-full sm:w-auto">
                    <Button
                        variant="cosmos"
                        onClick={handleReconcilePayment}
                        disabled={reconcilingPayment || loading || !tenant}
                        className="flex-1 sm:flex-none tap-target"
                    >
                        {reconcilingPayment ? 'Reconciling...' : 'Reconcile Payment'}
                    </Button>
                    <Button variant="cosmos" className="flex-1 sm:flex-none bg-red-900/20 hover:bg-red-900/40 text-red-400 border-red-900/50 tap-target">Suspend</Button>
                    <Button variant="cosmos" className="flex-1 sm:flex-none tap-target">Login as Tenant</Button>
                </div>
            </div>

            {/* Tabs - Scrollable on mobile */}
            <div className="flex border-b mb-6 overflow-x-auto scroll-wrapper" style={{ borderColor: 'var(--card-border)' }}>
                {tabs.map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-6 py-3 text-sm font-medium transition-colors border-b-2 ${activeTab === tab.id ? 'border-indigo-500' : 'border-transparent hover:text-indigo-400'}`}
                        style={{
                            color: activeTab === tab.id ? 'var(--primary)' : 'var(--text-muted)',
                            borderBottomColor: activeTab === tab.id ? 'var(--primary)' : 'transparent'
                        }}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Content */}
            <div className="animate-fade-in">
                {activeTab === 'overview' && (
                    <div className="grid grid-cols-1 gap-6">
                        <GlassCard variant="cosmos">
                            <h3 className="text-lg font-bold mb-4" style={{ color: 'var(--text-primary)' }}>Tenant Details</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                                <div><span style={{ color: 'var(--text-muted)' }}>Name:</span> <span style={{ color: 'var(--text-primary)' }}>{tenant?.name || '-'}</span></div>
                                <div><span style={{ color: 'var(--text-muted)' }}>Email:</span> <span style={{ color: 'var(--text-primary)' }}>{tenant?.email || '-'}</span></div>
                                <div><span style={{ color: 'var(--text-muted)' }}>Phone:</span> <span style={{ color: 'var(--text-primary)' }}>{tenant?.phone || '-'}</span></div>
                                <div><span style={{ color: 'var(--text-muted)' }}>Business Type:</span> <span style={{ color: 'var(--text-primary)' }}>{tenant?.businessType || '-'}</span></div>
                                <div><span style={{ color: 'var(--text-muted)' }}>Locality:</span> <span style={{ color: 'var(--text-primary)' }}>{tenant?.locality || '-'}</span></div>
                                <div><span style={{ color: 'var(--text-muted)' }}>City:</span> <span style={{ color: 'var(--text-primary)' }}>{tenant?.city || '-'}</span></div>
                                <div><span style={{ color: 'var(--text-muted)' }}>State:</span> <span style={{ color: 'var(--text-primary)' }}>{tenant?.state || '-'}</span></div>
                                <div><span style={{ color: 'var(--text-muted)' }}>GSTIN:</span> <span style={{ color: 'var(--text-primary)' }}>{tenant?.gstin || '-'}</span></div>
                            </div>
                        </GlassCard>

                        <GlassCard variant="cosmos">
                            <h3 className="text-lg font-bold mb-4" style={{ color: 'var(--text-primary)' }}>Subscription & Expiry</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                                <div><span style={{ color: 'var(--text-muted)' }}>Plan:</span> <span style={{ color: 'var(--text-primary)' }}>{plan?.name || 'No Plan'}</span></div>
                                <div><span style={{ color: 'var(--text-muted)' }}>Subscription Status:</span> <span style={{ color: 'var(--text-primary)' }}>{subscription?.status || '-'}</span></div>
                                <div><span style={{ color: 'var(--text-muted)' }}>Payment Status:</span> <span style={{ color: 'var(--text-primary)' }}>{subscription?.paymentStatus || '-'}</span></div>
                                <div><span style={{ color: 'var(--text-muted)' }}>Billing Cycle:</span> <span style={{ color: 'var(--text-primary)' }}>{subscription?.billingCycle || '-'}</span></div>
                                <div><span style={{ color: 'var(--text-muted)' }}>Start Date:</span> <span style={{ color: 'var(--text-primary)' }}>{startDate ? startDate.toLocaleDateString() : '-'}</span></div>
                                <div><span style={{ color: 'var(--text-muted)' }}>Expiry Date:</span> <span style={{ color: 'var(--text-primary)' }}>{planExpiryDate ? planExpiryDate.toLocaleDateString() : '-'}</span></div>
                                <div><span style={{ color: 'var(--text-muted)' }}>Days Remaining:</span> <span style={{ color: daysRemaining !== null && daysRemaining <= 7 ? '#ef4444' : 'var(--text-primary)' }}>{daysRemaining !== null ? `${daysRemaining} day(s)` : '-'}</span></div>
                                <div><span style={{ color: 'var(--text-muted)' }}>Auto Renew:</span> <span style={{ color: 'var(--text-primary)' }}>{subscription?.autoRenew ? 'Enabled' : 'Disabled'}</span></div>
                            </div>
                        </GlassCard>

                        <GlassCard variant="cosmos">
                            <h3 className="text-lg font-bold mb-4" style={{ color: 'var(--text-primary)' }}>Configuration</h3>

                            <div className="mb-4">
                                <h4 className="text-sm font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>Plan Features</h4>
                                {tenantModules.length > 0 ? (
                                    <div className="flex flex-wrap gap-2">
                                        {tenantModules.map(({ key, enabled }) => (
                                            <span
                                                key={key}
                                                className="px-2 py-1 rounded text-xs border"
                                                style={{
                                                    borderColor: enabled ? '#86efac' : '#d1d5db',
                                                    color: enabled ? '#166534' : 'var(--text-muted)',
                                                    backgroundColor: enabled ? '#dcfce7' : 'transparent',
                                                }}
                                            >
                                                {key}
                                            </span>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-sm" style={{ color: 'var(--text-secondary)' }}>No plan features configured.</div>
                                )}
                            </div>

                            <div className="mb-4">
                                <h4 className="text-sm font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>Add-ons</h4>
                                {(subscriptionAddOns.length > 0 || tenantAddOns.length > 0) ? (
                                    <div className="space-y-2 text-sm">
                                        {subscriptionAddOns.map((entry: any) => (
                                            <div key={entry.id} style={{ color: 'var(--text-primary)' }}>
                                                {entry?.addOn?.name || 'Add-on'} (Subscription)
                                            </div>
                                        ))}
                                        {tenantAddOns.map((entry: any) => (
                                            <div key={entry.id} style={{ color: 'var(--text-primary)' }}>
                                                {entry?.addon?.name || 'Add-on'} (Tenant) x{entry?.quantity || 1}
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-sm" style={{ color: 'var(--text-secondary)' }}>No active add-ons.</div>
                                )}
                            </div>

                            <div className="mb-4">
                                <h4 className="text-sm font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>Feature Overrides</h4>
                                {overrideFeatures.length > 0 ? (
                                    <div className="flex flex-wrap gap-2">
                                        {overrideFeatures.map((feature: string) => (
                                            <span
                                                key={feature}
                                                className="px-2 py-1 rounded text-xs border"
                                                style={{ borderColor: '#93c5fd', color: '#1d4ed8', backgroundColor: '#dbeafe' }}
                                            >
                                                {feature}
                                            </span>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-sm" style={{ color: 'var(--text-secondary)' }}>No tenant-specific overrides.</div>
                                )}
                            </div>

                            <div>
                                <h4 className="text-sm font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>Business Config</h4>
                                {businessConfigEntries.length > 0 ? (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                                        {businessConfigEntries.map(([key, value]) => (
                                            <div key={key}>
                                                <span style={{ color: 'var(--text-muted)' }}>{key}:</span>{' '}
                                                <span style={{ color: 'var(--text-primary)' }}>
                                                    {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-sm" style={{ color: 'var(--text-secondary)' }}>No business config data.</div>
                                )}
                            </div>
                        </GlassCard>
                    </div>
                )}

                {activeTab === 'settings' && (
                    <div className="max-w-2xl">
                        <GlassCard variant="cosmos">
                            <h3 className="text-lg font-bold mb-2" style={{ color: 'var(--text-primary)' }}>Module Overrides</h3>
                            <p className="text-sm mb-6" style={{ color: 'var(--text-secondary)' }}>Enable or disable specific features for this tenant, overriding their plan defaults.</p>

                            <div className="space-y-4">
                                {tenantModules.map(({ key, enabled }) => (
                                    <div key={key} className="flex justify-between items-center p-3 border rounded" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
                                        <div>
                                            <div className="font-medium capitalize" style={{ color: 'var(--text-primary)' }}>{key} Module</div>
                                            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Currently {enabled ? 'Active' : 'Disabled'} via Plan</div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>Override:</span>
                                            <select className="border rounded text-xs px-2 py-1 outline-none" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--card-border)', color: 'var(--text-primary)' }}>
                                                <option>Default</option>
                                                <option>Force Enable</option>
                                                <option>Force Disable</option>
                                            </select>
                                        </div>
                                    </div>
                                ))}
                                {tenantModules.length === 0 && (
                                    <div className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                                        No module feature data available for this tenant.
                                    </div>
                                )}
                            </div>

                            <div className="mt-6 pt-6 border-t border-slate-700 flex justify-end">
                                <Button variant="cosmos">Save Configuration</Button>
                            </div>
                        </GlassCard>
                    </div>
                )}
            </div>
        </div>
    );
}
