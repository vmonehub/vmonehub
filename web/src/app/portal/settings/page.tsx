'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { useShop } from '@/context/ShopContext';
import { useState, useEffect } from 'react';

export default function SettingsPage() {
    const { shopDetails, updateShopDetails } = useShop();
    const [formData, setFormData] = useState(shopDetails);
    const [saved, setSaved] = useState(false);

    // Sync with context on load
    useEffect(() => {
        setFormData(shopDetails);
    }, [shopDetails]);

    const handleSave = () => {
        updateShopDetails(formData);
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
    };

    return (
        <div className="max-w-4xl mx-auto">
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-2xl font-bold text-gray-800">Shop Settings</h1>
                {saved && <span className="text-emerald-600 font-bold animate-fade-in">✓ Changes Saved!</span>}
            </div>

            <div className="space-y-6">
                {/* Business Profile */}
                <section>
                    <h2 className="text-sm font-bold text-gray-500 uppercase mb-3 ml-1">Business Profile</h2>
                    <GlassCard variant="fresh">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="text-sm font-medium text-gray-700 block mb-1">Shop Name</label>
                                <input
                                    value={formData.name}
                                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                                    className="w-full bg-gray-50 border border-gray-200 rounded px-3 py-2 focus:border-emerald-500 outline-none"
                                />
                            </div>
                            <div>
                                <label className="text-sm font-medium text-gray-700 block mb-1">Phone Number</label>
                                <input
                                    value={formData.phone}
                                    onChange={e => setFormData({ ...formData, phone: e.target.value })}
                                    className="w-full bg-gray-50 border border-gray-200 rounded px-3 py-2 focus:border-emerald-500 outline-none"
                                />
                            </div>
                            <div className="col-span-2">
                                <label className="text-sm font-medium text-gray-700 block mb-1">Email Address</label>
                                <input
                                    value={formData.email}
                                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                                    className="w-full bg-gray-50 border border-gray-200 rounded px-3 py-2 focus:border-emerald-500 outline-none"
                                />
                            </div>
                            <div className="col-span-2">
                                <label className="text-sm font-medium text-gray-700 block mb-1">Address (Street)</label>
                                <textarea
                                    value={formData.address}
                                    onChange={e => setFormData({ ...formData, address: e.target.value })}
                                    className="w-full bg-gray-50 border border-gray-200 rounded px-3 py-2 focus:border-emerald-500 outline-none h-16"
                                />
                            </div>
                            <div className="col-span-2">
                                <label className="text-sm font-medium text-gray-700 block mb-1">City & Pincode</label>
                                <input
                                    value={formData.city}
                                    onChange={e => setFormData({ ...formData, city: e.target.value })}
                                    className="w-full bg-gray-50 border border-gray-200 rounded px-3 py-2 focus:border-emerald-500 outline-none"
                                />
                            </div>
                        </div>
                    </GlassCard>
                </section>

                {/* GST & Invoice Config */}
                <section>
                    <h2 className="text-sm font-bold text-gray-500 uppercase mb-3 ml-1">Invoice Configuration</h2>
                    <GlassCard variant="fresh">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="text-sm font-medium text-gray-700 block mb-1">GSTIN</label>
                                <input
                                    value={formData.gstin}
                                    onChange={e => setFormData({ ...formData, gstin: e.target.value })}
                                    className="w-full bg-gray-50 border border-gray-200 rounded px-3 py-2 focus:border-emerald-500 outline-none"
                                />
                            </div>
                            <div>
                                <label className="text-sm font-medium text-gray-700 block mb-1">Print Format</label>
                                <select className="w-full bg-gray-50 border border-gray-200 rounded px-3 py-2 focus:border-emerald-500 outline-none">
                                    <option>Thermal (3 inch)</option>
                                    <option>A4 Invoice</option>
                                    <option>A5 Invoice</option>
                                </select>
                            </div>
                        </div>
                    </GlassCard>
                </section>

                <div className="flex justify-end gap-3 pt-4">
                    <Button variant="fresh" onClick={handleSave} className="bg-emerald-600 hover:bg-emerald-700 text-white w-auto px-8">Save Changes</Button>
                </div>
            </div>
        </div>
    );
}
