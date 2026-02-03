'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { useState } from 'react';
import { useParams } from 'next/navigation';

export default function TenantDetailPage() {
    const params = useParams();
    const [activeTab, setActiveTab] = useState('overview');

    // Simulated Fetch based on ID
    const tenant = {
        id: params.id,
        name: "Sample Store",
        email: "store@example.com",
        phone: "+91 00000 00000",
        address: "Sample Address",
        plan: "Growth (Monthly)",
        status: "Active",
        modules: {
            inventory: true,
            pos: true,
            whatsapp: true,
            gst: true
        }
    };

    const tabs = [
        { id: 'overview', label: 'Overview' },
        { id: 'settings', label: 'Feature Config' },
        { id: 'users', label: 'Users & Roles' },
        { id: 'billing', label: 'Subscription' }
    ];

    return (
        <div className="pt-14 pl-16 md:pt-0 md:pl-0">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start gap-4 mb-6 md:mb-8">
                <div>
                    <div className="flex flex-wrap items-center gap-3 mb-2">
                        <h1 className="text-responsive-2xl font-bold" style={{ color: 'var(--text-primary)' }}>{tenant.name}</h1>
                        {(() => {
                            let color = 'slate';
                            const status = tenant.status?.toUpperCase();
                            if (status === 'ACTIVE') color = 'emerald';
                            else if (status === 'INACTIVE') color = 'orange';
                            else if (status === 'SUSPENDED') color = 'red';
                            else if (status === 'TRIAL') color = 'blue';

                            return (
                                <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase border bg-${color}-100 text-${color}-700 border-${color}-200 dark:bg-${color}-900/30 dark:text-${color}-400 dark:border-${color}-900`}>
                                    {tenant.status}
                                </span>
                            );
                        })()}
                    </div>
                    <div className="flex flex-wrap gap-2 md:gap-4 text-sm" style={{ color: 'var(--text-secondary)' }}>
                        <span>{tenant.id}</span>
                        <span className="hidden sm:inline">•</span>
                        <span>{tenant.plan}</span>
                        <span className="hidden sm:inline">•</span>
                        <span>{tenant.phone}</span>
                    </div>
                </div>
                <div className="flex gap-2 md:gap-3 w-full sm:w-auto">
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
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <GlassCard variant="cosmos">
                            <div className="text-xs uppercase font-bold" style={{ color: 'var(--text-secondary)' }}>Total Revenue</div>
                            <div className="text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>₹ 14.5L</div>
                        </GlassCard>
                        <GlassCard variant="cosmos">
                            <div className="text-xs uppercase font-bold" style={{ color: 'var(--text-secondary)' }}>Active Invoices</div>
                            <div className="text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>1,204</div>
                        </GlassCard>
                        <GlassCard variant="cosmos">
                            <div className="text-xs uppercase font-bold" style={{ color: 'var(--text-secondary)' }}>Storage Used</div>
                            <div className="text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>450 MB</div>
                        </GlassCard>

                        <GlassCard variant="cosmos" className="md:col-span-2">
                            <h3 className="text-lg font-bold mb-4" style={{ color: 'var(--text-primary)' }}>Activity Log</h3>
                            <div className="space-y-3">
                                <div className="text-sm pb-2 border-b" style={{ color: 'var(--text-secondary)', borderColor: 'var(--card-border)' }}>
                                    <span className="font-mono text-xs mr-2" style={{ color: 'var(--primary)' }}>[10:00 AM]</span>
                                    User created Invoice #INV-1024
                                </div>
                                <div className="text-sm pb-2 border-b" style={{ color: 'var(--text-secondary)', borderColor: 'var(--card-border)' }}>
                                    <span className="font-mono text-xs mr-2" style={{ color: 'var(--primary)' }}>[09:15 AM]</span>
                                    System auto-backup completed
                                </div>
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
                                {Object.entries(tenant.modules).map(([key, enabled]) => (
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
