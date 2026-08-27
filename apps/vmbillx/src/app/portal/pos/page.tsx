'use client';
import React, { useState } from 'react';
import { 
    Search, Plus, Minus, Trash2, CreditCard, Banknote, 
    QrCode, ShoppingCart, UserPlus, Tag, Settings, MonitorCheck
} from 'lucide-react';
import { PremiumPanel, PremiumKpiCard } from '@/components/dashboard/premium';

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
    const [isCheckingOut, setIsCheckingOut] = useState(false);

    // Categories
    const categories = ['All', 'Laptops', 'Accessories', 'Monitors', 'Audio', 'Power', 'Tablets'];

    const filteredInventory = inventory.filter(item => 
        (selectedCategory === 'All' || item.category === selectedCategory) &&
        (item.name.toLowerCase().includes(searchQuery.toLowerCase()) || item.barcode.includes(searchQuery))
    );

    const subtotal = cart.reduce((sum, item) => sum + (item.price * item.cartQty), 0);
    const tax = subtotal * 0.18; // 18% GST assumption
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

    return (
        <div className="flex flex-col h-screen overflow-hidden bg-background">
            {/* POS Header */}
            <div className="flex-none border-b border-[var(--border-color)] bg-surface px-4 py-3 flex items-center justify-between shadow-sm z-20">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-500">
                        <MonitorCheck size={20} />
                    </div>
                    <div>
                        <h1 className="text-xl font-bold text-foreground tracking-tight leading-none">VM Retail Terminal</h1>
                        <p className="text-caption text-muted uppercase tracking-wider font-semibold mt-1">Store #104 • Counter 02</p>
                    </div>
                </div>

                <div className="flex-1 max-w-2xl px-8">
                    <div className="relative">
                        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
                        <input 
                            type="text" 
                            className="w-full bg-surface-alt border border-[var(--border-color)] rounded-full h-11 pl-11 pr-4 text-sm font-medium focus:outline-none focus:border-teal-500/50 focus:ring-2 focus:ring-teal-500/20 transition-all placeholder:text-muted"
                            placeholder="Scan Barcode or Search by Product Name / SKU [F2]"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            autoFocus
                        />
                        <div className="absolute right-3 top-1/2 -translate-y-1/2 text-caption font-bold bg-surface border border-[var(--border-color)] px-2 py-1 rounded text-muted">
                            ALT + S
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button className="h-10 px-4 rounded-full border border-[var(--border-color)] bg-surface flex items-center gap-2 text-sm font-semibold hover:bg-surface-alt transition-colors">
                        <UserPlus size={16} /> Assign Customer
                    </button>
                    <button className="h-10 w-10 flex items-center justify-center rounded-full bg-surface border border-[var(--border-color)] hover:bg-surface-alt transition-colors text-muted">
                        <Settings size={18} />
                    </button>
                </div>
            </div>

            {/* Split Workspace */}
            <div className="flex-1 flex overflow-hidden">
                
                {/* Left Panel: Inventory Grid */}
                <div className="flex-1 flex flex-col bg-surface-alt/30 border-r border-[var(--border-color)]">
                    {/* Categories Strip */}
                    <div className="flex-none p-4 overflow-x-auto hide-scrollbar border-b border-[var(--border-color)]">
                        <div className="flex gap-2 min-w-max">
                            {categories.map(cat => (
                                <button 
                                    key={cat}
                                    onClick={() => setSelectedCategory(cat)}
                                    className={`px-5 py-2 rounded-full text-sm font-semibold transition-all ${
                                        selectedCategory === cat 
                                        ? 'bg-teal-500 text-white shadow-md shadow-teal-500/20' 
                                        : 'bg-surface border border-[var(--border-color)] text-muted hover:border-[var(--text-tertiary)] hover:text-foreground'
                                    }`}
                                >
                                    {cat}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Products Grid */}
                    <div className="flex-1 p-4 overflow-y-auto">
                        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                            {filteredInventory.map(product => (
                                <div 
                                    key={product.id}
                                    onClick={() => addToCart(product)}
                                    className="bg-background border border-[var(--border-color)] rounded-[16px] p-4 cursor-pointer hover:border-teal-500/50 hover:shadow-lg hover:shadow-teal-500/10 transition-all hover:-translate-y-1 group flex flex-col h-40 relative overflow-hidden"
                                >
                                    <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-30 transition-opacity">
                                        <Tag size={40} className="text-teal-500" />
                                    </div>

                                    <div className="flex-1">
                                        <p className="text-caption uppercase font-bold tracking-wider text-muted">{product.category}</p>
                                        <h3 className="font-semibold text-sm mt-1 text-foreground line-clamp-2 leading-snug">{product.name}</h3>
                                        <p className="text-caption text-muted font-mono mt-1 opacity-70">SKU: {product.barcode}</p>
                                    </div>
                                    <div className="flex items-end justify-between mt-auto">
                                        <p className="text-lg font-bold text-teal-600 dark:text-teal-400">₹{product.price.toLocaleString()}</p>
                                        <span className="text-caption font-semibold bg-surface-alt px-2 py-1 rounded-md text-muted">
                                            {product.stock} left
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Right Panel: Cart & Checkout */}
                <div className="w-[420px] flex-none flex flex-col bg-background shadow-[-10px_0_30px_rgba(0,0,0,0.02)] z-10">
                    
                    {/* Cart Items List */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-3">
                        {cart.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-muted opacity-60">
                                <ShoppingCart size={48} className="mb-4" />
                                <p className="font-medium">Cart is empty</p>
                                <p className="text-xs mt-1">Scan a barcode to start billing</p>
                            </div>
                        ) : (
                            cart.map((item) => (
                                <div key={item.id} className="bg-surface border border-[var(--border-color)] rounded-2xl p-3 flex gap-3 relative group">
                                    <div className="flex-1 min-w-0">
                                        <h4 className="text-sm font-semibold text-foreground truncate">{item.name}</h4>
                                        <div className="flex justify-between items-center mt-2">
                                            <p className="text-sm font-bold text-teal-600 dark:text-teal-400">₹{item.price.toLocaleString()}</p>
                                            
                                            {/* Qty Controls */}
                                            <div className="flex items-center gap-3 bg-surface-alt rounded-full px-1 py-1 border border-[var(--border-color)]">
                                                <button onClick={() => updateQty(item.id, -1)} className="w-6 h-6 flex items-center justify-center rounded-full bg-background shadow-sm hover:bg-slate-200 dark:hover:bg-slate-700 text-muted">
                                                    <Minus size={12} strokeWidth={3} />
                                                </button>
                                                <span className="text-xs font-bold w-4 text-center">{item.cartQty}</span>
                                                <button onClick={() => updateQty(item.id, 1)} className="w-6 h-6 flex items-center justify-center rounded-full bg-background shadow-sm hover:bg-slate-200 dark:hover:bg-slate-700 text-muted">
                                                    <Plus size={12} strokeWidth={3} />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                    <button 
                                        onClick={() => removeFromCart(item.id)}
                                        className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-100 dark:bg-red-900/30 text-danger flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm hover:bg-red-500 hover:text-white"
                                    >
                                        <Trash2 size={12} />
                                    </button>
                                </div>
                            ))
                        )}
                    </div>

                    {/* Checkout Block */}
                    <div className="p-5 border-t border-[var(--border-color)] bg-surface rounded-t-3xl shadow-[0_-10px_40px_rgba(0,0,0,0.05)]">
                        <div className="space-y-2.5 mb-5 opacity-90">
                            <div className="flex justify-between text-sm font-semibold text-muted">
                                <span>Subtotal</span>
                                <span>₹{subtotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                            </div>
                            <div className="flex justify-between text-sm font-semibold text-muted">
                                <span>GST (18%)</span>
                                <span>₹{tax.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                            </div>
                            <div className="flex justify-between text-sm font-semibold text-success dark:text-emerald-400">
                                <span>Discount</span>
                                <span>- ₹0.00</span>
                            </div>
                        </div>

                        <div className="flex justify-between items-end mb-6 pt-5 border-t border-[var(--border-color)] border-dashed">
                            <span className="text-sm font-bold text-muted uppercase tracking-wider">Total Amount</span>
                            <span className="text-4xl font-extrabold tracking-tight text-foreground">₹{total.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                        </div>

                        <div className="grid grid-cols-3 gap-3 mb-4">
                            <button className="flex flex-col items-center justify-center gap-2 bg-background border-2 border-[var(--border-color)] hover:border-teal-500 hover:bg-teal-500/5 hover:text-teal-600 rounded-[14px] p-3 text-muted font-semibold transition-all">
                                <Banknote size={24} />
                                <span className="text-caption uppercase tracking-wider">Cash</span>
                            </button>
                            <button className="flex flex-col items-center justify-center gap-2 bg-background border-2 border-[var(--border-color)] hover:border-teal-500 hover:bg-teal-500/5 hover:text-teal-600 rounded-[14px] p-3 text-muted font-semibold transition-all">
                                <CreditCard size={24} />
                                <span className="text-caption uppercase tracking-wider">Card</span>
                            </button>
                            <button className="flex flex-col items-center justify-center gap-2 bg-background border-2 border-[var(--border-color)] hover:border-teal-500 hover:bg-teal-500/5 hover:text-teal-600 rounded-[14px] p-3 text-muted font-semibold transition-all">
                                <QrCode size={24} />
                                <span className="text-caption uppercase tracking-wider">UPI / QR</span>
                            </button>
                        </div>
                        
                        <button 
                            className={`w-full py-4 rounded-[16px] text-white font-bold text-lg tracking-wide shadow-xl transition-all ${
                                cart.length > 0 
                                ? 'bg-gradient-to-r from-teal-500 to-emerald-500 shadow-teal-500/30 hover:shadow-teal-500/50 hover:scale-[1.02]' 
                                : 'bg-slate-300 dark:bg-slate-700 cursor-not-allowed shadow-none'
                            }`}
                            disabled={cart.length === 0}
                        >
                            Complete Sale (₹{total.toLocaleString()})
                        </button>
                    </div>

                </div>
            </div>

        </div>
    );
}
