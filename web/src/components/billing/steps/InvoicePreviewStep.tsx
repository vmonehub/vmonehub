'use client';
import React, { useState } from 'react';
import { Customer, CartItem, TransportDetails, BillingTotals } from '../types';
import { Button } from '@/components/ui/Button';
import { useShop } from '@/context/ShopContext';

interface InvoicePreviewStepProps {
    customer: Customer;
    cart: CartItem[];
    paymentMode: string;
    partialAmount: string;
    transportDetails: TransportDetails;
    totals: BillingTotals;
    invoiceId: string;
    gstMode: string;
    onGenerateInvoice: () => Promise<void>;
    onGenerateQuotation: () => Promise<void>;
    onBack: () => void;
}

export function InvoicePreviewStep({
    customer,
    cart,
    paymentMode,
    partialAmount,
    transportDetails,
    totals,
    invoiceId,
    gstMode,
    onGenerateInvoice,
    onGenerateQuotation,
    onBack
}: InvoicePreviewStepProps) {
    const { shopDetails } = useShop();
    const [isProcessing, setIsProcessing] = useState(false);
    const currentDate = new Date().toLocaleString();

    // Determine if inter-state transaction
    const shopGstin = shopDetails.gstin || '33';
    const isInterState = customer.gstin && customer.gstin.substring(0, 2) !== shopGstin.substring(0, 2);

    const handleGenerate = async (type: 'invoice' | 'quotation') => {
        setIsProcessing(true);
        try {
            if (type === 'invoice') {
                await onGenerateInvoice();
            } else {
                await onGenerateQuotation();
            }
        } finally {
            setIsProcessing(false);
        }
    };

    return (
        <div className="max-w-4xl mx-auto p-6 space-y-6">
            {/* Header */}
            <div className="text-center mb-8">
                <h2 className="text-2xl font-bold text-gray-800 mb-2">Invoice Preview</h2>
                <p className="text-gray-500">Review and generate your invoice or quotation</p>
            </div>

            {/* Invoice Preview */}
            <div className="bg-white rounded-xl shadow-lg border-2 border-gray-200 overflow-hidden">
                {/* Invoice Header */}
                <div className="bg-gradient-to-r from-emerald-600 to-emerald-500 text-white p-6">
                    <div className="flex justify-between items-start">
                        <div>
                            <h1 className="text-3xl font-bold mb-1">{shopDetails.name || 'Your Business'}</h1>
                            {shopDetails.address && <p className="text-emerald-100 text-sm">{shopDetails.address}</p>}
                            {shopDetails.gstin && <p className="text-emerald-100 text-sm">GSTIN: {shopDetails.gstin}</p>}
                            {shopDetails.phone && <p className="text-emerald-100 text-sm">Phone: {shopDetails.phone}</p>}
                        </div>
                        <div className="text-right">
                            <div className="bg-white text-emerald-600 px-4 py-2 rounded-lg font-bold text-lg">
                                {invoiceId}
                            </div>
                            <div className="text-emerald-100 text-xs mt-2">{currentDate}</div>
                        </div>
                    </div>
                </div>

                {/* Customer & Transport Details */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 bg-gray-50 border-b border-gray-200">
                    <div>
                        <h3 className="font-bold text-gray-700 text-sm mb-2">BILL TO:</h3>
                        <div className="text-sm space-y-1">
                            <div className="font-bold text-gray-800">{customer.name}</div>
                            {customer.phone && <div className="text-gray-600">Phone: {customer.phone}</div>}
                            {customer.gstin && <div className="text-gray-600">GSTIN: {customer.gstin}</div>}
                            {customer.address && <div className="text-gray-600">{customer.address}</div>}
                        </div>
                    </div>
                    {(transportDetails.poNumber || transportDetails.vehicleNumber) && (
                        <div>
                            <h3 className="font-bold text-gray-700 text-sm mb-2">TRANSPORT DETAILS:</h3>
                            <div className="text-sm space-y-1 text-gray-600">
                                {transportDetails.poNumber && <div>PO Number: {transportDetails.poNumber}</div>}
                                {transportDetails.vehicleNumber && <div>Vehicle: {transportDetails.vehicleNumber}</div>}
                                <div>Mode: {transportDetails.transportMode}</div>
                                <div>Place of Supply: {transportDetails.placeOfSupply}</div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Items Table */}
                <div className="p-6">
                    <table className="w-full">
                        <thead>
                            <tr className="border-b-2 border-gray-300">
                                <th className="text-left py-2 text-sm font-bold text-gray-700">#</th>
                                <th className="text-left py-2 text-sm font-bold text-gray-700">Product</th>
                                <th className="text-right py-2 text-sm font-bold text-gray-700">HSN</th>
                                <th className="text-right py-2 text-sm font-bold text-gray-700">Qty</th>
                                <th className="text-right py-2 text-sm font-bold text-gray-700">Rate</th>
                                <th className="text-right py-2 text-sm font-bold text-gray-700">GST%</th>
                                <th className="text-right py-2 text-sm font-bold text-gray-700">Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            {cart.map((item, index) => (
                                <tr key={item.id} className="border-b border-gray-100">
                                    <td className="py-3 text-sm text-gray-600">{index + 1}</td>
                                    <td className="py-3 text-sm text-gray-800">{item.name}</td>
                                    <td className="py-3 text-sm text-right text-gray-600">{item.hsn || '-'}</td>
                                    <td className="py-3 text-sm text-right text-gray-600">{item.qty} {item.unit}</td>
                                    <td className="py-3 text-sm text-right text-gray-600">₹{item.price.toFixed(2)}</td>
                                    <td className="py-3 text-sm text-right text-gray-600">{item.gstRate}%</td>
                                    <td className="py-3 text-sm text-right font-bold text-gray-800">₹{(item.price * item.qty).toFixed(2)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Totals */}
                <div className="p-6 bg-gray-50 border-t border-gray-200">
                    <div className="flex justify-end">
                        <div className="w-64 space-y-2 text-sm">
                            <div className="flex justify-between text-gray-600">
                                <span>Subtotal:</span>
                                <span className="font-medium">₹{totals.subtotal.toFixed(2)}</span>
                            </div>
                            {isInterState ? (
                                <div className="flex justify-between text-blue-600">
                                    <span>IGST:</span>
                                    <span className="font-medium">₹{totals.totalTax.toFixed(2)}</span>
                                </div>
                            ) : (
                                <>
                                    <div className="flex justify-between text-green-600">
                                        <span>CGST:</span>
                                        <span className="font-medium">₹{(totals.totalTax / 2).toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between text-green-600">
                                        <span>SGST:</span>
                                        <span className="font-medium">₹{(totals.totalTax / 2).toFixed(2)}</span>
                                    </div>
                                </>
                            )}
                            <div className="flex justify-between pt-2 border-t-2 border-gray-300 text-lg font-bold text-emerald-600">
                                <span>Grand Total:</span>
                                <span>₹{totals.grandTotal.toFixed(2)}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Payment Info */}
                <div className="p-6 bg-emerald-50 border-t border-emerald-200">
                    <div className="flex justify-between items-center">
                        <div className="text-sm text-gray-700">
                            <span className="font-bold">Payment Mode:</span> {paymentMode}
                        </div>
                        {paymentMode === 'Partial' && partialAmount && (
                            <div className="text-sm space-x-4">
                                <span className="text-green-600 font-bold">Paid: ₹{parseFloat(partialAmount).toFixed(2)}</span>
                                <span className="text-red-600 font-bold">Due: ₹{(totals.grandTotal - parseFloat(partialAmount)).toFixed(2)}</span>
                            </div>
                        )}
                        {paymentMode === 'Due' && (
                            <div className="text-sm">
                                <span className="text-red-600 font-bold">Amount Due: ₹{totals.grandTotal.toFixed(2)}</span>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-4">
                <div className="flex gap-4 justify-center">
                    <Button
                        onClick={() => handleGenerate('invoice')}
                        disabled={isProcessing}
                        className="px-8 py-4 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white font-bold rounded-lg shadow-lg transition-all text-lg"
                    >
                        {isProcessing ? '⏳ Processing...' : '✅ Generate Invoice'}
                    </Button>
                    <Button
                        onClick={() => handleGenerate('quotation')}
                        disabled={isProcessing}
                        className="px-8 py-4 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white font-bold rounded-lg shadow-lg transition-all text-lg"
                    >
                        {isProcessing ? '⏳ Processing...' : '📄 Generate Quotation'}
                    </Button>
                </div>

                {/* Secondary Actions */}
                <div className="flex gap-3 justify-center text-sm">
                    <button className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-colors">
                        🖨️ Print
                    </button>
                    <button className="px-4 py-2 bg-green-100 hover:bg-green-200 text-green-700 rounded-lg font-medium transition-colors">
                        📱 Share via WhatsApp
                    </button>
                    <button className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-colors">
                        💾 Save as Draft
                    </button>
                </div>
            </div>

            {/* Back Button */}
            <div className="flex justify-center">
                <Button
                    onClick={onBack}
                    disabled={isProcessing}
                    className="px-6 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold rounded-lg transition-all"
                >
                    ← Back to Summary
                </Button>
            </div>
        </div>
    );
}
