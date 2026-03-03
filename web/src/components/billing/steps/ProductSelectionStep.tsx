'use client';
import React, { useState, useEffect } from 'react';
import { Product, CartItem } from '../types';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/common/Skeleton';

interface ProductSelectionStepProps {
    cart: CartItem[];
    onAddToCart: (product: Product, gstRate: number) => Promise<void>;
    onNext: () => void;
    onBack: () => void;
}

export function ProductSelectionStep({
    cart,
    onAddToCart,
    onNext,
    onBack
}: ProductSelectionStepProps) {
    const [search, setSearch] = useState('');
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
    const getToken = () => localStorage.getItem('token');

    useEffect(() => {
        fetchProducts();
    }, []);

    const fetchProducts = async () => {
        setLoading(true);
        const token = getToken();
        if (!token) return;
        try {
            const res = await fetch(`${API_URL}/items`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                const mapped = data.map((item: any) => ({
                    id: item.id,
                    name: item.name,
                    price: parseFloat(item.price),
                    stock: parseFloat(item.stock),
                    sku: item.sku,
                    hsn: item.hsnCode,
                    unit: item.unit,
                    isActive: item.isActive ?? true
                }));
                setProducts(mapped);
            }
        } catch (error) {
            console.error("Failed to fetch products", error);
        } finally {
            setLoading(false);
        }
    };

    const fetchGstRate = async (hsnCode: string): Promise<number> => {
        if (!hsnCode) return 0;
        const token = getToken();
        const hsn = String(hsnCode).trim();
        try {
            let hsnRes = await fetch(`${API_URL}/master/hsn/${hsn}?type=GOOD`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            let hsnData = null;
            if (hsnRes.ok) {
                hsnData = await hsnRes.json();
            } else {
                const searchRes = await fetch(`${API_URL}/master/hsn?q=${hsn}&type=GOOD`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (searchRes.ok) {
                    const results = await searchRes.json();
                    hsnData = results.find((r: any) => String(r.code).trim() === hsn);
                }
            }

            if (hsnData && hsnData.gstRate !== undefined && hsnData.gstRate !== null) {
                return parseFloat(String(hsnData.gstRate));
            }
        } catch (err) {
            console.warn(`Failed to fetch GST rate for HSN ${hsn}:`, err);
        }
        return 0;
    };

    const handleAddToCart = async (product: Product) => {
        const gstRate = await fetchGstRate(product.hsn);
        await onAddToCart(product, gstRate);
    };

    // Enhanced search: Search by Name, SKU, or HSN Code
    const normalizeCodeToken = (value: unknown) =>
        String(value ?? '')
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '');
    const filteredProducts = products.filter(p => {
        const searchLower = search.trim().toLowerCase();
        const normalizedSearch = normalizeCodeToken(searchLower);
        const nameMatch = String(p.name || '').toLowerCase().includes(searchLower);
        const skuMatch = String(p.sku || '').toLowerCase().includes(searchLower);
        const hsnRaw = String((p as any).hsn ?? (p as any).hsnCode ?? '')
            .trim()
            .toLowerCase();
        const hsnMatch =
            hsnRaw.includes(searchLower) ||
            (normalizedSearch
                ? normalizeCodeToken(hsnRaw).includes(normalizedSearch)
                : false);
        return nameMatch || skuMatch || hsnMatch;
    });

    const handleNext = () => {
        if (cart.length === 0) {
            alert('⚠️ Please add at least one product to continue');
            return;
        }
        onNext();
    };

    return (
        <div className="max-w-6xl mx-auto p-6 space-y-6">
            {/* Header */}
            <div className="text-center mb-8">
                <h2 className="text-2xl font-bold text-gray-800 mb-2">Select Products</h2>
                <p className="text-gray-500">Search and add products to your bill</p>
            </div>

            {/* Search Bar */}
            <div className="relative">
                <input
                    autoFocus
                    className="w-full bg-white border border-gray-300 rounded-lg py-4 px-12 outline-none focus:ring-2 focus:ring-[var(--primary)] shadow-sm text-lg"
                    placeholder="Search by Product Name, SKU, or HSN Code..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-xl">🔍</span>
                {search && (
                    <button
                        onClick={() => setSearch('')}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                        ✕
                    </button>
                )}
            </div>

            {/* Product Grid */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                {loading ? (
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 max-h-[500px] overflow-y-auto pr-2">
                        {Array.from({ length: 8 }).map((_, idx) => (
                            <div key={idx} className="border-2 border-gray-200 p-4 rounded-xl">
                                <Skeleton className="h-4 w-4/5 mb-2" />
                                <Skeleton className="h-3 w-3/5 mb-4" />
                                <Skeleton className="h-3 w-2/5 mb-1" />
                                <Skeleton className="h-3 w-1/3" />
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 max-h-[500px] overflow-y-auto pr-2">
                        {filteredProducts.map(p => (
                            <button
                                key={p.id}
                                onClick={() => handleAddToCart(p)}
                                disabled={!p.isActive}
                                className={`bg-white hover:bg-[var(--bg-secondary)] border-2 border-gray-200 hover:border-[var(--primary)] p-4 rounded-xl transition-all shadow-sm hover:shadow-md flex flex-col items-start text-left group h-32 justify-between ${!p.isActive ? 'opacity-60 grayscale cursor-not-allowed' : ''
                                    }`}
                            >
                                <div className="w-full">
                                    <div className="font-bold text-gray-800 line-clamp-2 leading-tight group-hover:text-[var(--primary)] text-sm">
                                        {p.name}
                                    </div>
                                    {/* SKU and HSN Code */}
                                    <div className="flex gap-2 mt-1 text-[10px] flex-wrap">
                                        {p.sku && <span className="text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">SKU: {p.sku}</span>}
                                        {p.hsn && <span className="text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded">HSN: {p.hsn}</span>}
                                    </div>
                                    {!p.isActive && <span className="text-[10px] text-red-500 block font-normal mt-1">(Inactive)</span>}
                                </div>
                                <div className="w-full flex justify-between items-end">
                                    <div className="text-[var(--primary)] font-bold text-sm">₹{p.price} <span className="text-[10px] text-gray-400 font-normal">/ {p.unit}</span></div>
                                    <div className={`text-[10px] px-1.5 py-0.5 rounded ${!p.isActive ? 'bg-red-100 text-red-600' : 'bg-gray-100 text-gray-500'}`}>
                                        {!p.isActive ? 'Inactive' : `${p.stock} left`}
                                    </div>
                                </div>
                            </button>
                        ))}
                        {filteredProducts.length === 0 && (
                            <div className="col-span-full text-center text-gray-400 py-12">
                                No products found matching "{search}"
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Selected Products Preview */}
            {cart.length > 0 && (
                <div className="bg-[var(--bg-secondary)] border-2 border-[var(--card-border)] rounded-xl p-4">
                    <div className="flex justify-between items-center mb-2">
                        <h3 className="font-bold text-[var(--text-primary)]">Selected Products</h3>
                        <span className="text-sm text-[var(--primary)]">{cart.length} item(s)</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {cart.map(item => (
                            <span key={item.id} className="bg-white px-3 py-1 rounded-lg text-sm text-gray-700 border border-[var(--card-border)]">
                                {item.name} <span className="font-bold text-[var(--primary)]">×{item.qty}</span>
                            </span>
                        ))}
                    </div>
                </div>
            )}

            {/* Navigation */}
            <div className="flex justify-between">
                <Button
                    onClick={onBack}
                    className="px-6 py-3 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold rounded-lg transition-all"
                >
                    ← Back
                </Button>
                <Button
                    onClick={handleNext}
                    disabled={cart.length === 0}
                    className="px-8 py-3 bg-[var(--primary)] hover:bg-[var(--primary-hover)] disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-bold rounded-lg shadow-lg transition-all"
                >
                    Next: Edit Items →
                </Button>
            </div>
        </div>
    );
}
