'use client';
import { GlassCard } from '@/components/ui/GlassCard';

export default function SalesDashboardPage() {
    return (
        <div>
            <h1 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400 mb-6">
                Sales Dashboard
            </h1>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <GlassCard variant="cosmos">
                    <p className="text-slate-400 text-sm">Total Onboarded</p>
                    <p className="text-3xl font-bold text-white mt-2">0</p>
                </GlassCard>
                <GlassCard variant="cosmos">
                    <p className="text-slate-400 text-sm">Pending Commissions</p>
                    <p className="text-3xl font-bold text-white mt-2">₹ 0</p>
                </GlassCard>
            </div>
            <div className="mt-8">
                <p className="text-slate-400">Recent Activity will appear here...</p>
            </div>
        </div>
    );
}
