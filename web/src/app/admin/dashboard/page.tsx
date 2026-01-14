import { GlassCard } from '@/components/ui/GlassCard';

export default function AdminDashboard() {
    return (
        <div>
            <header className="mb-8">
                <h1 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400 mb-2">
                    Platform Overview
                </h1>
                <p className="text-slate-400">Welcome back, Super Admin. Here is what is happening today.</p>
            </header>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                <GlassCard variant="cosmos">
                    <div className="text-slate-400 text-sm font-medium mb-1">Total Revenue</div>
                    <div className="text-3xl font-bold text-white">₹ 4.2L</div>
                    <div className="text-emerald-400 text-xs mt-2">↑ 12% vs last month</div>
                </GlassCard>

                <GlassCard variant="cosmos">
                    <div className="text-slate-400 text-sm font-medium mb-1">Active Tenants</div>
                    <div className="text-3xl font-bold text-white">128</div>
                    <div className="text-emerald-400 text-xs mt-2">↑ 4 new today</div>
                </GlassCard>

                <GlassCard variant="cosmos">
                    <div className="text-slate-400 text-sm font-medium mb-1">Pending Commissions</div>
                    <div className="text-3xl font-bold text-white">₹ 24k</div>
                    <div className="text-orange-400 text-xs mt-2">Requires Approval</div>
                </GlassCard>

                <GlassCard variant="cosmos">
                    <div className="text-slate-400 text-sm font-medium mb-1">System Health</div>
                    <div className="text-3xl font-bold text-emerald-400">99.9%</div>
                    <div className="text-slate-500 text-xs mt-2">All systems operational</div>
                </GlassCard>
            </div>

            {/* Recent Activity Placeholder */}
            <GlassCard variant="cosmos" className="h-96">
                <h3 className="text-lg font-semibold mb-6">Recent Tenant Onboardings</h3>
                <div className="space-y-4">
                    {[1, 2, 3].map((i) => (
                        <div key={i} className="flex items-center justify-between p-4 bg-slate-800/50 rounded-lg border border-slate-700">
                            <div className="flex items-center gap-4">
                                <div className="w-10 h-10 rounded-full bg-indigo-900/50 flex items-center justify-center text-indigo-400 font-bold">
                                    TS
                                </div>
                                <div>
                                    <div className="font-medium text-slate-200">Tech Store Chennai</div>
                                    <div className="text-xs text-slate-500">Gold Plan • Onboarded by Rahul</div>
                                </div>
                            </div>
                            <span className="text-xs px-2 py-1 bg-emerald-900/30 text-emerald-400 rounded border border-emerald-900">Active</span>
                        </div>
                    ))}
                </div>
            </GlassCard>
        </div>
    );
}
