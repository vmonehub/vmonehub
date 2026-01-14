'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';

import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function CustomerDashboard() {
    const router = useRouter();

    return (
        <div>
            <header className="flex justify-between items-end mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 to-teal-600 mb-2">
                        Shop Overview
                    </h1>
                    <p className="text-gray-500">Good Morning, Krishna. Ready for business?</p>
                </div>
                <div className="flex gap-3">
                    <Button variant="fresh" onClick={() => router.push('/portal/billing')}>
                        + New Bill
                    </Button>
                </div>
            </header>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                <Link href="/portal/reports" className="block h-full">
                    <GlassCard variant="fresh" className="hover:border-emerald-400 transition-colors cursor-pointer h-full">
                        <div className="text-gray-500 text-sm font-medium mb-1">Total Sales (Today)</div>
                        <div className="text-3xl font-bold text-gray-800">₹ 12,450</div>
                        <div className="text-emerald-600 text-xs mt-2">14 Invoices generated</div>
                    </GlassCard>
                </Link>

                <Link href="/portal/inventory" className="block h-full">
                    <GlassCard variant="fresh" className="hover:border-emerald-400 transition-colors cursor-pointer h-full">
                        <div className="text-gray-500 text-sm font-medium mb-1">Low Stock Items</div>
                        <div className="text-3xl font-bold text-gray-800">3</div>
                        <div className="text-orange-500 text-xs mt-2">Needs Reordering</div>
                    </GlassCard>
                </Link>

                <Link href="/portal/reports" className="block h-full">
                    <GlassCard variant="fresh" className="hover:border-emerald-400 transition-colors cursor-pointer h-full">
                        <div className="text-gray-500 text-sm font-medium mb-1">Monthly Goal</div>
                        <div className="text-3xl font-bold text-gray-800">65%</div>
                        <div className="w-full bg-gray-200 h-1.5 rounded-full mt-2 overflow-hidden">
                            <div className="bg-emerald-500 h-full w-[65%]" />
                        </div>
                    </GlassCard>
                </Link>

                <Link href="/portal/settings" className="block h-full">
                    <GlassCard variant="fresh" className="hover:border-emerald-400 transition-colors cursor-pointer h-full">
                        <div className="text-gray-500 text-sm font-medium mb-1">Subscription</div>
                        <div className="text-lg font-bold text-emerald-700">Premium Plan</div>
                        <div className="text-gray-400 text-xs mt-2">Valid till Mar 2026</div>
                    </GlassCard>
                </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Recent Invoices */}
                <GlassCard variant="fresh" className="lg:col-span-2 min-h-96">
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="text-lg font-semibold text-gray-800">Recent Transactions</h3>
                        <Link href="/portal/reports" className="text-emerald-600 text-sm font-medium cursor-pointer hover:underline">View All</Link>
                    </div>

                    <table className="w-full text-left">
                        <thead>
                            <tr className="text-xs text-gray-400 border-b border-gray-100">
                                <th className="pb-3 font-medium">Invoice #</th>
                                <th className="pb-3 font-medium">Customer</th>
                                <th className="pb-3 font-medium">Items</th>
                                <th className="pb-3 font-medium text-right">Amount</th>
                                <th className="pb-3 font-medium text-right">Status</th>
                            </tr>
                        </thead>
                        <tbody className="text-sm">
                            {[1, 2, 3, 4].map((i) => (
                                <tr key={i} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50 transition-colors">
                                    <td className="py-4 text-gray-600">INV-00{i}</td>
                                    <td className="py-4 font-medium text-gray-800">Walk-in Customer</td>
                                    <td className="py-4 text-gray-500">3 items</td>
                                    <td className="py-4 text-right font-medium">₹ 450.00</td>
                                    <td className="py-4 text-right">
                                        <span className="px-2 py-1 bg-emerald-100 text-emerald-700 rounded text-xs">Paid</span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </GlassCard>

                {/* Quick Actions / Alerts */}
                <GlassCard variant="fresh" className="lg:col-span-1">
                    <h3 className="text-lg font-semibold text-gray-800 mb-6">Quick Actions</h3>
                    <div className="space-y-3">
                        <Link href="/portal/inventory" className="w-full p-3 text-left bg-white border border-gray-100 rounded-lg shadow-sm hover:shadow-md transition-shadow flex items-center gap-3">
                            <span className="p-2 bg-blue-50 text-blue-600 rounded-md">📦</span>
                            <span className="text-sm font-medium text-gray-700">Add Inventory</span>
                        </Link>
                        <Link href="/portal/customers" className="w-full p-3 text-left bg-white border border-gray-100 rounded-lg shadow-sm hover:shadow-md transition-shadow flex items-center gap-3">
                            <span className="p-2 bg-purple-50 text-purple-600 rounded-md">👥</span>
                            <span className="text-sm font-medium text-gray-700">Add Customer</span>
                        </Link>
                        <Link href="/portal/reports" className="w-full p-3 text-left bg-white border border-gray-100 rounded-lg shadow-sm hover:shadow-md transition-shadow flex items-center gap-3">
                            <span className="p-2 bg-orange-50 text-orange-600 rounded-md">🧾</span>
                            <span className="text-sm font-medium text-gray-700">Expense Entry</span>
                        </Link>
                    </div>

                    <h3 className="text-lg font-semibold text-gray-800 mt-8 mb-4">Inventory Alerts</h3>
                    <div className="p-3 bg-red-50 border border-red-100 rounded-lg flex gap-3 items-start">
                        <div className="w-2 h-2 mt-1.5 rounded-full bg-red-500 shrink-0" />
                        <div>
                            <div className="text-sm font-medium text-red-800">Milk (500ml)</div>
                            <div className="text-xs text-red-600">Only 4 units left. Reorder now.</div>
                        </div>
                    </div>
                </GlassCard>
            </div>

        </div>
    );
}
