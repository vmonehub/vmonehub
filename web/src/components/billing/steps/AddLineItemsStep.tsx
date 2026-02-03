'use client';
import React, { useState, useEffect } from 'react';
import { CartItem, Product } from '../types';
import { Button } from '@/components/ui/Button';

interface AddLineItemsStepProps {
    cart: CartItem[];
    onAddToCart: (product: Product, gstRate: number) => Promise<void>;
    onUpdateQty: (id: string, qty: number) => void;
    onUpdatePrice: (id: string, price: number) => void;
    onRemoveItem: (id: string) => void;
    onNext: () => void;
    onBack: () => void;
}

export function AddLineItemsStep({
    cart,
    onAddToCart,
    onUpdateQty,
    onUpdatePrice,
    onRemoveItem,
    onNext,
    onBack
}: AddLineItemsStepProps) {
    const [products, setProducts] = useState<Product[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [isSearching, setIsSearching] = useState(false);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const getToken = () => localStorage.getItem('token');

    // Fetch products
    useEffect(() => {
        const fetchProducts = async () => {
            try {
                const token = getToken();
                const res = await fetch(`${API_URL}/items`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (res.ok) {
                    const data = await res.json();
                    setProducts(data);
                }
            } catch (e) {
                console.error('Failed to fetch products:', e);
            }
        };
        fetchProducts();
    }, [API_URL]);

    // Fetch GST rate from HSN Master
    const fetchGstRate = async (hsnCode: string): Promise<number> => {
        if (!hsnCode) return 0;
        try {
            const token = getToken();
            const res = await fetch(`${API_URL}/master/hsn/${hsnCode}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                return data.gstRate || 0;
            }
        } catch (e) {
            console.error('Failed to fetch GST rate:', e);
        }
        return 18; // Default to 18% if not found
    };

    // Add a new empty row to cart
    const handleAddNewRow = () => {
        const newItem: CartItem = {
            id: `temp-${Date.now()}`,
            name: '',
            price: 0,
            qty: 1,
            gstRate: 18,
            hsn: '',
            unit: 'Pcs',
            sku: '',
            stock: 0
        };
        // We need to manually add this to cart - calling parent's addToCart would require a Product
        // For now, we'll just show the UI and let users fill it in
    };

    // Search for product and add to cart
    const handleProductSearch = async (productName: string, rowIndex: number) => {
        setIsSearching(true);
        const foundProduct = products.find(p =>
            p.name.toLowerCase().includes(productName.toLowerCase())
        );

        if (foundProduct) {
            const gstRate = await fetchGstRate(foundProduct.hsn);
            await onAddToCart(foundProduct, gstRate);
        }
        setIsSearching(false);
    };

    // Calculate totals
    const calculateTotals = () => {
        const subtotal = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
        const taxAmount = cart.reduce((sum, item) => {
            const itemTotal = item.price * item.qty;
            return sum + (itemTotal * (item.gstRate / 100));
        }, 0);
        const grandTotal = subtotal + taxAmount;
        const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);

        return { subtotal, taxAmount, grandTotal, totalItems };
    };

    const totals = calculateTotals();

    return (
        <div className="max-w-7xl mx-auto p-6">
            {/* Header */}
            <div className="mb-6">
                <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
                    <span>Step 2 of 4</span>
                </div>
                <div className="flex justify-between items-center">
                    <div>
                        <h2 className="text-2xl font-bold text-gray-800">Add Line Items</h2>
                        <p className="text-sm text-gray-600 mt-1">Enter product details, HSN codes, and tax information for your items.</p>
                    </div>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={onBack}
                            className="text-sm text-gray-600 hover:text-gray-800 flex items-center gap-1"
                        >
                            ← Back to Step 1
                        </button>
                        <div className="text-sm font-bold text-blue-600">50% Completed</div>
                    </div>
                </div>
            </div>

            {/* Progress Bar */}
            <div className="mb-6">
                <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-600 transition-all" style={{ width: '50%' }}></div>
                </div>
            </div>

            {/* Table */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden mb-6">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-50 border-b border-gray-200">
                            <tr>
                                <th className="text-left py-3 px-4 text-xs font-bold text-gray-700 uppercase">Product / Service</th>
                                <th className="text-left py-3 px-4 text-xs font-bold text-gray-700 uppercase">HSN/SAC</th>
                                <th className="text-center py-3 px-4 text-xs font-bold text-gray-700 uppercase">QTY</th>
                                <th className="text-left py-3 px-4 text-xs font-bold text-gray-700 uppercase">Unit</th>
                                <th className="text-right py-3 px-4 text-xs font-bold text-gray-700 uppercase">Rate</th>
                                <th className="text-left py-3 px-4 text-xs font-bold text-gray-700 uppercase">Tax (GST)</th>
                                <th className="text-right py-3 px-4 text-xs font-bold text-gray-700 uppercase">Amount</th>
                                <th className="py-3 px-4"></th>
                            </tr>
                        </thead>
                        <tbody>
                            {cart.map((item, index) => (
                                <tr key={item.id} className="border-b border-gray-100 hover:bg-gray-50">
                                    <td className="py-3 px-4">
                                        <input
                                            type="text"
                                            value={item.name}
                                            readOnly
                                            placeholder="Type product name..."
                                            className="w-full px-2 py-1 text-sm border-0 bg-transparent focus:ring-0 outline-none font-medium"
                                        />
                                    </td>
                                    <td className="py-3 px-4">
                                        <input
                                            type="text"
                                            value={item.hsn || ''}
                                            readOnly
                                            placeholder="HSN/SAC"
                                            className="w-24 px-2 py-1 text-sm border-0 bg-transparent focus:ring-0 outline-none text-gray-600"
                                        />
                                    </td>
                                    <td className="py-3 px-4">
                                        <input
                                            type="number"
                                            value={item.qty}
                                            onChange={(e) => onUpdateQty(String(item.id), parseInt(e.target.value) || 1)}
                                            min="1"
                                            className="w-16 px-2 py-1 text-sm border border-gray-300 rounded focus:border-blue-500 outline-none text-center"
                                        />
                                    </td>
                                    <td className="py-3 px-4">
                                        <select
                                            value={item.unit}
                                            disabled
                                            className="px-2 py-1 text-sm border-0 bg-transparent focus:ring-0 outline-none text-gray-600"
                                        >
                                            <option>Pcs</option>
                                            <option>Kg</option>
                                            <option>Ltr</option>
                                            <option>Box</option>
                                        </select>
                                    </td>
                                    <td className="py-3 px-4">
                                        <input
                                            type="number"
                                            value={item.price}
                                            onChange={(e) => onUpdatePrice(String(item.id), parseFloat(e.target.value) || 0)}
                                            step="0.01"
                                            min="0"
                                            className="w-24 px-2 py-1 text-sm border border-gray-300 rounded focus:border-blue-500 outline-none text-right"
                                        />
                                    </td>
                                    <td className="py-3 px-4">
                                        <select
                                            value={`${item.gstRate}%`}
                                            disabled
                                            className="px-2 py-1 text-sm text-blue-600 font-medium border-0 bg-transparent focus:ring-0 outline-none"
                                        >
                                            <option>18%</option>
                                            <option>12%</option>
                                            <option>5%</option>
                                            <option>0%</option>
                                        </select>
                                    </td>
                                    <td className="py-3 px-4 text-right">
                                        <span className="font-bold text-gray-800">₹{(item.price * item.qty).toFixed(2)}</span>
                                    </td>
                                    <td className="py-3 px-4">
                                        <button
                                            onClick={() => onRemoveItem(String(item.id))}
                                            className="text-gray-400 hover:text-red-600 transition-colors"
                                        >
                                            🗑️
                                        </button>
                                    </td>
                                </tr>
                            ))}

                            {/* Empty state or add row button */}
                            {cart.length === 0 && (
                                <tr>
                                    <td colSpan={8} className="py-12 text-center text-gray-500">
                                        <div className="text-4xl mb-2">📦</div>
                                        <p className="text-sm">No items added yet. Search and select products from your inventory.</p>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Add New Row Button */}
                <div className="p-4 border-t border-gray-200 bg-gray-50">
                    <button
                        onClick={handleAddNewRow}
                        className="text-blue-600 hover:text-blue-700 font-medium text-sm flex items-center gap-2"
                    >
                        <span className="w-5 h-5 rounded-full bg-blue-100 flex items-center justify-center text-xs">+</span>
                        Add New Row
                    </button>
                </div>
            </div>

            {/* Quick Product Search (to add products to table) */}
            <div className="bg-blue-50 rounded-lg border border-blue-200 p-4 mb-6">
                <div className="flex items-center gap-3">
                    <div className="flex-1">
                        <input
                            type="text"
                            placeholder="🔍 Quick search: Type product name, SKU, or HSN to add item..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onKeyPress={async (e) => {
                                if (e.key === 'Enter' && searchQuery) {
                                    await handleProductSearch(searchQuery, cart.length);
                                    setSearchQuery('');
                                }
                            }}
                            className="w-full px-4 py-2 border border-blue-300 rounded-lg text-sm focus:border-blue-500 outline-none"
                        />
                    </div>
                    <button
                        onClick={async () => {
                            if (searchQuery) {
                                await handleProductSearch(searchQuery, cart.length);
                                setSearchQuery('');
                            }
                        }}
                        disabled={isSearching}
                        className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg text-sm disabled:bg-gray-400"
                    >
                        {isSearching ? 'Searching...' : 'Add Item'}
                    </button>
                </div>
                <p className="text-xs text-blue-600 mt-2">💡 Tip: Press Enter to quickly add items</p>
            </div>

            {/* Footer: Totals and Actions */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                <div className="flex justify-between items-center">
                    <div className="flex gap-8 text-sm">
                        <div>
                            <span className="text-gray-500 uppercase text-xs font-bold">Total Items</span>
                            <div className="font-bold text-lg">{totals.totalItems} Items</div>
                        </div>
                        <div>
                            <span className="text-gray-500 uppercase text-xs font-bold">Sub Total</span>
                            <div className="font-bold text-lg">₹{totals.subtotal.toFixed(2)}</div>
                        </div>
                        <div>
                            <span className="text-gray-500 uppercase text-xs font-bold">Tax (GST)</span>
                            <div className="font-bold text-lg text-blue-600">₹{totals.taxAmount.toFixed(2)}</div>
                        </div>
                    </div>

                    <div className="flex items-center gap-6">
                        <div className="text-right">
                            <span className="text-gray-500 uppercase text-xs font-bold block">Grand Total</span>
                            <div className="font-bold text-3xl text-blue-600">₹{totals.grandTotal.toFixed(2)}</div>
                        </div>
                        <Button
                            onClick={onNext}
                            disabled={cart.length === 0}
                            className="px-8 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white font-bold rounded-lg shadow-lg transition-all flex items-center gap-2"
                        >
                            Save & Continue <span>→</span>
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}
