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
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 md:mb-6 gap-3 pt-14 pl-16 md:pt-0 md:pl-0">
                <h1 className="text-responsive-2xl font-bold" style={{ color: 'var(--primary)' }}>Shop Settings</h1>
                {saved && <span className="text-emerald-600 font-bold animate-fade-in">✓ Changes Saved!</span>}
            </div>

            <div className="space-y-6">
                {/* Business Profile */}
                <section>
                    <h2 className="text-sm font-bold uppercase mb-3 ml-1" style={{ color: 'var(--text-muted)' }}>Business Profile</h2>
                    <GlassCard variant="fresh">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="text-sm font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>Shop Name</label>
                                <input
                                    value={formData.name}
                                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                                    className="w-full border rounded px-3 py-2 focus:border-emerald-500 outline-none"
                                    style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                />
                            </div>
                            <div>
                                <label className="text-sm font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>Phone Number</label>
                                <input
                                    value={formData.phone}
                                    onChange={e => setFormData({ ...formData, phone: e.target.value })}
                                    className="w-full border rounded px-3 py-2 focus:border-emerald-500 outline-none"
                                    style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                />
                            </div>
                            <div className="col-span-2">
                                <label className="text-sm font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>Email Address</label>
                                <input
                                    value={formData.email}
                                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                                    className="w-full border rounded px-3 py-2 focus:border-emerald-500 outline-none"
                                    style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                />
                            </div>
                            <div className="col-span-2">
                                <label className="text-sm font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>Address (Street)</label>
                                <textarea
                                    value={formData.address}
                                    onChange={e => setFormData({ ...formData, address: e.target.value })}
                                    className="w-full border rounded px-3 py-2 focus:border-emerald-500 outline-none h-16"
                                    style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                />
                            </div>
                            <div className="col-span-2">
                                <label className="text-sm font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>City & Pincode</label>
                                <input
                                    value={formData.city}
                                    onChange={e => setFormData({ ...formData, city: e.target.value })}
                                    className="w-full border rounded px-3 py-2 focus:border-emerald-500 outline-none"
                                    style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                />
                            </div>
                        </div>
                    </GlassCard>
                </section>

                {/* GST & Invoice Config */}
                <section>
                    <h2 className="text-sm font-bold uppercase mb-3 ml-1" style={{ color: 'var(--text-muted)' }}>Invoice Configuration</h2>
                    <GlassCard variant="fresh">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="text-sm font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>GSTIN</label>
                                <input
                                    value={formData.gstin}
                                    onChange={e => setFormData({ ...formData, gstin: e.target.value })}
                                    className="w-full border rounded px-3 py-2 focus:border-emerald-500 outline-none"
                                    style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                />
                            </div>
                            <div>
                                <label className="text-sm font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>Print Format</label>
                                <select
                                    value={formData.paperSize}
                                    onChange={e => setFormData({ ...formData, paperSize: e.target.value as 'thermal' | 'a4' | 'a5' })}
                                    className="w-full border rounded px-3 py-2 focus:border-emerald-500 outline-none"
                                    style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                >
                                    <option value="thermal">Thermal (3 inch)</option>
                                    <option value="a4">A4 Invoice</option>
                                    <option value="a5">A5 Invoice</option>
                                </select>
                            </div>
                            <div className="col-span-2">
                                <label className="text-sm font-medium block mb-2" style={{ color: 'var(--text-secondary)' }}>GST Calculation Mode</label>
                                <div className="grid grid-cols-2 gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setFormData({ ...formData, gstMode: 'exclusive' })}
                                        className={`py-3 px-4 rounded-lg border-2 transition-all ${formData.gstMode === 'exclusive' ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-gray-200 bg-white text-gray-600'}`}
                                    >
                                        <div className="font-bold text-sm">Exclusive</div>
                                        <div className="text-xs mt-1 opacity-75">Tax added on top of price</div>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setFormData({ ...formData, gstMode: 'inclusive' })}
                                        className={`py-3 px-4 rounded-lg border-2 transition-all ${formData.gstMode === 'inclusive' ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-gray-200 bg-white text-gray-600'}`}
                                    >
                                        <div className="font-bold text-sm">Inclusive</div>
                                        <div className="text-xs mt-1 opacity-75">Price includes tax</div>
                                    </button>
                                </div>
                                <p className="text-xs mt-2 text-gray-500">
                                    {formData.gstMode === 'exclusive'
                                        ? '📌 Example: ₹100 + 18% GST = ₹118 (Final Price)'
                                        : '📌 Example: ₹118 includes 18% GST → Base: ₹100, Tax: ₹18'}
                                </p>
                            </div>
                        </div>
                    </GlassCard>
                </section>

                {/* Inventory Config */}
                <section>
                    <h2 className="text-sm font-bold uppercase mb-3 ml-1" style={{ color: 'var(--text-muted)' }}>Inventory Configuration</h2>
                    <GlassCard variant="fresh">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="text-sm font-medium block mb-1" style={{ color: 'var(--text-secondary)' }}>Common Low Stock Alert</label>
                                <div className="flex items-center gap-2">
                                    <input
                                        type="number"
                                        value={formData.lowStockThreshold}
                                        onChange={e => setFormData({ ...formData, lowStockThreshold: e.target.value })}
                                        className="w-full border rounded px-3 py-2 focus:border-emerald-500 outline-none"
                                        style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                        placeholder="10"
                                    />
                                    <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>Units</span>
                                </div>
                                <p className="text-[10px] mt-1" style={{ color: 'var(--text-muted)' }}>
                                    Default threshold for all items if not specified individually.
                                </p>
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
