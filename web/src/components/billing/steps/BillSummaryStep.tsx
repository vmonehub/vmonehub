'use client';
import React, { useState } from 'react';
import { Customer, CartItem, TransportDetails, BillingTotals } from '../types';
import { Button } from '@/components/ui/Button';

interface BillSummaryStepProps {
    customer: Customer;
    cart: CartItem[];
    paymentMode: string;
    partialAmount: string;
    transportDetails: TransportDetails;
    totals: BillingTotals;
    gstMode: string;
    shopGstin?: string;
    onPaymentModeChange: (mode: string) => void;
    onPartialAmountChange: (amount: string) => void;
    onTransportDetailsChange: (details: TransportDetails) => void;
    onEditCustomer: () => void;
    onNext: () => void;
    onBack: () => void;
}

export function BillSummaryStep({
    customer,
    cart,
    paymentMode,
    partialAmount,
    transportDetails,
    totals,
    gstMode,
    shopGstin = '33',
    onPaymentModeChange,
    onPartialAmountChange,
    onTransportDetailsChange,
    onEditCustomer,
    onNext,
    onBack
}: BillSummaryStepProps) {
    const [showTransport, setShowTransport] = useState(false);

    // Determine if inter-state transaction (IGST) or intra-state (CGST+SGST)
    const isInterState = customer.gstin && customer.gstin.substring(0, 2) !== shopGstin.substring(0, 2);
    const cgst = isInterState ? 0 : totals.totalTax / 2;
    const sgst = isInterState ? 0 : totals.totalTax / 2;
    const igst = isInterState ? totals.totalTax : 0;

    return (
        <div className="max-w-5xl mx-auto p-6 space-y-6">
            {/* Header */}
            <div className="text-center mb-8">
                <h2 className="text-2xl font-bold text-gray-800 mb-2">Bill Summary</h2>
                <p className="text-gray-500">Review your bill before generating invoice</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left Column - Customer & Products */}
                <div className="lg:col-span-2 space-y-6">
                    {/* Customer Info */}
                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                        <div className="flex justify-between items-start mb-4">
                            <h3 className="font-bold text-gray-800 text-lg">Customer Details</h3>
                            <button
                                onClick={onEditCustomer}
                                className="text-sm text-emerald-600 hover:text-emerald-700 font-medium hover:underline"
                            >
                                ✏️ Edit
                            </button>
                        </div>
                        <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                                <span className="text-gray-500">Name:</span>
                                <span className="font-bold text-gray-800">{customer.name}</span>
                            </div>
                            {customer.phone && (
                                <div className="flex justify-between">
                                    <span className="text-gray-500">Phone:</span>
                                    <span className="font-medium text-gray-800">{customer.phone}</span>
                                </div>
                            )}
                            {customer.gstin && (
                                <div className="flex justify-between">
                                    <span className="text-gray-500">GSTIN:</span>
                                    <span className="font-mono text-gray-800">{customer.gstin}</span>
                                </div>
                            )}
                            {customer.email && (
                                <div className="flex justify-between">
                                    <span className="text-gray-500">Email:</span>
                                    <span className="text-gray-800">{customer.email}</span>
                                </div>
                            )}
                            {customer.address && (
                                <div className="flex justify-between">
                                    <span className="text-gray-500">Address:</span>
                                    <span className="text-gray-800 text-right max-w-xs">{customer.address}</span>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Products List */}
                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                        <h3 className="font-bold text-gray-800 text-lg mb-4">Products</h3>
                        <div className="space-y-3">
                            {cart.map(item => (
                                <div key={item.id} className="flex justify-between items-center pb-3 border-b border-gray-100 last:border-0">
                                    <div className="flex-1">
                                        <div className="font-medium text-gray-800">{item.name}</div>
                                        <div className="text-xs text-gray-500">
                                            {item.qty} {item.unit} × ₹{item.price.toFixed(2)} {item.gstRate > 0 && `(+${item.gstRate}% GST)`}
                                        </div>
                                    </div>
                                    <div className="font-bold text-gray-800">₹{(item.price * item.qty).toFixed(2)}</div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Transport Details (Optional) */}
                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                        <button
                            onClick={() => setShowTransport(!showTransport)}
                            className="text-sm font-bold text-emerald-600 flex items-center gap-2 hover:underline mb-4"
                        >
                            {showTransport ? '▼ Hide' : '▶ Add'} Transport & Order Details (Optional)
                        </button>

                        {showTransport && (
                            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-gray-100">
                                <div>
                                    <label className="text-xs text-gray-500 font-bold block mb-1">PO Number</label>
                                    <input
                                        value={transportDetails.poNumber}
                                        onChange={e => onTransportDetailsChange({ ...transportDetails, poNumber: e.target.value })}
                                        className="w-full text-sm bg-gray-50 border border-gray-200 rounded px-3 py-2 focus:border-emerald-400 outline-none"
                                        placeholder="Buyer Order No"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs text-gray-500 font-bold block mb-1">Vehicle No</label>
                                    <input
                                        value={transportDetails.vehicleNumber}
                                        onChange={e => onTransportDetailsChange({ ...transportDetails, vehicleNumber: e.target.value })}
                                        className="w-full text-sm bg-gray-50 border border-gray-200 rounded px-3 py-2 focus:border-emerald-400 outline-none"
                                        placeholder="TN-XX-XXXX"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs text-gray-500 font-bold block mb-1">Place of Supply</label>
                                    <select
                                        value={transportDetails.placeOfSupply}
                                        onChange={e => onTransportDetailsChange({ ...transportDetails, placeOfSupply: e.target.value })}
                                        className="w-full text-sm bg-gray-50 border border-gray-200 rounded px-3 py-2 focus:border-emerald-400 outline-none"
                                    >
                                        <option>33 - Tamil Nadu</option>
                                        <option>29 - Karnataka</option>
                                        <option>32 - Kerala</option>
                                        <option>37 - Andhra Pradesh</option>
                                        <option>36 - Telangana</option>
                                        <option>27 - Maharashtra</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs text-gray-500 font-bold block mb-1">Transport Mode</label>
                                    <select
                                        value={transportDetails.transportMode}
                                        onChange={e => onTransportDetailsChange({ ...transportDetails, transportMode: e.target.value })}
                                        className="w-full text-sm bg-gray-50 border border-gray-200 rounded px-3 py-2 focus:border-emerald-400 outline-none"
                                    >
                                        <option>Road</option>
                                        <option>Rail</option>
                                        <option>Air</option>
                                        <option>Ship</option>
                                    </select>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Right Column - Totals & Payment */}
                <div className="space-y-6">
                    {/* Tax Breakup */}
                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                        <h3 className="font-bold text-gray-800 text-lg mb-4">Tax Summary</h3>
                        <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                                <span className="text-gray-600">Subtotal:</span>
                                <span className="font-medium">₹{totals.subtotal.toFixed(2)}</span>
                            </div>
                            {isInterState ? (
                                <div className="flex justify-between text-blue-600">
                                    <span>IGST:</span>
                                    <span className="font-medium">₹{igst.toFixed(2)}</span>
                                </div>
                            ) : (
                                <>
                                    <div className="flex justify-between text-green-600">
                                        <span>CGST:</span>
                                        <span className="font-medium">₹{cgst.toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between text-green-600">
                                        <span>SGST:</span>
                                        <span className="font-medium">₹{sgst.toFixed(2)}</span>
                                    </div>
                                </>
                            )}
                            <div className="flex justify-between pt-2 border-t border-gray-200 text-lg font-bold text-emerald-600">
                                <span>Grand Total:</span>
                                <span>₹{totals.grandTotal.toFixed(2)}</span>
                            </div>
                        </div>

                        {isInterState && (
                            <div className="mt-3 p-2 bg-blue-50 border border-blue-200 rounded text-xs text-blue-700">
                                ℹ️ Inter-state transaction - IGST applied
                            </div>
                        )}
                    </div>

                    {/* Payment Mode */}
                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                        <h3 className="font-bold text-gray-800 text-lg mb-4">Payment Mode</h3>
                        <div className="grid grid-cols-2 gap-2 mb-4">
                            {['Cash', 'UPI', 'Card', 'Partial', 'Due'].map(mode => (
                                <button
                                    key={mode}
                                    onClick={() => onPaymentModeChange(mode)}
                                    className={`py-2 text-sm font-bold rounded border transition-colors ${paymentMode === mode
                                            ? 'bg-emerald-100 text-emerald-700 border-emerald-500'
                                            : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                                        }`}
                                >
                                    {mode}
                                </button>
                            ))}
                        </div>

                        {/* Partial Payment Amount Input */}
                        {paymentMode === 'Partial' && (
                            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                                <label className="block text-xs font-bold text-amber-700 mb-2">
                                    Enter Partial Amount (Total: ₹{totals.grandTotal.toFixed(2)})
                                </label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    max={totals.grandTotal}
                                    value={partialAmount}
                                    onChange={(e) => onPartialAmountChange(e.target.value)}
                                    placeholder="Enter amount received"
                                    className="w-full px-3 py-2 border border-amber-300 rounded-lg focus:ring-2 focus:ring-amber-500 outline-none text-sm"
                                />
                                {partialAmount && parseFloat(partialAmount) > 0 && (
                                    <div className="mt-2 text-xs space-y-1">
                                        <div className="flex justify-between text-gray-600">
                                            <span>Paid:</span>
                                            <span className="font-bold text-green-600">₹{parseFloat(partialAmount).toFixed(2)}</span>
                                        </div>
                                        <div className="flex justify-between text-gray-600">
                                            <span>Balance Due:</span>
                                            <span className="font-bold text-red-600">₹{(totals.grandTotal - parseFloat(partialAmount)).toFixed(2)}</span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Navigation */}
            <div className="flex justify-between">
                <Button
                    onClick={onBack}
                    className="px-6 py-3 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold rounded-lg transition-all"
                >
                    ← Edit Items
                </Button>
                <Button
                    onClick={onNext}
                    className="px-8 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg shadow-lg transition-all"
                >
                    Next: Preview & Generate →
                </Button>
            </div>
        </div>
    );
}
