'use client';
import React from 'react';
import { CartItem } from '../types';
import { Button } from '@/components/ui/Button';
import { appConfirm } from '@/lib/appDialog';

interface ItemEditStepProps {
    cart: CartItem[];
    onUpdateQty: (id: string | number, newQty: number) => void;
    onUpdatePrice: (id: string | number, newPrice: number) => void;
    onRemoveItem: (id: string | number) => void;
    gstMode: string;
    onNext: () => void;
    onBack: () => void;
}

export function ItemEditStep({
    cart,
    onUpdateQty,
    onUpdatePrice,
    onRemoveItem,
    gstMode,
    onNext,
    onBack
}: ItemEditStepProps) {
    const calculateItemTotal = (item: CartItem) => {
        return Number(item.price) * Number(item.qty);
    };

    return (
        <div className="max-w-4xl mx-auto p-6 space-y-6">
            {/* Header */}
            <div className="text-center mb-8">
                <h2 className="text-2xl font-bold text-gray-800 mb-2">Edit Items</h2>
                <p className="text-gray-500">Adjust quantities and prices for your bill</p>
            </div>

            {/* Items List */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 divide-y divide-gray-100">
                {cart.map(item => (
                    <div key={item.id} className="p-4 hover:bg-gray-50 transition-colors group">
                        <div className="flex items-start justify-between gap-4">
                            {/* Product Info */}
                            <div className="flex-1 min-w-0">
                                <h3 className="font-bold text-gray-800 mb-1">{item.name}</h3>
                                <div className="flex gap-2 text-xs">
                                    {item.sku && <span className="text-blue-600 bg-blue-50 px-2 py-0.5 rounded">SKU: {item.sku}</span>}
                                    {item.hsn && <span className="text-purple-600 bg-purple-50 px-2 py-0.5 rounded">HSN: {item.hsn}</span>}
                                    <span className={`px-2 py-0.5 rounded ${item.gstRate > 0 ? 'text-[var(--primary)] bg-[var(--bg-secondary)]' : 'text-orange-600 bg-orange-50'}`}>
                                        GST: {item.gstRate}%
                                    </span>
                                </div>
                            </div>

                            {/* Quantity Controls */}
                            <div className="flex flex-col items-center gap-2">
                                <label className="text-xs text-gray-500 font-bold">Quantity</label>
                                <div className="flex items-center bg-gray-100 rounded-lg overflow-hidden">
                                    <button
                                        onClick={() => onUpdateQty(item.id, item.qty - 1)}
                                        className="w-10 h-10 flex items-center justify-center text-gray-600 hover:bg-gray-200 font-bold text-lg transition-colors"
                                    >
                                        −
                                    </button>
                                    <input
                                        type="number"
                                        min="1"
                                        value={item.qty}
                                        onChange={(e) => onUpdateQty(item.id, parseInt(e.target.value) || 1)}
                                        className="w-16 text-center bg-transparent outline-none font-bold text-gray-800"
                                    />
                                    <span className="text-xs text-gray-500 pr-2">{item.unit}</span>
                                    <button
                                        onClick={() => onUpdateQty(item.id, item.qty + 1)}
                                        className="w-10 h-10 flex items-center justify-center text-[var(--primary)] hover:bg-gray-200 font-bold text-lg transition-colors"
                                    >
                                        +
                                    </button>
                                </div>
                            </div>

                            {/* Price Controls */}
                            <div className="flex flex-col items-center gap-2">
                                <label className="text-xs text-gray-500 font-bold">Price/Unit</label>
                                <div className="flex items-center bg-gray-100 rounded-lg px-3 py-2">
                                    <span className="text-gray-500 text-sm">₹</span>
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        value={item.price}
                                        onChange={(e) => onUpdatePrice(item.id, parseFloat(e.target.value) || 0)}
                                        className="w-24 bg-transparent outline-none font-bold text-gray-800 ml-1"
                                    />
                                </div>
                            </div>

                            {/* Item Total */}
                            <div className="flex flex-col items-end gap-2">
                                <label className="text-xs text-gray-500 font-bold">Total</label>
                                <div className="text-lg font-bold text-[var(--primary)]">
                                    ₹{Number(calculateItemTotal(item)).toFixed(2)}
                                </div>
                                <div className="text-[10px] text-gray-400">
                                    {gstMode === 'inclusive' ? 'Incl.' : 'Excl.'} GST
                                </div>
                            </div>

                            {/* Delete Button */}
                            <button
                                onClick={async () => {
                                    const confirmed = await appConfirm(`Remove ${item.name} from cart?`, {
                                        title: 'Remove Item',
                                        confirmLabel: 'Remove',
                                        intent: 'danger',
                                    });
                                    if (confirmed) {
                                        onRemoveItem(item.id);
                                    }
                                }}
                                className="mt-6 text-gray-300 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
                                title="Remove item"
                            >
                                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                                </svg>
                            </button>
                        </div>
                    </div>
                ))}

                {cart.length === 0 && (
                    <div className="p-12 text-center text-gray-400">
                        <div className="text-4xl mb-2">📦</div>
                        <div>No items in cart</div>
                    </div>
                )}
            </div>

            {/* GST Mode Info */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-center gap-3">
                <div className="text-blue-600 text-2xl">ℹ️</div>
                <div className="flex-1">
                    <div className="font-bold text-blue-800 text-sm">GST Mode: {gstMode.toUpperCase()}</div>
                    <div className="text-xs text-blue-600">
                        {gstMode === 'exclusive' ? 'Tax will be added on top of item prices' : 'Prices already include tax'}
                    </div>
                </div>
            </div>

            {/* Navigation */}
            <div className="flex justify-between">
                <Button
                    onClick={onBack}
                    className="px-6 py-3 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold rounded-lg transition-all"
                >
                    ← Add More Products
                </Button>
                <Button
                    onClick={onNext}
                    disabled={cart.length === 0}
                    className="px-8 py-3 bg-[var(--primary)] hover:bg-[var(--primary-hover)] disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-bold rounded-lg shadow-lg transition-all"
                >
                    Next: Review Bill →
                </Button>
            </div>
        </div>
    );
}
