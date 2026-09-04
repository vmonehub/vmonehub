'use client';
import React, { useState } from 'react';
import { Customer, CartItem, TransportDetails, BillingTotals } from '../types';
import { Button } from '@/components/ui/Button';
import { useShop } from '@/context/ShopContext';
import { Printer, Share2, Save, FileText, ArrowLeft, CheckCircle, File } from 'lucide-react';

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
    const currentDate = new Date().toLocaleString('en-IN');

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
                <h2 className="text-2xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>Invoice Preview</h2>
                <p style={{ color: 'var(--text-secondary)' }}>Review and generate your invoice or quotation</p>
            </div>

            {/* Invoice Preview */}
            <div className="bg-white rounded-xl shadow-lg border-2 border-gray-200 overflow-hidden">
                {/* Invoice Header */}
                <div className="bg-[var(--primary)] text-white p-6">
                    <div className="flex justify-between items-start">
                        <div>
                            <h1 className="text-3xl font-bold mb-1">{shopDetails.name || 'Your Business'}</h1>
                            {shopDetails.address && <p className="text-white/80 text-sm">{shopDetails.address}</p>}
                            {shopDetails.gstin && <p className="text-white/80 text-sm">GSTIN: {shopDetails.gstin}</p>}
                            {shopDetails.phone && <p className="text-white/80 text-sm">Phone: {shopDetails.phone}</p>}
                        </div>
                        <div className="text-right">
                            <div className="bg-white text-[var(--primary)] px-4 py-2 rounded-lg font-bold text-lg">
                                {invoiceId}
                            </div>
                            <div className="text-white/80 text-xs mt-2">{currentDate}</div>
                        </div>
                    </div>
                </div>

                {/* Customer & Transport Details */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 border-b" style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--card-border)' }}>
                    <div>
                        <h3 className="font-bold text-sm mb-2" style={{ color: 'var(--text-muted)' }}>BILL TO:</h3>
                        <div className="text-sm space-y-1">
                            <div className="font-bold" style={{ color: 'var(--text-primary)' }}>{customer.name}</div>
                            {customer.phone && <div style={{ color: 'var(--text-secondary)' }}>Phone: {customer.phone}</div>}
                            {customer.gstin && <div style={{ color: 'var(--text-secondary)' }}>GSTIN: {customer.gstin}</div>}
                            {customer.billingAddress && <div style={{ color: 'var(--text-secondary)' }}>{customer.billingAddress}</div>}
                        </div>
                    </div>
                    {(transportDetails.poNumber || transportDetails.vehicleNumber) && (
                        <div>
                            <h3 className="font-bold text-sm mb-2" style={{ color: 'var(--text-muted)' }}>TRANSPORT DETAILS:</h3>
                            <div className="text-sm space-y-1" style={{ color: 'var(--text-secondary)' }}>
                                {transportDetails.poNumber && <div>PO Number: {transportDetails.poNumber}</div>}
                                {transportDetails.vehicleNumber && <div>Vehicle: {transportDetails.vehicleNumber}</div>}
                                <div>Mode: {transportDetails.transportMode}</div>
                                <div>Place of Supply: {transportDetails.placeOfSupply}</div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Items Table */}
                <div className="p-6" style={{ backgroundColor: 'var(--card-bg)' }}>
                    <table className="w-full">
                        <thead>
                            <tr className="border-b-2" style={{ borderColor: 'var(--card-border)' }}>
                                <th className="text-left py-2 text-sm font-bold" style={{ color: 'var(--text-muted)' }}>#</th>
                                <th className="text-left py-2 text-sm font-bold" style={{ color: 'var(--text-muted)' }}>Product</th>
                                <th className="text-right py-2 text-sm font-bold" style={{ color: 'var(--text-muted)' }}>HSN</th>
                                <th className="text-right py-2 text-sm font-bold" style={{ color: 'var(--text-muted)' }}>Qty</th>
                                <th className="text-right py-2 text-sm font-bold" style={{ color: 'var(--text-muted)' }}>Rate</th>
                                <th className="text-right py-2 text-sm font-bold" style={{ color: 'var(--text-muted)' }}>GST%</th>
                                <th className="text-right py-2 text-sm font-bold" style={{ color: 'var(--text-muted)' }}>Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            {cart.map((item, index) => (
                                <tr key={item.id} className="border-b" style={{ borderColor: 'var(--card-border)' }}>
                                    <td className="py-3 text-sm" style={{ color: 'var(--text-secondary)' }}>{index + 1}</td>
                                    <td className="py-3 text-sm" style={{ color: 'var(--text-primary)' }}>{item.name}</td>
                                    <td className="py-3 text-sm text-right" style={{ color: 'var(--text-secondary)' }}>{item.hsn || '-'}</td>
                                    <td className="py-3 text-sm text-right" style={{ color: 'var(--text-secondary)' }}>{item.qty} {item.unit}</td>
                                    <td className="py-3 text-sm text-right" style={{ color: 'var(--text-secondary)' }}>₹{Number(item.price).toFixed(2)}</td>
                                    <td className="py-3 text-sm text-right" style={{ color: 'var(--text-secondary)' }}>{item.gstRate}%</td>
                                    <td className="py-3 text-sm text-right font-bold" style={{ color: 'var(--text-primary)' }}>₹{(Number(item.price) * Number(item.qty)).toFixed(2)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Totals */}
                <div className="p-6 border-t" style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--card-border)' }}>
                    <div className="flex justify-end">
                        <div className="w-64 space-y-2 text-sm">
                            <div className="flex justify-between">
                                <span style={{ color: 'var(--text-secondary)' }}>Subtotal:</span>
                                <span className="font-medium" style={{ color: 'var(--text-primary)' }}>₹{totals.subtotal.toFixed(2)}</span>
                            </div>
                            {isInterState ? (
                                <div className="flex justify-between text-teal-500">
                                    <span>IGST:</span>
                                    <span className="font-medium">₹{totals.igst.toFixed(2)}</span>
                                </div>
                            ) : (
                                <>
                                    <div className="flex justify-between" style={{ color: 'var(--primary)' }}>
                                        <span>CGST:</span>
                                        <span className="font-medium">₹{totals.cgst.toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between" style={{ color: 'var(--primary)' }}>
                                        <span>SGST:</span>
                                        <span className="font-medium">₹{totals.sgst.toFixed(2)}</span>
                                    </div>
                                </>
                            )}
                            <div className="flex justify-between pt-2 border-t-2 text-lg font-bold" style={{ borderColor: 'var(--card-border)', color: 'var(--primary)' }}>
                                <span>Grand Total:</span>
                                <span>₹{totals.grandTotal.toFixed(2)}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Payment Info */}
                <div className="p-6 border-t" style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--card-border)' }}>
                    <div className="flex justify-between items-center">
                        <div className="text-sm" style={{ color: 'var(--text-primary)' }}>
                            <span className="font-bold">Payment Mode:</span> {paymentMode}
                        </div>
                        {paymentMode === 'Partial' && partialAmount && (
                            <div className="text-sm space-x-4">
                                <span className="font-bold text-[var(--primary)]">Paid: ₹{parseFloat(partialAmount).toFixed(2)}</span>
                                <span className="font-bold text-red-500">Due: ₹{(totals.grandTotal - parseFloat(partialAmount)).toFixed(2)}</span>
                            </div>
                        )}
                        {paymentMode === 'Due' && (
                            <div className="text-sm">
                                <span className="font-bold text-red-500">Amount Due: ₹{totals.grandTotal.toFixed(2)}</span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Bank Details */}
                {shopDetails.bankDetails && shopDetails.bankDetails.accountNumber && (
                    <div className="p-6 border-t" style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--card-border)' }}>
                        <h3 className="font-bold text-sm mb-2" style={{ color: 'var(--text-muted)' }}>BANK DETAILS:</h3>
                        <div className="grid grid-cols-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
                            <div>
                                <span className="font-medium" style={{ color: 'var(--text-primary)' }}>Bank Name:</span> {shopDetails.bankDetails.bankName}
                            </div>
                            <div>
                                <span className="font-medium" style={{ color: 'var(--text-primary)' }}>Account No:</span> {shopDetails.bankDetails.accountNumber}
                            </div>
                            <div>
                                <span className="font-medium" style={{ color: 'var(--text-primary)' }}>IFSC Code:</span> {shopDetails.bankDetails.ifscCode}
                            </div>
                            <div>
                                <span className="font-medium" style={{ color: 'var(--text-primary)' }}>Branch:</span> {shopDetails.bankDetails.branchName}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Action Buttons */}
            <div className="space-y-4">
                <div className="flex gap-4 justify-center">
                    <Button
                        variant="cosmos"
                        onClick={() => handleGenerate('invoice')}
                        disabled={isProcessing}
                        className="px-10 h-14 text-white font-bold rounded-xl shadow-xl transition-all text-xl"
                        leftIcon={isProcessing ? null : <CheckCircle size={24} />}
                    >
                        {isProcessing ? '⏳ Processing...' : 'Generate Invoice'}
                    </Button>
                    <Button
                        variant="ghost"
                        onClick={() => handleGenerate('quotation')}
                        disabled={isProcessing}
                        className="px-10 h-14 border-2 border-teal-200 text-teal-600 hover:bg-teal-50 font-bold rounded-xl shadow-lg transition-all text-xl"
                        leftIcon={isProcessing ? null : <File size={24} />}
                    >
                        {isProcessing ? '⏳ Processing...' : 'Generate Quotation'}
                    </Button>
                </div>

                {/* Secondary Actions */}
                <div className="flex gap-3 justify-center text-sm">
                    <Button
                        variant="ghost"
                        size="sm"
                        className="bg-gray-50 border border-gray-200 text-gray-600 font-bold h-9 px-4"
                        leftIcon={<Printer size={16} />}
                    >
                        Print
                    </Button>
                    <Button
                        variant="ghost"
                        size="sm"
                        className="bg-[var(--bg-secondary)] border border-[var(--card-border)] text-[var(--primary)] font-bold h-9 px-4 hover:bg-[var(--hover-overlay)]"
                        leftIcon={<Share2 size={16} />}
                    >
                        Share via WhatsApp
                    </Button>
                    <Button
                        variant="ghost"
                        size="sm"
                        className="bg-gray-50 border border-gray-200 text-gray-600 font-bold h-9 px-4"
                        leftIcon={<Save size={16} />}
                    >
                        Save as Draft
                    </Button>
                </div>
            </div>

            {/* Back Button */}
            <div className="flex justify-center">
                <Button
                    variant="ghost"
                    onClick={onBack}
                    disabled={isProcessing}
                    className="px-6 text-gray-500 hover:text-gray-900 font-bold"
                    leftIcon={<ArrowLeft size={16} />}
                >
                    Back to Summary
                </Button>
            </div>
        </div>
    );
}
