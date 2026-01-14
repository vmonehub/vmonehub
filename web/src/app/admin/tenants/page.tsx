'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { GlassTable } from '@/components/ui/GlassTable';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function TenantsPage() {
    const router = useRouter();
    const [search, setSearch] = useState('');

    // Mock Tenant Data
    const data = [
        { id: 't001', name: "Krishna Provision Store", type: "Retail", plan: "Growth", status: "Active", revenue: "₹ 1.25L", joined: "Jan 2026" },
        { id: 't002', name: "Apollo Pharmacy (Anna Nagar)", type: "Pharmacy", plan: "Enterprise", status: "Active", revenue: "₹ 5.40L", joined: "Dec 2025" },
        { id: 't003', name: "Tasty Bites Cafe", type: "Restaurant", plan: "Starter", status: "Past Due", revenue: "₹ 45k", joined: "Jan 2026" },
        { id: 't004', name: "Urban Trends Boutique", type: "Retail", plan: "Growth", status: "Trial", revenue: "₹ 0", joined: "Feb 2026" },
    ].filter(t => t.name.toLowerCase().includes(search.toLowerCase()));

    const columns = [
        { header: "Business Name", accessorKey: "name" as const, render: (row: any) => <div className="font-bold text-white">{row.name}</div> },
        { header: "Type", accessorKey: "type" as const },
        { header: "Plan", accessorKey: "plan" as const, render: (row: any) => <span className="text-indigo-300">{row.plan}</span> },
        {
            header: "Status",
            render: (row: any) => {
                const color = row.status === 'Active' ? 'emerald' : row.status === 'Trial' ? 'blue' : 'orange';
                return (
                    <span className={`px-2 py-1 rounded text-xs border bg-${color}-900/30 text-${color}-400 border-${color}-900`}>
                        {row.status}
                    </span>
                );
            }
        },
        { header: "Total Revenue", accessorKey: "revenue" as const, className: "text-right font-mono" },
        {
            header: "Action",
            render: (row: any) => (
                <Button
                    variant="cosmos"
                    className="py-1 px-3 text-xs h-auto"
                    onClick={() => router.push(`/admin/tenants/${row.id}`)}
                >
                    Manage
                </Button>
            )
        }
    ];

    return (
        <div>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">
                        Tenant Management
                    </h1>
                    <p className="text-slate-400 text-sm">Monitor and configure all registered businesses.</p>
                </div>
                <Button variant="cosmos">+ Onboard Tenant</Button>
            </div>

            <GlassCard variant="cosmos" className="mb-6">
                <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">🔍</span>
                    <input
                        placeholder="Search business name, ID, or phone..."
                        className="w-full bg-slate-900/50 border border-slate-700 rounded pl-10 pr-4 py-3 text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
            </GlassCard>

            <GlassCard variant="cosmos">
                <GlassTable columns={columns} data={data} variant="cosmos" />
            </GlassCard>
        </div>
    );
}
