'use client';
import React, { useState } from 'react';
import { 
    Search, Plus, Minus, Trash2, CreditCard, Banknote, 
    QrCode, ShoppingCart, UserPlus, Tag, Settings, MonitorCheck, Printer, CheckCircle2
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { appNotify } from '@/lib/appDialog';

export default function POSBillingPage() {
    // Mock inventory
    const inventory = [
        { id: '101', name: 'MacBook Pro M2 14"', price: 185000, stock: 12, category: 'Laptops', barcode: '8890214' },
        { id: '102', name: 'Logitech MX Master 3S', price: 9500, stock: 45, category: 'Accessories', barcode: '8890215' },
        { id: '103', name: 'Keychron K2 Wireless', price: 8200, stock: 22, category: 'Accessories', barcode: '8890216' },
        { id: '104', name: 'Dell UltraSharp 27"', price: 42000, stock: 8, category: 'Monitors', barcode: '8890217' },
        { id: '105', name: 'Sony WH-1000XM5', price: 29990, stock: 15, category: 'Audio', barcode: '8890218' },
        { id: '106', name: 'Anker 100W Charger', price: 4500, stock: 102, category: 'Power', barcode: '8890219' },
        { id: '107', name: 'iPad Pro 11" M2', price: 82900, stock: 6, category: 'Tablets', barcode: '8890220' },
        { id: '108', name: 'Apple Pencil Gen 2', price: 10900, stock: 19, category: 'Accessories', barcode: '8890221' },
    ];

    const [cart, setCart] = useState<any[]>([
        { ...inventory[1], cartQty: 1 },
        { ...inventory[5], cartQty: 2 },
    ]);

    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('All');
    const [paymentMode, setPaymentMode] = useState<'CASH' | 'CARD' | 'UPI'>('UPI');
    const [customerName, setCustomerName] = useState('Walk-in Customer');

    const categories = ['All', 'Laptops', 'Accessories', 'Monitors', 'Audio', 'Power', 'Tablets'];

    const filteredInventory = inventory.filter(item => 
        (selectedCategory === 'All' || item.category === selectedCategory) &&
        (item.name.toLowerCase().includes(searchQuery.toLowerCase()) || item.barcode.includes(searchQuery))
    );

    const subtotal = cart.reduce((sum, item) => sum + (item.price * item.cartQty), 0);
    const tax = subtotal * 0.18; // 18% GST standard
    const total = subtotal + tax;

    const addToCart = (product: any) => {
        const exists = cart.find(item => item.id === product.id);
        if (exists) {
            setCart(cart.map(item => item.id === product.id ? { ...item, cartQty: item.cartQty + 1 } : item));
        } else {
            setCart([{ ...product, cartQty: 1 }, ...cart]);
        }
    };

    const updateQty = (id: string, delta: number) => {
        setCart(cart.map(item => {
            if (item.id === id) {
                const newQty = Math.max(1, item.cartQty + delta);
                return { ...item, cartQty: newQty };
            }
            return item;
        }));
    };

    const removeFromCart = (id: string) => {
        setCart(cart.filter(item => item.id !== id));
    };

    const handleCompleteSale = () => {
        appNotify(`Sale completed for ₹${total.toLocaleString('en-IN', { minimumFractionDigits: 2 })} via ${paymentMode}`, 'success');
        setCart([]);
    };

    const formatInr = (val: number) => `₹${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    return (
        <div className="flex flex-col h-[calc(100vh-64px)] overflow-hidden bg-gray-50/50">
            {/* 1. Header Bar */}
            <div className="flex-none border-b border-gray-200 bg-white px-5 py-3 flex items-center justify-between shadow-xs z-20">
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600">
                        <MonitorCheck size={16} />
                    </div>
                    <div>
                        <h1 className="text-[16px] font-semibold text-gray-900 leading-tight">POS Retail Terminal</h1>
                        <p className="text-[11px] text-gray-500 font-medium">Register #01 • {customerName}</p>
                    </div>
                </div>

                <div className="flex-1 max-w-xl px-6">
                    <div className="relative">
                        <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input 
                            type="text" 
                            className="w-full bg-gray-50 border border-gray-200 rounded-md h-8 pl-9 pr-14 text-[12px] text-gray-900 focus:bg-white focus:outline-none focus:border-blue-500 transition-all placeholder:text-gray-400"
                            placeholder="Scan barcode or search SKU / Item name..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            autoFocus
                        />
                        <div className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono font-semibold bg-gray-200/60 px-1.5 py-0.5 rounded text-gray-500">
                            F2
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <Button 
                        variant="outline"
                        size="sm"
                        onClick={() => {
                            const name = prompt("Enter customer name or phone number:", customerName);
                            if (name) setCustomerName(name);
                        }}
                        className="h-8 text-[12px] border-gray-200 text-gray-700 bg-white shadow-xs"
                        leftIcon={<UserPlus size={13} />}
                    >
                        {customerName === 'Walk-in Customer' ? 'Assign Customer' : customerName}
                    </Button>
                </div>
            </div>

            {/* 2. Main Workspace Split */}
            <div className="flex-1 flex overflow-hidden">
                {/* Left Panel: Product Catalog */}
                <div className="flex-1 flex flex-col bg-white border-r border-gray-200 overflow-hidden">
                    {/* Category Filter Pills */}
                    <div className="flex-none px-4 py-2.5 border-b border-gray-100 overflow-x-auto bg-gray-50/50">
                        <div className="flex gap-1.5 min-w-max">
                            {categories.map(cat => (
                                <button 
                                    key={cat}
                                    onClick={() => setSelectedCategory(cat)}
                                    className={`px-3 py-1 rounded-md text-[12px] font-medium transition-all ${
                                        selectedCategory === cat 
                                        ? 'bg-blue-600 text-white shadow-xs' 
                                        : 'bg-white border border-gray-200 text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                                    }`}
                                >
                                    {cat}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Products Grid */}
                    <div className="flex-1 p-4 overflow-y-auto">
                        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
                            {filteredInventory.map(product => (
                                <div 
                                    key={product.id}
                                    onClick={() => addToCart(product)}
                                    className="bg-white border border-gray-200 rounded-lg p-3 cursor-pointer hover:border-blue-500 hover:shadow-sm transition-all flex flex-col justify-between h-36 relative group"
                                >
                                    <div>
                                        <div className="flex items-center justify-between">
                                            <span className="text-[10px] uppercase font-semibold text-gray-400">{product.category}</span>
                                            <span className="text-[10px] font-mono text-gray-400 bg-gray-50 px-1.5 py-0.5 rounded border border-gray-100">
                                                {product.barcode}
                                            </span>
                                        </div>
                                        <h3 className="font-semibold text-[13px] text-gray-900 mt-1 line-clamp-2 leading-snug">{product.name}</h3>
                                    </div>
                                    <div className="flex items-end justify-between mt-auto pt-2 border-t border-gray-50">
                                        <p className="text-[14px] font-bold text-gray-900 font-sans tabular-nums">{formatInr(product.price)}</p>
                                        <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                                            {product.stock} in stock
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Right Panel: Cart & Fast Checkout */}
                <div className="w-[380px] xl:w-[420px] flex-none flex flex-col bg-white border-l border-gray-200 shadow-sm z-10">
                    <div className="p-3 border-b border-gray-200 bg-gray-50/80 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <ShoppingCart size={15} className="text-blue-600" />
                            <span className="text-[13px] font-semibold text-gray-900">Current Order ({cart.length})</span>
                        </div>
                        {cart.length > 0 && (
                            <button 
                                onClick={() => setCart([])} 
                                className="text-[11px] text-rose-600 hover:underline font-medium"
                            >
                                Clear All
                            </button>
                        )}
                    </div>

                    {/* Cart Items */}
                    <div className="flex-1 overflow-y-auto p-3 space-y-2 divide-y divide-gray-100">
                        {cart.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-gray-400 py-16">
                                <ShoppingCart size={36} className="mb-2 opacity-40 text-gray-400" />
                                <p className="text-[13px] font-medium text-gray-500">Cart is empty</p>
                                <p className="text-[11px] mt-0.5">Click catalog items or scan barcode to add</p>
                            </div>
                        ) : (
                            cart.map((item) => (
                                <div key={item.id} className="pt-2 first:pt-0 flex items-center justify-between gap-3">
                                    <div className="flex-1 min-w-0">
                                        <h4 className="text-[12px] font-medium text-gray-900 truncate">{item.name}</h4>
                                        <div className="text-[11px] text-gray-400 font-mono mt-0.5">
                                            {formatInr(item.price)} × {item.cartQty} = <strong className="text-gray-900">{formatInr(item.price * item.cartQty)}</strong>
                                        </div>
                                    </div>

                                    {/* Qty Controls */}
                                    <div className="flex items-center gap-1.5 shrink-0">
                                        <div className="flex items-center border border-gray-200 rounded-md bg-gray-50">
                                            <button 
                                                onClick={() => updateQty(item.id, -1)} 
                                                className="w-6 h-6 flex items-center justify-center text-gray-500 hover:text-gray-900"
                                            >
                                                <Minus size={11} />
                                            </button>
                                            <span className="text-[12px] font-semibold w-5 text-center font-mono">{item.cartQty}</span>
                                            <button 
                                                onClick={() => updateQty(item.id, 1)} 
                                                className="w-6 h-6 flex items-center justify-center text-gray-500 hover:text-gray-900"
                                            >
                                                <Plus size={11} />
                                            </button>
                                        </div>
                                        <button 
                                            onClick={() => removeFromCart(item.id)}
                                            className="p-1 text-gray-400 hover:text-rose-600 transition-colors"
                                            title="Remove Item"
                                        >
                                            <Trash2 size={13} />
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>

                    {/* Bill Breakdown & Pay */}
                    <div className="p-4 border-t border-gray-200 bg-gray-50/50 space-y-3">
                        <div className="space-y-1 text-[12px] text-gray-600">
                            <div className="flex justify-between">
                                <span>Subtotal</span>
                                <span className="font-medium text-gray-900 tabular-nums">{formatInr(subtotal)}</span>
                            </div>
                            <div className="flex justify-between">
                                <span>GST (18%)</span>
                                <span className="font-medium text-gray-900 tabular-nums">{formatInr(tax)}</span>
                            </div>
                            <div className="flex justify-between font-semibold text-[14px] text-gray-900 pt-2 border-t border-gray-200">
                                <span>Net Total Payable</span>
                                <span className="text-blue-700 tabular-nums">{formatInr(total)}</span>
                            </div>
                        </div>

                        {/* Payment Selector */}
                        <div className="grid grid-cols-3 gap-2 pt-1">
                            <button 
                                onClick={() => setPaymentMode('CASH')}
                                className={`flex items-center justify-center gap-1.5 py-2 rounded-md border text-[11px] font-semibold transition-all ${
                                    paymentMode === 'CASH' 
                                    ? 'bg-blue-50 border-blue-500 text-blue-700' 
                                    : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                                }`}
                            >
                                <Banknote size={14} /> Cash
                            </button>
                            <button 
                                onClick={() => setPaymentMode('CARD')}
                                className={`flex items-center justify-center gap-1.5 py-2 rounded-md border text-[11px] font-semibold transition-all ${
                                    paymentMode === 'CARD' 
                                    ? 'bg-blue-50 border-blue-500 text-blue-700' 
                                    : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                                }`}
                            >
                                <CreditCard size={14} /> Card
                            </button>
                            <button 
                                onClick={() => setPaymentMode('UPI')}
                                className={`flex items-center justify-center gap-1.5 py-2 rounded-md border text-[11px] font-semibold transition-all ${
                                    paymentMode === 'UPI' 
                                    ? 'bg-blue-50 border-blue-500 text-blue-700' 
                                    : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                                }`}
                            >
                                <QrCode size={14} /> UPI / QR
                            </button>
                        </div>

                        <Button 
                            onClick={handleCompleteSale}
                            variant="fresh"
                            size="lg"
                            className="w-full h-10 text-[13px] font-semibold !bg-blue-600 hover:!bg-blue-700 text-white shadow-sm"
                            disabled={cart.length === 0}
                            leftIcon={<CheckCircle2 size={15} />}
                        >
                            Complete Sale ({formatInr(total)})
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}
