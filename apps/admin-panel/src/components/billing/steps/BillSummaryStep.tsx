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
    onClearCart?: () => void;
}

import { Edit, Truck, CreditCard, ChevronDown, ChevronRight } from 'lucide-react';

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
                <h2 className="text-2xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>Bill Summary</h2>
                <p style={{ color: 'var(--text-secondary)' }}>Review your bill before generating invoice</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left Column - Customer & Products */}
                <div className="lg:col-span-2 space-y-6">
                    {/* Customer Info */}
                    <div className="rounded-xl shadow-sm border p-6" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
                        <div className="flex justify-between items-start mb-4">
                            <h3 className="font-bold text-lg" style={{ color: 'var(--text-primary)' }}>Customer Details</h3>
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={onEditCustomer}
                                className="text-sm font-bold text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white border border-[var(--primary)] h-auto py-1 px-3"
                                leftIcon={<Edit size={14} />}
                            >
                                Edit
                            </Button>
                        </div>
                        <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                                <span style={{ color: 'var(--text-secondary)' }}>Name:</span>
                                <span className="font-bold" style={{ color: 'var(--text-primary)' }}>{customer.name}</span>
                            </div>
                            {customer.phone && (
                                <div className="flex justify-between">
                                    <span style={{ color: 'var(--text-secondary)' }}>Phone:</span>
                                    <span className="font-medium" style={{ color: 'var(--text-primary)' }}>{customer.phone}</span>
                                </div>
                            )}
                            {customer.gstin && (
                                <div className="flex justify-between">
                                    <span style={{ color: 'var(--text-secondary)' }}>GSTIN:</span>
                                    <span className="font-mono" style={{ color: 'var(--text-primary)' }}>{customer.gstin}</span>
                                </div>
                            )}
                            {customer.email && (
                                <div className="flex justify-between">
                                    <span style={{ color: 'var(--text-secondary)' }}>Email:</span>
                                    <span style={{ color: 'var(--text-primary)' }}>{customer.email}</span>
                                </div>
                            )}
                            {customer.billingAddress && (
                                <div className="flex justify-between">
                                    <span style={{ color: 'var(--text-secondary)' }}>Address:</span>
                                    <span className="text-right max-w-xs" style={{ color: 'var(--text-primary)' }}>{customer.billingAddress}</span>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Products List */}
                    <div className="rounded-xl shadow-sm border p-6" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
                        <h3 className="font-bold text-lg mb-4" style={{ color: 'var(--text-primary)' }}>Products</h3>
                        <div className="space-y-3">
                            {cart.map(item => (
                                <div key={item.id} className="flex justify-between items-center pb-3 border-b last:border-0" style={{ borderColor: 'var(--card-border)' }}>
                                    <div className="flex-1">
                                        <div className="font-medium" style={{ color: 'var(--text-primary)' }}>{item.name}</div>
                                        <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                            {item.qty} {item.unit} × ₹{Number(item.price).toFixed(2)} {item.gstRate > 0 && `(+${item.gstRate}% GST)`}
                                        </div>
                                    </div>
                                    <div className="font-bold" style={{ color: 'var(--text-primary)' }}>₹{(Number(item.price) * Number(item.qty)).toFixed(2)}</div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Transport Details (Optional) */}
                    <div className="rounded-xl shadow-sm border p-6" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
                        <Button
                            variant="ghost"
                            onClick={() => setShowTransport(!showTransport)}
                            className="text-sm font-bold flex items-center gap-2 hover:bg-transparent hover:underline mb-4 p-0 h-auto text-[var(--primary)]"
                            leftIcon={showTransport ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                        >
                            {showTransport ? 'Hide' : 'Add'} Transport & Order Details (Optional)
                        </Button>

                        {showTransport && (
                            <div className="grid grid-cols-2 gap-4 pt-2 border-t" style={{ borderColor: 'var(--card-border)' }}>
                                <div>
                                    <label className="text-xs font-bold block mb-1" style={{ color: 'var(--text-muted)' }}>PO Number</label>
                                    <input
                                        value={transportDetails.poNumber}
                                        onChange={e => onTransportDetailsChange({ ...transportDetails, poNumber: e.target.value })}
                                        className="w-full text-sm border rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[var(--primary)]"
                                        style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--input-border)', color: 'var(--text-primary)' }}
                                        placeholder="Buyer Order No"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-bold block mb-1" style={{ color: 'var(--text-muted)' }}>Vehicle No</label>
                                    <input
                                        value={transportDetails.vehicleNumber}
                                        onChange={e => onTransportDetailsChange({ ...transportDetails, vehicleNumber: e.target.value })}
                                        className="w-full text-sm border rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[var(--primary)]"
                                        style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--input-border)', color: 'var(--text-primary)' }}
                                        placeholder="TN-XX-XXXX"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-bold block mb-1" style={{ color: 'var(--text-muted)' }}>Place of Supply</label>
                                    <select
                                        value={transportDetails.placeOfSupply}
                                        onChange={e => onTransportDetailsChange({ ...transportDetails, placeOfSupply: e.target.value })}
                                        className="w-full text-sm border rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[var(--primary)]"
                                        style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--input-border)', color: 'var(--text-primary)' }}
                                    >
                                        <option className="bg-[var(--card-bg)]">33 - Tamil Nadu</option>
                                        <option className="bg-[var(--card-bg)]">29 - Karnataka</option>
                                        <option className="bg-[var(--card-bg)]">32 - Kerala</option>
                                        <option className="bg-[var(--card-bg)]">37 - Andhra Pradesh</option>
                                        <option className="bg-[var(--card-bg)]">36 - Telangana</option>
                                        <option className="bg-[var(--card-bg)]">27 - Maharashtra</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-bold block mb-1" style={{ color: 'var(--text-muted)' }}>Transport Mode</label>
                                    <select
                                        value={transportDetails.transportMode}
                                        onChange={e => onTransportDetailsChange({ ...transportDetails, transportMode: e.target.value })}
                                        className="w-full text-sm border rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[var(--primary)]"
                                        style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--input-border)', color: 'var(--text-primary)' }}
                                    >
                                        <option className="bg-[var(--card-bg)]">Road</option>
                                        <option className="bg-[var(--card-bg)]">Rail</option>
                                        <option className="bg-[var(--card-bg)]">Air</option>
                                        <option className="bg-[var(--card-bg)]">Ship</option>
                                    </select>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Right Column - Totals & Payment */}
                <div className="space-y-6">
                    {/* Tax Breakup */}
                    <div className="rounded-xl shadow-sm border p-6" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
                        <h3 className="font-bold text-lg mb-4" style={{ color: 'var(--text-primary)' }}>Tax Summary</h3>
                        <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                                <span style={{ color: 'var(--text-secondary)' }}>Subtotal:</span>
                                <span className="font-medium" style={{ color: 'var(--text-primary)' }}>₹{Number(totals.subtotal).toFixed(2)}</span>
                            </div>
                            {isInterState ? (
                                <div className="flex justify-between text-blue-600">
                                    <span>IGST:</span>
                                    <span className="font-medium">₹{Number(totals.igst).toFixed(2)}</span>
                                </div>
                            ) : (
                                <>
                                    <div className="flex justify-between" style={{ color: 'var(--primary)' }}>
                                        <span>CGST:</span>
                                        <span className="font-medium">₹{Number(totals.cgst).toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between" style={{ color: 'var(--primary)' }}>
                                        <span>SGST:</span>
                                        <span className="font-medium">₹{Number(totals.sgst).toFixed(2)}</span>
                                    </div>
                                </>
                            )}
                            <div className="flex justify-between pt-2 border-t text-lg font-bold" style={{ borderColor: 'var(--card-border)', color: 'var(--primary)' }}>
                                <span>Grand Total:</span>
                                <span>₹{Number(totals.grandTotal).toFixed(2)}</span>
                            </div>
                        </div>

                        {isInterState && (
                            <div className="mt-3 p-2 bg-blue-50 border border-blue-200 rounded text-xs text-blue-700">
                                ℹ️ Inter-state transaction - IGST applied
                            </div>
                        )}
                    </div>

                    {/* Payment Mode */}
                    <div className="rounded-xl shadow-sm border p-6" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
                        <h3 className="font-bold text-lg mb-4" style={{ color: 'var(--text-primary)' }}>Payment Mode</h3>
                        <div className="grid grid-cols-2 gap-2 mb-4">
                            {['Cash', 'UPI', 'Card', 'Partial', 'Due'].map(mode => (
                                <Button
                                    key={mode}
                                    variant={paymentMode === mode ? 'primary' : 'ghost'}
                                    onClick={() => onPaymentModeChange(mode)}
                                    className={`py-2 text-sm font-bold h-10 border transition-all ${paymentMode === mode
                                        ? 'border-transparent text-white shadow-md'
                                        : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                                        }`}
                                >
                                    {mode}
                                </Button>
                            ))}
                        </div>

                        {/* Partial Payment Amount Input */}
                        {paymentMode === 'Partial' && (
                            <div className="p-3 border rounded-lg" style={{ backgroundColor: 'rgba(245, 158, 11, 0.1)', borderColor: 'rgba(245, 158, 11, 0.3)' }}>
                                <label className="block text-xs font-bold mb-2" style={{ color: '#F59E0B' }}>
                                    Enter Partial Amount (Total: ₹{Number(totals.grandTotal).toFixed(2)})
                                </label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    max={totals.grandTotal}
                                    value={partialAmount}
                                    onChange={(e) => onPartialAmountChange(e.target.value)}
                                    placeholder="Enter amount received"
                                    className="w-full px-3 py-2 border rounded-lg outline-none text-sm transition-all focus:ring-1 focus:ring-[#F59E0B]"
                                    style={{ backgroundColor: 'var(--input-bg)', borderColor: 'rgba(245, 158, 11, 0.3)', color: 'var(--text-primary)' }}
                                />
                                {partialAmount && parseFloat(partialAmount) > 0 && (
                                    <div className="mt-2 text-xs space-y-1">
                                        <div className="flex justify-between">
                                            <span style={{ color: 'var(--text-secondary)' }}>Paid:</span>
                                            <span className="font-bold text-[var(--primary)]">₹{parseFloat(partialAmount || '0').toFixed(2)}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span style={{ color: 'var(--text-secondary)' }}>Balance Due:</span>
                                            <span className="font-bold text-red-500">₹{(Number(totals.grandTotal) - parseFloat(partialAmount || '0')).toFixed(2)}</span>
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
                    variant="fresh"
                    className="px-6 py-2 border font-bold rounded-lg transition-all"
                    style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--card-border)', color: 'var(--text-secondary)' }}
                >
                    ← Edit Items
                </Button>
                <Button
                    onClick={onNext}
                    variant="fresh"
                    className="px-8 py-2 text-white font-bold rounded-lg shadow-lg"
                >
                    Next: Preview & Generate →
                </Button>
            </div>
        </div>
    );
}
