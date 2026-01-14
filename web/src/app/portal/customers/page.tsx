'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { useState } from 'react';
import { useCustomers } from '@/context/CustomerContext';

export default function CustomersPage() {
    const { customers, addCustomer, deleteCustomer } = useCustomers();
    const [search, setSearch] = useState('');
    const [showModal, setShowModal] = useState(false);

    // Form State
    const [formData, setFormData] = useState({
        name: '', phone: '', email: '', address: '', gstin: ''
    });

    const handleExport = () => {
        const headers = ["Name", "Phone", "Email", "Address", "GSTIN"];

        // Helper to escape CSV fields (wrap in quotes if contains comma)
        const escapeCsv = (str: string) => {
            if (!str) return '';
            const val = String(str);
            if (val.includes(',') || val.includes('"') || val.includes('\n')) {
                return `"${val.replace(/"/g, '""')}"`;
            }
            return val;
        };

        const rows = customers.map(c => [
            escapeCsv(c.name),
            escapeCsv(c.phone),
            escapeCsv(c.email || ''),
            escapeCsv(c.address || ''),
            escapeCsv(c.gstin || '')
        ]);

        const csvContent = "data:text/csv;charset=utf-8,"
            + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "customers.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleSave = () => {
        const name = formData.name.trim();
        const phone = formData.phone.trim();
        const email = formData.email.trim();
        const gstin = formData.gstin.trim().toUpperCase();

        if (!name) {
            alert("Customer Name is required");
            return;
        }

        // Phone Validation (must be 10 digits)
        if (phone && !/^\d{10}$/.test(phone)) {
            alert("Phone number must be exactly 10 digits");
            return;
        }

        // Email Validation
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            alert("Invalid Email Address");
            return;
        }

        // GST Validation (Regex for India GSTIN)
        // Format: 22AAAAA0000A1Z5
        const gstRegex = /^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
        if (gstin && !gstRegex.test(gstin)) {
            alert("Invalid GSTIN Format. Example: 22AAAAA0000A1Z5");
            return;
        }

        // Capitalize Name
        const formattedName = name.replace(/^\w/, (c) => c.toUpperCase());

        addCustomer({
            name: boundaryName(formattedName), // Helper or just use formattedName
            phone,
            email,
            address: formData.address,
            gstin
        });

        setShowModal(false);
        setFormData({ name: '', phone: '', email: '', address: '', gstin: '' });
    };

    const boundaryName = (n: string) => n; // Just a placeholder if needed, simply use formattedName

    const filtered = customers.filter(c => c.name.toLowerCase().includes(search.toLowerCase()) || c.phone.includes(search));

    return (
        <div className="flex flex-col h-[calc(100vh-100px)]">
            {/* ... Header ... */}
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Customers</h1>
                    <p className="text-sm text-gray-500">Manage your client database</p>
                </div>
                <div className="flex gap-3">
                    <Button variant="fresh" className="bg-emerald-100 text-emerald-800 hover:bg-emerald-200 border-transparent" onClick={handleExport}>⬆ Export CSV</Button>
                    <input
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        placeholder="Search customers..."
                        className="bg-white border border-gray-200 rounded-lg px-4 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <Button variant="fresh" onClick={() => setShowModal(true)}>+ Add Customer</Button>
                </div>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filtered.map(c => (
                        <GlassCard key={c.id} variant="fresh" className="p-4 flex flex-col gap-2 relative group hover:border-emerald-300 transition-colors">
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    if (confirm(`Delete customer ${c.name}?`)) deleteCustomer(c.id);
                                }}
                                className="absolute top-2 right-2 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity z-10 p-1"
                                title="Delete Customer"
                            >
                                🗑
                            </button>
                            {/* ... Card Content ... */}
                            <div className="flex justify-between items-start">
                                <h3 className="font-bold text-gray-800 text-lg">{c.name}</h3>
                                {c.gstin ? (
                                    <span className="text-[10px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded font-bold">GST</span>
                                ) : (
                                    <span className="text-[10px] bg-gray-100 text-gray-500 px-2 py-0.5 rounded">CONSUMER</span>
                                )}
                            </div>
                            <div className="text-sm text-gray-600">
                                <div className="flex items-center gap-2">
                                    <span>📞</span> {c.phone || "N/A"}
                                </div>
                                {c.email && (
                                    <div className="flex items-center gap-2 text-xs">
                                        <span>📧</span> {c.email}
                                    </div>
                                )}
                            </div>
                            <div className="mt-2 text-xs text-gray-500 border-t border-gray-100 pt-2 line-clamp-2">
                                {c.address || "No address provided"}
                            </div>
                            {c.gstin && (
                                <div className="text-[10px] font-mono text-gray-400 mt-1">
                                    GSTIN: {c.gstin}
                                </div>
                            )}
                        </GlassCard>
                    ))}
                    {filtered.length === 0 && <div className="text-gray-400 text-center col-span-full py-10">No customers found</div>}
                </div>
            </div>

            {/* Modal */}
            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-fade-in">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                            <h2 className="font-bold text-lg text-gray-800">Add New Customer</h2>
                            <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-red-500">✕</button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Customer Name *</label>
                                <input
                                    autoFocus
                                    className="w-full bg-gray-50 border border-gray-200 rounded px-3 py-2 outline-none focus:border-emerald-500"
                                    value={formData.name}
                                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                                    placeholder="e.g. Reliance Fresh"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Phone</label>
                                    <input
                                        className="w-full bg-gray-50 border border-gray-200 rounded px-3 py-2 outline-none focus:border-emerald-500"
                                        value={formData.phone}
                                        onChange={e => {
                                            const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                                            setFormData({ ...formData, phone: val });
                                        }}
                                        placeholder="10 Digits"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Email</label>
                                    <input
                                        className="w-full bg-gray-50 border border-gray-200 rounded px-3 py-2 outline-none focus:border-emerald-500"
                                        value={formData.email}
                                        onChange={e => setFormData({ ...formData, email: e.target.value })}
                                        placeholder="user@example.com"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Billing Address</label>
                                <textarea
                                    className="w-full bg-gray-50 border border-gray-200 rounded px-3 py-2 outline-none focus:border-emerald-500 h-20"
                                    value={formData.address}
                                    onChange={e => setFormData({ ...formData, address: e.target.value })}
                                    placeholder="Full street address..."
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">GSTIN (Optional)</label>
                                <input
                                    className="w-full bg-gray-50 border border-gray-200 rounded px-3 py-2 outline-none focus:border-emerald-500 uppercase"
                                    value={formData.gstin}
                                    onChange={e => {
                                        const val = e.target.value.toUpperCase().slice(0, 15);
                                        setFormData({ ...formData, gstin: val });
                                    }}
                                    placeholder="33AAAAA0000A1Z5"
                                />
                            </div>
                        </div>
                        <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex justify-end gap-3">
                            <button onClick={() => setShowModal(false)} className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-200 rounded">Cancel</button>
                            <Button variant="fresh" onClick={handleSave}>Save Customer</Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
