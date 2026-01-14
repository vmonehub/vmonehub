'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { useState, useRef, useEffect } from 'react';
import { useShop } from '@/context/ShopContext';
import { useCustomers } from '@/context/CustomerContext';

// Types
// ...
export default function BillingPage() {
    const { shopDetails } = useShop();
    const { customers } = useCustomers();

    // State
    const [search, setSearch] = useState('');
    const [cart, setCart] = useState<CartItem[]>([]);
    const [customer, setCustomer] = useState<Customer>({
        name: '',
        phone: '',
        email: '',
        address: '',
        gstin: ''
    });
    const [showCustomerList, setShowCustomerList] = useState(false);
    const [validationErrors, setValidationErrors] = useState({ phone: '', gstin: '' });

    // Combine Walk-in with Context Customers
    const savedCustomers = [
        { id: 0, name: "Walk-in Customer", phone: "", email: "", address: "", gstin: "" },
        ...customers
    ];

    const validatePhone = (phone: string) => {
        if (phone && !/^\d{10}$/.test(phone)) return "Must be 10 digits";
        return "";
    };

    const validateGstin = (gstin: string) => {
        const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
        if (gstin && !gstRegex.test(gstin)) return "Invalid Format";
        return "";
    };

    const [transportDetails, setTransportDetails] = useState({
        poNumber: '',
        vehicleNumber: '',
        placeOfSupply: '33 - Tamil Nadu',
        transportMode: 'Road'
    });
    const [showTransport, setShowTransport] = useState(false);

    const [paymentMode, setPaymentMode] = useState('Cash');
    const [showReceipt, setShowReceipt] = useState(false);
    const [invoiceId, setInvoiceId] = useState<string>('');
    const [currentDate, setCurrentDate] = useState<string>('');

    useEffect(() => {
        setInvoiceId(`INV-${Math.floor(Math.random() * 10000)}`);
        setCurrentDate(new Date().toLocaleString());
    }, []);

    // Mock Data
    const products: Product[] = [
        { id: 1, name: "Amul Milk (500ml)", price: 32, stock: 45, gstRate: 0, hsn: '0401', unit: 'PKT' },
        { id: 2, name: "Modern Bread", price: 45, stock: 20, gstRate: 5, hsn: '1905', unit: 'PCS' },
        { id: 3, name: "Fortune Oil (1L)", price: 145, stock: 15, gstRate: 5, hsn: '1512', unit: 'PKT' },
        { id: 4, name: "Coke (750ml)", price: 40, stock: 30, gstRate: 28, hsn: '2202', unit: 'BTL' },
        { id: 5, name: "D2 Steel Flat", price: 380, stock: 500, gstRate: 18, hsn: '7228', unit: 'KGS' }, // Industrial item
        { id: 6, name: "Cutting Charges", price: 440, stock: 999, gstRate: 18, hsn: '9985', unit: 'JOB' }, // Service item
    ];

    // ... existing actions (addToCart, etc.) ...
    const addToCart = (product: Product) => {
        setCart(prev => {
            const existing = prev.find(p => p.id === product.id);
            if (existing) {
                return prev.map(p => p.id === product.id ? { ...p, qty: p.qty + 1 } : p);
            }
            return [...prev, { ...product, qty: 1 }];
        });
    };

    const updateQty = (id: number, delta: number) => {
        setCart(prev => prev.map(item => {
            if (item.id === id) {
                const newQty = Math.max(1, item.qty + delta);
                return { ...item, qty: newQty };
            }
            return item;
        }));
    };

    const removeItem = (id: number) => {
        setCart(prev => prev.filter(item => item.id !== id));
    };

    const calculateTotals = () => {
        let subtotal = 0;
        let totalTax = 0;

        cart.forEach(item => {
            const lineTotal = item.price * item.qty;
            const taxAmount = (lineTotal * item.gstRate) / 100;
            subtotal += lineTotal;
            totalTax += taxAmount;
        });

        return {
            subtotal,
            totalTax,
            grandTotal: subtotal + totalTax,
            count: cart.reduce((acc, item) => acc + item.qty, 0)
        };
    };

    const totals = calculateTotals();
    const filteredProducts = products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));

    const filteredCustomers = savedCustomers.filter(c => {
        const matchName = c.name.toLowerCase().includes(customer.name.toLowerCase());
        if (customer.name.toLowerCase() === 'w' && c.name === "Walk-in Customer") return true;
        return matchName;
    });

    return (
        <div className="h-[calc(100vh-100px)] flex gap-4">
            {/* LEFT: Product Catalog */}
            <div className="flex-1 flex flex-col gap-4 min-w-0">
                {/* Customer & Transport Header */}
                <GlassCard variant="fresh" className="shrink-0 p-4 space-y-3 relative overflow-visible z-20">
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="col-span-1 relative">
                            <label className="text-xs text-gray-500 font-bold uppercase block mb-1">Customer Name *</label>
                            <input
                                className="w-full bg-gray-50 border-b border-gray-200 outline-none focus:border-emerald-500 py-1 text-gray-800 font-medium"
                                value={customer.name}
                                onChange={(e) => {
                                    setCustomer({ ...customer, name: e.target.value });
                                    setShowCustomerList(true);
                                }}
                                onFocus={() => setShowCustomerList(true)}
                                placeholder="Search or Type 'w' for Walk-in"
                            />
                            {/* Autocomplete Dropdown */}
                            {showCustomerList && customer.name && (
                                <div className="absolute top-full left-0 w-full bg-white border border-gray-100 shadow-xl rounded-lg max-h-48 overflow-y-auto mt-1 z-30">
                                    {filteredCustomers.map(c => (
                                        <button
                                            key={c.id}
                                            className="w-full text-left px-3 py-2 hover:bg-emerald-50 text-sm border-b border-gray-50 flex justify-between"
                                            onClick={() => {
                                                setCustomer({
                                                    name: c.name,
                                                    phone: c.phone,
                                                    email: c.email || '',
                                                    address: c.address || '',
                                                    gstin: c.gstin || ''
                                                });
                                                setValidationErrors({ phone: '', gstin: '' });
                                                setShowCustomerList(false);
                                            }}
                                        >
                                            <span className="font-bold text-gray-800">{c.name}</span>
                                            <span className="text-gray-400 text-xs">{c.phone}</span>
                                        </button>
                                    ))}
                                    {filteredCustomers.length === 0 && (
                                        <div className="px-3 py-2 text-xs text-gray-400 italic">No existing customer found. Keep typing to add new.</div>
                                    )}
                                </div>
                            )}
                            {/* Backdrop to close dropdown */}
                            {showCustomerList && (
                                <div className="fixed inset-0 z-20" onClick={() => setShowCustomerList(false)}></div>
                            )}
                        </div>
                        <div className="col-span-1 relative">
                            <label className="text-xs text-gray-500 font-bold uppercase block mb-1">Mobile</label>
                            <input
                                maxLength={10}
                                className={`w-full bg-gray-50 border-b outline-none py-1 text-gray-800 font-medium ${validationErrors.phone ? 'border-red-500 bg-red-50' : 'border-gray-200 focus:border-emerald-500'}`}
                                value={customer.phone}
                                onChange={(e) => {
                                    const val = e.target.value.replace(/\D/g, '');
                                    setCustomer({ ...customer, phone: val });
                                    setValidationErrors(prev => ({ ...prev, phone: validatePhone(val) }));
                                }}
                                placeholder="10-digit number"
                            />
                            {validationErrors.phone && <span className="text-[10px] text-red-500 absolute -bottom-4 left-0">{validationErrors.phone}</span>}
                        </div>
                        <div className="col-span-1 relative">
                            <label className="text-xs text-gray-500 font-bold uppercase block mb-1">GSTIN (Optional)</label>
                            <input
                                maxLength={15}
                                className={`w-full bg-gray-50 border-b outline-none py-1 text-gray-800 font-medium uppercase ${validationErrors.gstin ? 'border-red-500 bg-red-50' : 'border-gray-200 focus:border-emerald-500'}`}
                                value={customer.gstin}
                                onChange={(e) => {
                                    const val = e.target.value.toUpperCase();
                                    setCustomer({ ...customer, gstin: val });
                                    setValidationErrors(prev => ({ ...prev, gstin: validateGstin(val) }));
                                }}
                                placeholder="33AAAA..."
                            />
                            {validationErrors.gstin && <span className="text-[10px] text-red-500 absolute -bottom-4 left-0">{validationErrors.gstin}</span>}
                        </div>
                        <div className="col-span-1">
                            <label className="text-xs text-gray-500 font-bold uppercase block mb-1">Email (Optional)</label>
                            <input
                                className="w-full bg-gray-50 border-b border-gray-200 outline-none focus:border-emerald-500 py-1 text-gray-800 font-medium"
                                value={customer.email}
                                onChange={(e) => setCustomer({ ...customer, email: e.target.value })}
                                placeholder="customer@email.com"
                            />
                        </div>
                        <div className="col-span-full">
                            <label className="text-xs text-gray-500 font-bold uppercase block mb-1">Billing Address</label>
                            <input
                                className="w-full bg-gray-50 border-b border-gray-200 outline-none focus:border-emerald-500 py-1 text-gray-800 font-medium"
                                value={customer.address}
                                onChange={(e) => setCustomer({ ...customer, address: e.target.value })}
                                placeholder="123, Street Name, City"
                            />
                        </div>
                    </div>

                    {/* Collapsible Toggle */}
                    <div>
                        <button
                            onClick={() => setShowTransport(!showTransport)}
                            className="text-xs font-bold text-emerald-600 flex items-center gap-1 hover:underline"
                        >
                            {showTransport ? '▼ Hide' : '▶ Add'} Transport & Order Details (Optional)
                        </button>
                    </div>

                    {/* Collapsible Details */}
                    {showTransport && (
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-gray-100 animate-fade-in">
                            <div>
                                <label className="text-[10px] text-gray-400 font-bold uppercase block">PO Number</label>
                                <input value={transportDetails.poNumber} onChange={e => setTransportDetails({ ...transportDetails, poNumber: e.target.value })} className="w-full text-sm bg-transparent border-b border-gray-100 focus:border-emerald-400 outline-none" placeholder="Buyer Order No" />
                            </div>
                            <div>
                                <label className="text-[10px] text-gray-400 font-bold uppercase block">Vehicle No</label>
                                <input value={transportDetails.vehicleNumber} onChange={e => setTransportDetails({ ...transportDetails, vehicleNumber: e.target.value })} className="w-full text-sm bg-transparent border-b border-gray-100 focus:border-emerald-400 outline-none" placeholder="TN-XX-XXXX" />
                            </div>
                            <div>
                                <label className="text-[10px] text-gray-400 font-bold uppercase block">Place of Supply</label>
                                <select value={transportDetails.placeOfSupply} onChange={e => setTransportDetails({ ...transportDetails, placeOfSupply: e.target.value })} className="w-full text-sm bg-transparent border-b border-gray-100 focus:border-emerald-400 outline-none">
                                    <option>33 - Tamil Nadu</option>
                                    <option>29 - Karnataka</option>
                                    <option>32 - Kerala</option>
                                </select>
                            </div>
                            <div>
                                <label className="text-[10px] text-gray-400 font-bold uppercase block">Transport Mode</label>
                                <select value={transportDetails.transportMode} onChange={e => setTransportDetails({ ...transportDetails, transportMode: e.target.value })} className="w-full text-sm bg-transparent border-b border-gray-100 focus:border-emerald-400 outline-none">
                                    <option>Road</option>
                                    <option>Rail</option>
                                    <option>Air</option>
                                </select>
                            </div>
                        </div>
                    )}
                </GlassCard>

                {/* Product Grid */}
                <div className="flex-1 overflow-hidden flex flex-col">
                    <div className="mb-4 relative">
                        <input
                            autoFocus
                            className="w-full bg-white border border-gray-200 rounded-lg py-3 px-10 outline-none focus:ring-2 focus:ring-emerald-500 shadow-sm"
                            placeholder="Search Product (Code or Name)..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">🔍</span>
                    </div>

                    <div className="flex-1 overflow-y-auto grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 pr-2 content-start">
                        {filteredProducts.map(p => (
                            <button
                                key={p.id}
                                onClick={() => addToCart(p)}
                                className="bg-white hover:bg-emerald-50 border border-gray-100 hover:border-emerald-200 p-3 rounded-xl transition-all shadow-sm flex flex-col items-start text-left group h-24 justify-between"
                            >
                                <div className="font-bold text-gray-800 line-clamp-2 leading-tight group-hover:text-emerald-700">{p.name}</div>
                                <div className="w-full flex justify-between items-end">
                                    <div className="text-emerald-600 font-bold">₹{p.price} <span className="text-[10px] text-gray-400 font-normal">/ {p.unit}</span></div>
                                    <div className="text-[10px] text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">{p.stock} left</div>
                                </div>
                            </button>
                        ))}
                        {filteredProducts.length === 0 && (
                            <div className="col-span-full text-center text-gray-400 mt-10">No products found.</div>
                        )}
                    </div>
                </div>
            </div>

            {/* RIGHT: Cart & Billing */}
            <div className="w-96 flex flex-col h-full bg-white shadow-xl rounded-2xl overflow-hidden border border-gray-100 relative z-10">
                {/* Cart Header */}
                <div className="bg-emerald-600 p-4 text-white shadow-md z-20">
                    <div className="flex justify-between items-center mb-1">
                        <h2 className="font-bold text-lg">Current Bill</h2>
                        <span className="text-xs bg-emerald-700 px-2 py-1 rounded">{invoiceId}</span>
                    </div>
                    <div className="text-xs text-emerald-100 opacity-90">
                        {currentDate}
                    </div>
                </div>

                {/* Cart Items */}
                <div className="flex-1 overflow-y-auto p-2 space-y-2 bg-gray-50/50">
                    {cart.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-full text-gray-400 space-y-2">
                            <span className="text-4xl">🛒</span>
                            <span className="text-sm">Scan items to start billing</span>
                        </div>
                    ) : cart.map(item => (
                        <div key={item.id} className="bg-white p-3 rounded-lg shadow-sm border border-gray-100 group">
                            <div className="flex justify-between items-start mb-2">
                                <div className="font-medium text-gray-800 leading-tight w-3/4">{item.name}</div>
                                <button onClick={() => removeItem(item.id)} className="text-gray-300 hover:text-red-500 transition-colors px-1">✕</button>
                            </div>
                            <div className="flex justify-between items-center">
                                <div className="flex items-center bg-gray-100 rounded-md">
                                    <button onClick={() => updateQty(item.id, -1)} className="w-7 h-7 flex items-center justify-center text-gray-600 hover:bg-gray-200 rounded-l-md font-bold">-</button>
                                    <span className="w-8 text-center text-sm font-semibold">{item.qty} {item.unit}</span>
                                    <button onClick={() => updateQty(item.id, 1)} className="w-7 h-7 flex items-center justify-center text-emerald-600 hover:bg-gray-200 rounded-r-md font-bold">+</button>
                                </div>
                                <div className="text-right">
                                    <div className="font-bold text-gray-800">₹ {(item.price * item.qty).toFixed(2)}</div>
                                    <div className="text-[10px] text-gray-400">Rate: {item.price} + {item.gstRate}% Tax</div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Footer Totals */}
                <div className="bg-white p-4 border-t border-gray-200 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)] z-20">
                    <div className="space-y-1 mb-4 text-sm">
                        <div className="flex justify-between text-gray-500">
                            <span>Subtotal</span>
                            <span>₹ {totals.subtotal.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-gray-500">
                            <span>Total Tax (GST)</span>
                            <span>₹ {totals.totalTax.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between items-center pt-2 border-t border-dashed border-gray-200 mt-2">
                            <span className="font-bold text-gray-800 text-lg">Grand Total</span>
                            <span className="font-bold text-emerald-600 text-2xl">₹ {totals.grandTotal.toFixed(2)}</span>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 mb-3">
                        {['Cash', 'UPI', 'Card', 'Due'].map(mode => (
                            <button
                                key={mode}
                                onClick={() => setPaymentMode(mode)}
                                className={`py-2 text-xs font-bold rounded border transition-colors ${paymentMode === mode ? 'bg-emerald-100 text-emerald-700 border-emerald-500' : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'}`}
                            >
                                {mode}
                            </button>
                        ))}
                    </div>

                    <button
                        disabled={cart.length === 0}
                        onClick={() => setShowReceipt(true)}
                        className="w-full bg-gray-900 hover:bg-gray-800 disabled:bg-gray-300 disabled:cursor-not-allowed text-white py-3 rounded-lg font-bold shadow-lg transition-transform active:scale-95"
                    >
                        PRINT BILL (F10)
                    </button>
                </div>
            </div>

            {/* RECEIPT PREVIEW MODAL */}
            {showReceipt && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-md p-4 animate-fade-in">
                    <div className="bg-white w-[380px] max-h-[90vh] overflow-y-auto rounded shadow-2xl flex flex-col relative">
                        <button onClick={() => setShowReceipt(false)} className="absolute top-2 right-2 text-gray-400 hover:text-red-500 w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center">✕</button>

                        <div className="p-8 pb-4 border-b border-gray-200 bg-gray-50">
                            <h2 className="text-center font-bold text-xl uppercase tracking-wider mb-1">Receipt Preview</h2>
                            <p className="text-center text-xs text-gray-500">Verify details before printing</p>
                        </div>

                        {/* Thermal Receipt Content */}
                        <div className="p-6 font-mono text-xs text-gray-800 leading-relaxed bg-white">
                            <div className="text-center mb-4">
                                <h1 className="font-bold text-lg uppercase">{shopDetails.name}</h1>
                                <div>{shopDetails.address}</div>
                                <div>{shopDetails.city}</div>
                                <div>GSTIN: {shopDetails.gstin}</div>
                                <div>Ph: {shopDetails.phone}</div>
                            </div>

                            <div className="border-t border-b border-dashed border-gray-400 py-2 mb-4">
                                <div className="flex justify-between">
                                    <span>Inv No: {invoiceId}</span>
                                    <span>Date: {new Date().toLocaleDateString()}</span>
                                </div>
                                <div className="mt-1 border-b border-dashed border-gray-400 pb-2 mb-2">
                                    Customer: <span className="font-bold uppercase">{customer.name}</span>
                                    {customer.phone && <div>Ph: {customer.phone}</div>}
                                </div>

                                {/* Transport Details in Receipt */}
                                {transportDetails.poNumber && (
                                    <div className="flex justify-between">
                                        <span>PO No:</span>
                                        <span className="font-bold">{transportDetails.poNumber}</span>
                                    </div>
                                )}
                                {transportDetails.vehicleNumber && (
                                    <div className="flex justify-between">
                                        <span>Vehicle:</span>
                                        <span className="font-bold">{transportDetails.vehicleNumber}</span>
                                    </div>
                                )}
                                {transportDetails.placeOfSupply && (
                                    <div className="flex justify-between">
                                        <span>Supply To:</span>
                                        <span>{transportDetails.placeOfSupply}</span>
                                    </div>
                                )}
                            </div>

                            <table className="w-full text-left mb-4">
                                <thead>
                                    <tr className="border-b border-gray-300">
                                        <th className="py-1 w-1/2">Item</th>
                                        <th className="py-1 text-center">Qty</th>
                                        <th className="py-1 text-right">Amt</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {cart.map(item => (
                                        <tr key={item.id}>
                                            <td className="py-1 pr-2 align-top">
                                                <div>{item.name}</div>
                                                <div className="text-[10px] text-gray-500">HSN:{item.hsn}</div>
                                            </td>
                                            <td className="py-1 text-center align-top">{item.qty} {item.unit}</td>
                                            <td className="py-1 text-right align-top">{((item.price * item.qty) + ((item.price * item.qty * item.gstRate) / 100)).toFixed(2)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>

                            <div className="border-t border-gray-300 pt-2 space-y-1">
                                <div className="flex justify-between">
                                    <span>Taxable Amt:</span>
                                    <span>{totals.subtotal.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span>CGST:</span>
                                    <span>{(totals.totalTax / 2).toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span>SGST:</span>
                                    <span>{(totals.totalTax / 2).toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between font-bold text-sm mt-2 pt-2 border-t border-dashed border-gray-400">
                                    <span>GRAND TOTAL:</span>
                                    <span>₹ {totals.grandTotal.toFixed(2)}</span>
                                </div>
                                <div className="text-center mt-2 capitalize text-[10px] italic">
                                    ({numberToWords(Math.round(totals.grandTotal))} Only)
                                </div>
                            </div>

                            <div className="mt-4 text-center text-[10px] text-gray-500">
                                <div>Payment Mode: {paymentMode}</div>
                                <div className="mt-2 text-center uppercase">** Thank You !! Visit Again **</div>
                            </div>
                        </div>

                        <div className="p-4 border-t border-gray-200 bg-gray-50 flex gap-3">
                            <button onClick={() => setShowReceipt(false)} className="flex-1 py-3 text-sm font-medium text-gray-600 hover:bg-gray-200 rounded">Edit</button>
                            <button onClick={() => { alert('Printing...'); setShowReceipt(false); setCart([]); }} className="flex-1 py-3 text-sm font-bold bg-gray-900 text-white hover:bg-gray-800 rounded shadow-md">CONFIRM & PRINT</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

// Helper for Amount in Words (Simplified)
function numberToWords(amount: number) {
    return "Rupees " + amount + " approx"; // Placeholder - in real app use a library
}
