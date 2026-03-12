'use client';
import React, { useEffect, useState, useCallback } from 'react';
import { FileEdit, Save, X, ChevronRight, ChevronLeft, User, Package } from 'lucide-react';
import { PortalModal } from '@/components/ui/PortalModal';
import { CustomerSelectionStep } from '../steps/CustomerSelectionStep';
import { AddLineItemsStep } from '../steps/AddLineItemsStep';
import { useBillingState } from '@/hooks/useBillingState';
import { Button } from '@/components/ui/Button';
import { appNotify } from '@/lib/appDialog';
import { useSystemState } from '@/context/SystemStateContext';
import { useShop } from '@/context/ShopContext';

interface EditInvoiceModalProps {
    isOpen: boolean;
    onClose: () => void;
    invoice: any;
    onUpdate: () => void;
}

export function EditInvoiceModal({ isOpen, onClose, invoice, onUpdate }: EditInvoiceModalProps) {
    const billing = useBillingState();
    const { showServerError } = useSystemState();
    const { shopDetails } = useShop();
    const [isSaving, setIsSaving] = useState(false);
    const [step, setStep] = useState(1); // 1: Customer, 2: Items

    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
    const getToken = () => localStorage.getItem('token');

    useEffect(() => {
        if (isOpen && invoice) {
            billing.loadInvoice(invoice);
            setStep(1);
        }
    }, [isOpen, invoice]);

    const handleSave = async () => {
        if (billing.cart.length === 0) {
            appNotify('Invoice must have at least one item.', 'error');
            return;
        }

        const token = getToken();
        if (!token) {
            showServerError('Authentication required. Please log in again.');
            return;
        }

        setIsSaving(true);
        try {
            const payload = {
                customerId: billing.customer.id,
                customerName: billing.customer.name,
                customerPhone: billing.customer.phone,
                customerEmail: billing.customer.email,
                customerAddress: billing.customer.billingAddress,
                customerGstin: billing.customer.gstin,
                placeOfSupply: billing.transportDetails.placeOfSupply,
                placeOfDelivery: billing.transportDetails.placeOfDelivery,
                poNumber: billing.transportDetails.poNumber,
                vehicleNumber: billing.transportDetails.vehicleNumber,
                transportMode: billing.transportDetails.transportMode,
                invoiceNote: billing.invoiceNote,
                invoiceAttachments: billing.invoiceAttachments,
                billDiscountType: billing.billDiscountType,
                billDiscountValue: billing.billDiscountValue,
                roundOff: billing.roundOff,
                items: billing.cart.map(item => ({
                    id: String(item.id).startsWith('loaded-') ? String(item.id).replace('loaded-', '') : item.id,
                    itemId: String(item.id).startsWith('loaded-') ? null : item.id,
                    name: item.name,
                    quantity: item.qty,
                    price: item.price,
                    taxRate: item.gstRate,
                    hsnCode: item.hsn,
                    unit: item.unit,
                    discountType: item.itemDiscountType,
                    discountValue: item.itemDiscountValue,
                }))
            };

            const res = await fetch(`${API_URL}/invoices/${invoice.id}`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(payload),
            });

            if (res.ok) {
                appNotify('Invoice updated successfully!', 'success');
                onUpdate();
                onClose();
            } else {
                const err = await res.json();
                showServerError(err.message || 'Failed to update invoice');
            }
        } catch (error) {
            console.error('Update error:', error);
            showServerError('An error occurred while updating the invoice.');
        } finally {
            setIsSaving(false);
        }
    };

    const handleAddToCart = useCallback(async (product: any, gstRate: number) => {
        await billing.addToCart(product, gstRate);
    }, [billing]);

    return (
        <PortalModal isOpen={isOpen} onClose={onClose} size="full">
            <div className="flex flex-col h-full w-full bg-[var(--bg-primary)] overflow-hidden">
                {/* Header with Steps & Actions */}
                <div className="flex flex-col sm:flex-row items-center justify-between px-6 py-4 gap-6 border-b border-[var(--card-border)] bg-[var(--bg-secondary)] shadow-sm z-20 shrink-0">
                    <div className="flex items-center gap-4">
                        <div className="hidden lg:flex items-center justify-center w-12 h-12 rounded-2xl bg-[var(--primary)]/10 text-[var(--primary)]">
                            <FileEdit size={24} />
                        </div>
                        <div>
                            <h2 className="text-xl font-black text-[var(--text-primary)] leading-tight">Edit Invoice</h2>
                            <p className="text-xs font-mono font-bold text-[var(--text-muted)] uppercase tracking-widest flex items-center gap-2">
                                {invoice?.number || 'New Draft'}
                                <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-600 text-[10px] font-black tracking-normal lowercase border border-amber-500/20">
                                    restricted edit
                                </span>
                            </p>
                        </div>
                    </div>

                    <div className="flex bg-[var(--bg-primary)] p-1 rounded-2xl border border-[var(--card-border)] shadow-inner">
                        <button
                            onClick={() => setStep(1)}
                            className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold transition-all duration-300 ${step === 1 ? 'bg-[var(--primary)] text-white shadow-lg' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]'}`}
                        >
                            <User size={18} />
                            <span className="tracking-tight whitespace-nowrap">Customer Info</span>
                        </button>
                        <button
                            onClick={() => setStep(2)}
                            className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold transition-all duration-300 ${step === 2 ? 'bg-[var(--primary)] text-white shadow-lg' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]'}`}
                        >
                            <Package size={18} />
                            <span className="tracking-tight whitespace-nowrap">Item Details</span>
                        </button>
                    </div>

                    <div className="flex items-center gap-3 w-full sm:w-auto">
                        <button
                            onClick={onClose}
                            className="flex items-center justify-center w-10 h-10 rounded-xl bg-rose-50 text-rose-500 hover:bg-rose-100 border border-rose-100 transition-all"
                            title="Discard"
                        >
                            <X size={18} />
                        </button>
                        <Button
                            onClick={handleSave}
                            disabled={isSaving}
                            className="flex-1 sm:flex-none h-11 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white font-black uppercase text-[10px] tracking-widest px-8 shadow-neon relative overflow-hidden group rounded-xl"
                        >
                            <span className="relative z-10 flex items-center gap-2">
                                {isSaving ? 'Saving Changes...' : 'Update Invoice'}
                                {!isSaving && <Save size={16} />}
                            </span>
                        </Button>
                    </div>
                </div>

                {/* Content Area */}
                <div className="flex-1 overflow-y-auto bg-transparent relative">
                    <div className="h-full">
                        {step === 1 ? (
                            <div className="max-w-5xl mx-auto h-full animate-in fade-in slide-in-from-bottom-4 duration-500">
                                <CustomerSelectionStep
                                    customer={billing.customer}
                                    onCustomerChange={billing.setCustomer}
                                    onNext={() => setStep(2)}
                                    hideFooter={true}
                                    isEdit={true}
                                    billingTaxMode={(billing as any).taxMode || 'GST'}
                                    nonGstSubMode={(billing as any).nonGstSubMode || 'WITH_CUSTOMER'}
                                    onBillingTaxModeChange={() => { }}
                                    onNonGstSubModeChange={() => { }}
                                    isRuntimeTaxModeEnabled={false}
                                />
                            </div>
                        ) : (
                            <div className="h-full animate-in fade-in slide-in-from-bottom-4 duration-500">
                                <AddLineItemsStep
                                    customer={billing.customer}
                                    cart={billing.cart}
                                    onAddToCart={handleAddToCart}
                                    onUpdateQty={billing.updateQty}
                                    onUpdatePrice={billing.updatePrice}
                                    onUpdateItem={billing.updateItem}
                                    onRemoveItem={billing.removeItem}
                                    onClearCart={billing.clearCart}
                                    billDiscountType={billing.billDiscountType}
                                    billDiscountValue={billing.billDiscountValue}
                                    billDiscountSource={billing.billDiscountSource}
                                    onBillDiscountTypeChange={billing.setBillDiscountType}
                                    onBillDiscountValueChange={billing.setBillDiscountValue}
                                    invoiceNote={billing.invoiceNote}
                                    onInvoiceNoteChange={billing.setInvoiceNote}
                                    invoiceAttachments={billing.invoiceAttachments}
                                    onInvoiceAttachmentsChange={billing.setInvoiceAttachments}
                                    onNext={handleSave}
                                    onBack={() => setStep(1)}
                                    hideFooter={true}
                                    isEdit={true}
                                    roundOff={billing.roundOff}
                                    onRoundOffChange={billing.setRoundOff}
                                    isBillDiscountEnabled={billing.isBillDiscountEnabled}
                                    onIsBillDiscountEnabledChange={billing.setIsBillDiscountEnabled}
                                />
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer Summary (Premium View) */}
                <div className="px-8 py-6 border-t border-[var(--card-border)] bg-[var(--bg-secondary)]/50 flex flex-col sm:flex-row justify-between items-center gap-6">
                    <div className="flex flex-wrap justify-center sm:justify-start gap-8">
                        <div className="flex flex-col">
                            <span className="text-[10px] uppercase font-black text-[var(--text-muted)] tracking-wider mb-1">Taxable Subtotal</span>
                            <span className="font-black text-xl text-[var(--text-primary)] leading-none tabular-nums">₹{billing.totals.subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>
                        <div className="flex flex-col">
                            <span className="text-[10px] uppercase font-black text-[var(--text-muted)] tracking-wider mb-1">Tax Component</span>
                            <span className="font-black text-xl text-[var(--text-primary)] leading-none tabular-nums">₹{billing.totals.totalTax.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>
                        <div className="flex flex-col">
                            <span className="text-[10px] uppercase font-black text-emerald-500 tracking-wider mb-1">Savings/Discount</span>
                            <span className="font-black text-xl text-emerald-600 leading-none tabular-nums">-₹{billing.totals.discountAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>
                    </div>
                    <div className="w-full sm:w-auto text-right bg-[var(--primary)]/5 px-6 py-3 rounded-2xl border border-[var(--primary)]/10">
                        <div className="text-[10px] uppercase font-black text-[var(--primary)] tracking-widest mb-1.5 opacity-70">Final Net Amount</div>
                        <div className="w-full min-w-[220px] text-right text-4xl font-black text-[var(--primary)] leading-none flex items-baseline justify-end gap-1 tabular-nums">
                            <span className="text-xl">₹</span>
                            <span>{billing.totals.grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>
                    </div>
                </div>
            </div>
        </PortalModal>
    );
}
