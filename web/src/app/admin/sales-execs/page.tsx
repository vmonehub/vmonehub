'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { GlassTable } from '@/components/ui/GlassTable';
import { useState } from 'react';

import { useEffect } from 'react';

export default function SalesExecsPage() {
    const [showModal, setShowModal] = useState(false);
    const [salesExecs, setSalesExecs] = useState<any[]>([]);
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    const fetchExecutives = async () => {
        try {
            const res = await fetch(`${API_URL}/sales/executives`);
            if (res.ok) {
                const data = await res.json();
                setSalesExecs(data.map((item: any) => ({
                    id: item.id,
                    name: item.name,
                    email: item.user?.email || "",
                    status: item.status,
                    sales: 0, // Mock for now
                    revenue: "₹ 0" // Mock for now
                })));
            }
        } catch (e) {
            console.error("Failed to fetch executives");
        }
    };
}
        } catch (e) {
    console.error("Failed to fetch executives");
}
    };

useEffect(() => {
    fetchExecutives();
}, []);

const columns = [
    { header: "Name", accessorKey: "name" as const, render: (row: any) => <div className="font-medium text-white">{row.name}</div> },
    { header: "Email", accessorKey: "email" as const },
    { header: "Total Sales", accessorKey: "sales" as const },
    { header: "Revenue", accessorKey: "revenue" as const, className: "text-right" },
    {
        header: "Status",
        render: (row: any) => (
            <span className={`px-2 py-1 rounded text-xs border ${row.status === 'Active' ? 'bg-emerald-900/30 text-emerald-400 border-emerald-900' : 'bg-red-900/30 text-red-400 border-red-900'}`}>
                {row.status}
            </span>
        )
    },
    {
        header: "Actions",
        render: () => <button className="text-indigo-400 hover:text-white text-xs">Manage</button>
    }
];

const [formData, setFormData] = useState({
    name: '', email: '', phone: '', password: ''
});

const handleCreate = async () => {
    // 1. Validation
    if (!formData.name || !/^[a-zA-Z\s]+$/.test(formData.name)) {
        alert("Name must contain only alphabets");
        return;
    }
    if (!formData.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
        alert("Invalid Email Address");
        return;
    }
    if (!formData.phone || !/^\d{10}$/.test(formData.phone)) {
        alert("Phone number must be exactly 10 digits");
        return;
    }
    if (!formData.password || formData.password.length < 6) {
        alert("Password must be at least 6 characters");
        return;
    }

    // 2. API Call
    try {
        const res = await fetch(`${API_URL}/sales/executive`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(formData)
        });
        if (res.ok) {
            alert("Sales Executive Created Successfully!");
            setShowModal(false);
            setFormData({ name: '', email: '', phone: '', password: '' });
            fetchExecutives(); // Reload list
        } else {
            const err = await res.json();
            alert("Error: " + err.message);
        }
    } catch (e) {
        alert("Failed to connect to server");
    }
};

return (
    <div>
        <div className="flex justify-between items-center mb-6">
            <h1 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">
                Sales Executives
            </h1>
            <Button variant="cosmos" onClick={() => setShowModal(!showModal)}>
                {showModal ? 'Close' : '+ Add Executive'}
            </Button>
        </div>

        {showModal && (
            <GlassCard variant="cosmos" className="mb-8 animate-fade-in border-indigo-500/50">
                <h3 className="text-lg font-bold mb-4">Create Sales Executive Account</h3>
                <form className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <label className="text-xs text-slate-400">Full Name</label>
                            <input
                                value={formData.name}
                                onChange={e => {
                                    const val = e.target.value.replace(/[^a-zA-Z\s]/g, '');
                                    setFormData({ ...formData, name: val });
                                }}
                                placeholder="Ex: Rahul Sharma"
                                className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs text-slate-400">Email Address</label>
                            <input
                                type="email"
                                value={formData.email}
                                onChange={e => setFormData({ ...formData, email: e.target.value })}
                                placeholder="rahul@company.com"
                                className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs text-slate-400">Phone Number</label>
                            <input
                                type="tel"
                                value={formData.phone}
                                onChange={e => {
                                    const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                                    setFormData({ ...formData, phone: val });
                                }}
                                placeholder="9876543210"
                                className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs text-slate-400">Login Password</label>
                            <input
                                type="password"
                                value={formData.password}
                                onChange={e => setFormData({ ...formData, password: e.target.value })}
                                placeholder="•••••••"
                                className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                            />
                        </div>
                    </div>
                    <div className="flex justify-end gap-3 mt-4">
                        <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded hover:bg-white/5 text-slate-300 transition-colors">Cancel</button>
                        <Button variant="cosmos" onClick={(e) => { e.preventDefault(); handleCreate(); }}>Create Account</Button>
                    </div>
                </form>
            </GlassCard>
        )}

        <GlassCard variant="cosmos">
            <GlassTable columns={columns} data={salesExecs} variant="cosmos" />
        </GlassCard>
    </div>
);
}
