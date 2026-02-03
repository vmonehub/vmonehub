'use client';
import React, { useCallback } from 'react';
import { useBillingState } from '@/hooks/useBillingState';
import { useShop } from '@/context/ShopContext';
import { BillingProgress } from './BillingProgress';
import { CustomerSelectionStep } from './steps/CustomerSelectionStep';
import { AddLineItemsStep } from './steps/AddLineItemsStep';
import { BillSummaryStep } from './steps/BillSummaryStep';
import { InvoicePreviewStep } from './steps/InvoicePreviewStep';
import { Product } from './types';

export function BillingWizard() {
    const { shopDetails } = useShop();
    const billing = useBillingState();

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const getToken = () => localStorage.getItem('token');

    // Add product to cart with GST rate
    const handleAddToCart = useCallback(async (product: Product, gstRate: number) => {
        await billing.addToCart(product, gstRate);
    }, [billing]);

    // Generate Invoice
    const handleGenerateInvoice = useCallback(async () => {
        const token = getToken();
        if (!token) {
            alert('❌ Authentication required');
            return;
        }

        try {
            const res = await fetch(`${API_URL}/invoices`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    customerId: billing.customer.id,
                    customerName: billing.customer.name,
                    customerPhone: billing.customer.phone,
                    customerEmail: billing.customer.email,
                    customerAddress: billing.customer.billingAddress,
                    customerGstin: billing.customer.gstin,
                    paymentMode: billing.paymentMode,
                    amountPaid: billing.paymentMode === 'Partial' && billing.partialAmount
                        ? (parseFloat(billing.partialAmount) || 0)
                        : (billing.paymentMode === 'Due' ? 0 : billing.totals.grandTotal),
                    balanceDue: billing.paymentMode === 'Partial' && billing.partialAmount
                        ? (billing.totals.grandTotal - (parseFloat(billing.partialAmount) || 0))
                        : (billing.paymentMode === 'Due' ? billing.totals.grandTotal : 0),
                    poNumber: billing.customer.poNumber,
                    vehicleNumber: billing.customer.vehicleNumber,
                    transportMode: billing.customer.transportMode,
                    placeOfSupply: billing.customer.placeOfSupply,
                    items: billing.cart.map(item => ({
                        id: item.id,
                        name: item.name,
                        price: item.price,
                        quantity: item.qty,
                        taxRate: item.gstRate,
                        hsnCode: item.hsn,
                        unit: item.unit
                    }))
                })
            });

            if (res.ok) {
                alert('✅ Invoice Generated Successfully!');
                billing.resetBilling();
            } else {
                const err = await res.json();
                alert(`❌ Failed to generate invoice: ${err.message || 'Unknown error'}`);
            }
        } catch (e) {
            console.error(e);
            alert('❌ Error generating invoice. Please check your connection.');
        }
    }, [billing, API_URL]);

    // Generate Quotation (using same backend for now, future enhancement)
    const handleGenerateQuotation = useCallback(async () => {
        // For now, use the same invoice endpoint
        // In future, this can be extended to use a separate quotation endpoint
        alert('📄 Quotation feature coming soon! For now, generating as invoice.');
        await handleGenerateInvoice();
    }, [handleGenerateInvoice]);

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Progress Indicator */}
            <BillingProgress currentStep={billing.currentStep} />

            {/* Step Content */}
            <div className="py-6">
                {/* Step 1: Customer Intake */}
                {billing.currentStep === 1 && (
                    <CustomerSelectionStep
                        customer={billing.customer}
                        onCustomerChange={billing.setCustomer}
                        onNext={billing.nextStep}
                    />
                )}

                {/* Step 2: Add Line Items (merged product selection + editing) */}
                {billing.currentStep === 2 && (
                    <AddLineItemsStep
                        cart={billing.cart}
                        onAddToCart={handleAddToCart}
                        onUpdateQty={billing.updateQty}
                        onUpdatePrice={billing.updatePrice}
                        onRemoveItem={billing.removeItem}
                        onNext={billing.nextStep}
                        onBack={billing.prevStep}
                    />
                )}

                {/* Step 3: Review & Tax Breakup */}
                {billing.currentStep === 3 && (
                    <BillSummaryStep
                        customer={billing.customer}
                        cart={billing.cart}
                        paymentMode={billing.paymentMode}
                        partialAmount={billing.partialAmount}
                        transportDetails={{
                            poNumber: billing.customer.poNumber || '',
                            vehicleNumber: billing.customer.vehicleNumber || '',
                            transportMode: billing.customer.transportMode || '',
                            placeOfSupply: billing.customer.placeOfSupply || ''
                        }}
                        totals={billing.totals}
                        gstMode={billing.gstMode}
                        shopGstin={shopDetails.gstin}
                        onPaymentModeChange={billing.setPaymentMode}
                        onPartialAmountChange={billing.setPartialAmount}
                        onTransportDetailsChange={(details) => {
                            billing.setCustomer({
                                ...billing.customer,
                                poNumber: details.poNumber,
                                vehicleNumber: details.vehicleNumber,
                                transportMode: details.transportMode,
                                placeOfSupply: details.placeOfSupply
                            });
                        }}
                        onEditCustomer={() => billing.goToStep(1)}
                        onNext={billing.nextStep}
                        onBack={billing.prevStep}
                    />
                )}

                {/* Step 4: Preview & Generate */}
                {billing.currentStep === 4 && (
                    <InvoicePreviewStep
                        customer={billing.customer}
                        cart={billing.cart}
                        paymentMode={billing.paymentMode}
                        partialAmount={billing.partialAmount}
                        transportDetails={{
                            poNumber: billing.customer.poNumber || '',
                            vehicleNumber: billing.customer.vehicleNumber || '',
                            transportMode: billing.customer.transportMode || '',
                            placeOfSupply: billing.customer.placeOfSupply || ''
                        }}
                        totals={billing.totals}
                        invoiceId={billing.invoiceId}
                        gstMode={billing.gstMode}
                        onGenerateInvoice={handleGenerateInvoice}
                        onGenerateQuotation={handleGenerateQuotation}
                        onBack={billing.prevStep}
                    />
                )}
            </div>
        </div>
    );
}
