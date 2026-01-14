'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { GlassTable } from '@/components/ui/GlassTable';

export default function ReportsPage() {
    const data = [
        { id: 1021, date: "12 Jan, 10:42 AM", customer: "Walk-in", items: 4, total: "₹ 450", payment: "UPI" },
        { id: 1020, date: "12 Jan, 10:15 AM", customer: "Rajesh Kumar", items: 12, total: "₹ 1,240", payment: "Cash" },
        { id: 1019, date: "12 Jan, 09:30 AM", customer: "Walk-in", items: 1, total: "₹ 25", payment: "Cash" },
        { id: 1018, date: "11 Jan, 08:45 PM", customer: "Walk-in", items: 6, total: "₹ 850", payment: "UPI" },
    ];

    const columns = [
        { header: "Invoice #", accessorKey: "id" as const, render: (row: any) => <span className="text-gray-500">INV-{row.id}</span> },
        { header: "Date & Time", accessorKey: "date" as const },
        { header: "Customer", accessorKey: "customer" as const, render: (row: any) => <span className="font-medium text-gray-900">{row.customer}</span> },
        { header: "Items", accessorKey: "items" as const },
        { header: "Payment", accessorKey: "payment" as const },
        { header: "Amount", accessorKey: "total" as const, className: "font-bold text-gray-800 text-right" },
    ];

    return (
        <div>
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-2xl font-bold text-gray-800">Sales Reports</h1>
                <div className="flex gap-2">
                    <select className="bg-white border border-gray-200 rounded px-3 py-2 text-sm outline-none text-gray-700">
                        <option>Today</option>
                        <option>This Week</option>
                        <option>This Month</option>
                    </select>
                    <Button variant="fresh" className="bg-gray-800 text-white">Export CSV</Button>
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <GlassCard variant="fresh" className="border-l-4 border-l-emerald-500">
                    <div className="text-xs text-gray-500 uppercase font-bold tracking-wider">Total Revenue</div>
                    <div className="text-3xl font-bold text-gray-900 mt-1">₹ 2,565</div>
                </GlassCard>
                <GlassCard variant="fresh" className="border-l-4 border-l-blue-500">
                    <div className="text-xs text-gray-500 uppercase font-bold tracking-wider">Transactions</div>
                    <div className="text-3xl font-bold text-gray-900 mt-1">23</div>
                </GlassCard>
                <GlassCard variant="fresh" className="border-l-4 border-l-purple-500">
                    <div className="text-xs text-gray-500 uppercase font-bold tracking-wider">Tax Collected</div>
                    <div className="text-3xl font-bold text-gray-900 mt-1">₹ 128.25</div>
                </GlassCard>
            </div>

            <h3 className="text-lg font-bold text-gray-800 mb-4">Transaction History</h3>
            <GlassCard variant="fresh">
                <GlassTable columns={columns} data={data} variant="fresh" />
            </GlassCard>
        </div>
    );
}
