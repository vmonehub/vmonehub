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
        name: "Krishna Provision Store",
        email: "krishna@store.com",
        phone: "+91 98765 43210",
        address: "T. Nagar, Chennai",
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
        <div>
            {/* Header */}
            <div className="flex justify-between items-start mb-8">
                <div>
                    <div className="flex items-center gap-3 mb-2">
                        <h1 className="text-3xl font-bold text-white">{tenant.name}</h1>
                        <span className="px-2 py-1 bg-emerald-900/30 text-emerald-400 border border-emerald-900 rounded text-xs font-medium">
                            {tenant.status}
                        </span>
                    </div>
                    <div className="text-slate-400 flex gap-4 text-sm">
                        <span>{tenant.id}</span>
                        <span>•</span>
                        <span>{tenant.plan}</span>
                        <span>•</span>
                        <span>{tenant.phone}</span>
                    </div>
                </div>
                <div className="flex gap-3">
                    <Button variant="cosmos" className="bg-red-900/20 hover:bg-red-900/40 text-red-400 border-red-900/50">Suspend Account</Button>
                    <Button variant="cosmos">Login as Tenant</Button>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-slate-700 mb-6">
                {tabs.map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-6 py-3 text-sm font-medium transition-colors border-b-2 ${activeTab === tab.id ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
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
                            <div className="text-slate-400 text-xs uppercase font-bold">Total Revenue</div>
                            <div className="text-2xl font-bold text-white mt-1">₹ 14.5L</div>
                        </GlassCard>
                        <GlassCard variant="cosmos">
                            <div className="text-slate-400 text-xs uppercase font-bold">Active Invoices</div>
                            <div className="text-2xl font-bold text-white mt-1">1,204</div>
                        </GlassCard>
                        <GlassCard variant="cosmos">
                            <div className="text-slate-400 text-xs uppercase font-bold">Storage Used</div>
                            <div className="text-2xl font-bold text-white mt-1">450 MB</div>
                        </GlassCard>

                        <GlassCard variant="cosmos" className="md:col-span-2">
                            <h3 className="text-lg font-bold text-white mb-4">Activity Log</h3>
                            <div className="space-y-3">
                                <div className="text-sm text-slate-300 border-b border-slate-800 pb-2">
                                    <span className="text-indigo-400 font-mono text-xs mr-2">[10:00 AM]</span>
                                    User 'Krishna' created Invoice #INV-1024
                                </div>
                                <div className="text-sm text-slate-300 border-b border-slate-800 pb-2">
                                    <span className="text-indigo-400 font-mono text-xs mr-2">[09:15 AM]</span>
                                    System auto-backup completed
                                </div>
                            </div>
                        </GlassCard>
                    </div>
                )}

                {activeTab === 'settings' && (
                    <div className="max-w-2xl">
                        <GlassCard variant="cosmos">
                            <h3 className="text-lg font-bold text-white mb-2">Module Overrides</h3>
                            <p className="text-slate-400 text-sm mb-6">Enable or disable specific features for this tenant, overriding their plan defaults.</p>

                            <div className="space-y-4">
                                {Object.entries(tenant.modules).map(([key, enabled]) => (
                                    <div key={key} className="flex justify-between items-center p-3 border border-slate-700 rounded bg-slate-800/50">
                                        <div>
                                            <div className="font-medium text-white capitalize">{key} Module</div>
                                            <div className="text-xs text-slate-500">Currently {enabled ? 'Active' : 'Disabled'} via Plan</div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs text-slate-400">Override:</span>
                                            <select className="bg-slate-900 border border-slate-600 rounded text-xs px-2 py-1 text-white outline-none">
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
