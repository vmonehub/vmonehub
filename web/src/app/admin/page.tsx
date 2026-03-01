import Link from 'next/link';
import { ArrowRight, Briefcase, Building2, Settings } from 'lucide-react';

export default function AdminDashboard() {
    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-responsive-2xl font-bold admin-section-title" style={{ color: 'var(--primary)' }}>
                    VM Control Center
                </h1>
                <p className="text-responsive-sm admin-section-subtitle">
                    Choose a module to manage platform operations.
                </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
                <Link href="/admin/tenants" className="rounded-xl border p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
                    <Building2 className="mb-3 text-indigo-400" size={22} />
                    <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>Tenants</h2>
                    <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>Manage businesses and subscriptions.</p>
                    <div className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-indigo-400">Open <ArrowRight size={14} /></div>
                </Link>

                <Link href="/admin/sales-execs" className="rounded-xl border p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
                    <Briefcase className="mb-3 text-emerald-400" size={22} />
                    <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>Sales Executives</h2>
                    <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>Track activations, performance, and payouts.</p>
                    <div className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-emerald-400">Open <ArrowRight size={14} /></div>
                </Link>

                <Link href="/admin/settings" className="rounded-xl border p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
                    <Settings className="mb-3 text-cyan-400" size={22} />
                    <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>Settings</h2>
                    <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>Configure platform-level controls and modules.</p>
                    <div className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-cyan-400">Open <ArrowRight size={14} /></div>
                </Link>
            </div>
        </div>
    );
}
