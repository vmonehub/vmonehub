'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle, FileText, Share2, Mail, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useBillingState } from '@/hooks/useBillingState';
import { useShop } from '@/context/ShopContext';
import { useSystemState } from '@/context/SystemStateContext';
import { BillingProgress } from './BillingProgress';
import { CustomerSelectionStep } from './steps/CustomerSelectionStep';
import { AddLineItemsStep } from './steps/AddLineItemsStep';
import {
    FinalizeBillingStep,
    BILLING_PREVIEW_PRINT_ROOT_ID,
} from './steps/FinalizeBillingStep';
import { Product, DiscountType } from './types';
import { isInterStateTransaction } from '@/utils/gstState';
import { appNotify, appPrompt } from '@/lib/appDialog';
import { printElementById } from '@/utils/print';

export function BillingWizard() {
    const router = useRouter();
    const { shopDetails } = useShop();
    const billing = useBillingState();
    const { showServerError } = useSystemState();
    const [generatedInvoiceInfo, setGeneratedInvoiceInfo] = useState<{
        id: string;
        number: string;
        type: string;
    } | null>(null);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
    const getToken = () => localStorage.getItem('token');
    const [isSharing, setIsSharing] = useState(false);
    const [actorRole, setActorRole] = useState('');
    const [stockOverrideEnabled, setStockOverrideEnabled] = useState(false);
    const [stockOverrideReason, setStockOverrideReason] = useState('');

    useEffect(() => {
        const token = getToken();
        if (!token) {
            setActorRole('');
            return;
        }
        try {
            const base64Url = token.split('.')[1] || '';
            const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
            const jsonPayload = decodeURIComponent(
                atob(base64)
                    .split('')
                    .map((char) => `%${(`00${char.charCodeAt(0).toString(16)}`).slice(-2)}`)
                    .join('')
            );
            const parsed = JSON.parse(jsonPayload);
            setActorRole(String(parsed?.role || ''));
        } catch (error) {
            setActorRole('');
        }
    }, []);

    const canOverrideNegativeStock = useMemo(() => {
        if (!shopDetails.allowNegativeStock) return false;
        return actorRole === 'TENANT_ADMIN' || actorRole === 'SUPER_ADMIN';
    }, [shopDetails.allowNegativeStock, actorRole]);

    useEffect(() => {
        if (canOverrideNegativeStock) return;
        setStockOverrideEnabled(false);
        setStockOverrideReason('');
    }, [canOverrideNegativeStock]);

    const normalizeReminderPhone = (value: unknown) => {
        const digits = String(value ?? '').replace(/\D/g, '');
        if (!digits) return '';
        return digits.length > 10 ? digits.slice(-10) : digits;
    };

    const formatCurrency = (value: unknown) =>
        `₹ ${Number(value || 0).toLocaleString('en-IN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        })}`;

    const handleShareInvoice = async (channel: 'EMAIL' | 'WHATSAPP') => {
        if (!generatedInvoiceInfo) return;
        const token = getToken();
        if (!token) {
            showServerError('Authentication required. Please log in again.');
            return;
        }

        if (channel === 'WHATSAPP') {
            const phone = normalizeReminderPhone(billing.customer?.phone);
            if (!phone) {
                appNotify('No valid customer phone number found for WhatsApp share.', 'error');
                return;
            }

            setIsSharing(true);
            try {
                const totalAmount = Number(billing.totals.grandTotal || 0);
                const paidAmount =
                    billing.billingType === 'Quotation' || billing.paymentMethod === 'Due'
                        ? 0
                        : billing.paymentMethod === 'Partial'
                            ? Number(billing.partialAmount || 0)
                            : totalAmount;
                const balanceDue = Math.max(0, totalAmount - paidAmount);
                const linkRes = await fetch(`${API_URL}/invoices/${generatedInvoiceInfo.id}/share-link`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                });
                const linkPayload = await linkRes.json().catch(() => ({}));
                if (!linkRes.ok) {
                    const msg = Array.isArray(linkPayload?.message)
                        ? linkPayload.message.join(', ')
                        : linkPayload?.message || 'Unable to generate invoice share link';
                    throw new Error(msg);
                }
                const invoiceLink =
                    linkPayload?.publicUrl ||
                    `${window.location.origin}${linkPayload?.publicPath || `/invoice/shared/${linkPayload?.token}`}`;
                const message = [
                    `Dear ${billing.customer?.name || 'Customer'},`,
                    `Please find your sales invoice ${generatedInvoiceInfo.number}.`,
                    `Invoice Amount: ${formatCurrency(totalAmount)}`,
                    `Paid: ${formatCurrency(paidAmount)}`,
                    `Balance Due: ${formatCurrency(balanceDue)}`,
                    `Download Invoice PDF: ${invoiceLink}`,
                    'Thank you.',
                ].join('\n');
                const url = `https://wa.me/91${phone}?text=${encodeURIComponent(message)}`;
                const opened = window.open(url, '_blank', 'noopener,noreferrer');
                if (!opened) {
                    appNotify('Unable to open WhatsApp. Please allow pop-ups and retry.', 'error');
                    return;
                }
                appNotify('Opening WhatsApp invoice share.', 'info');
            } catch (error: any) {
                appNotify(String(error?.message || 'Failed to create share link.'), 'error');
            } finally {
                setIsSharing(false);
            }
            return;
        }

        const defaultTarget = String(billing.customer?.email || '').trim();
        let target = defaultTarget;
        if (!target) {
            const userInput = await appPrompt('Enter customer email for sharing:', '', {
                title: 'Share Invoice',
                placeholder: 'Enter email',
                confirmLabel: 'Continue',
                required: true,
            });
            if (userInput === null) return; // User cancelled
            target = userInput.trim();
        }

        if (!target) {
            appNotify('Customer email is required to share invoice.', 'error');
            return;
        }

        setIsSharing(true);
        try {
            const body: any = { channels: [channel] };
            if (channel === 'EMAIL') body.customerEmail = target;
            else body.customerPhone = target;

            const res = await fetch(`${API_URL}/invoices/${generatedInvoiceInfo.id}/share`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(body),
            });

            const payload = await res.json().catch(() => ({}));
            if (!res.ok) {
                const msg = Array.isArray(payload?.message)
                    ? payload.message.join(', ')
                    : payload?.message || `Failed to share via ${channel}`;
                throw new Error(msg);
            }

            const successCount = Number(payload?.successCount || 0);
            if (successCount > 0) {
                alert(`✅ Successfully shared via ${channel}!`);
            } else {
                alert(`⚠️ Shared request processed, but delivery was skipped. Ensure ${channel} integration is configured in Settings.`);
            }
        } catch (error: any) {
            alert(`❌ Error: ${error?.message || `Failed to share via ${channel}`}`);
        } finally {
            setIsSharing(false);
        }
    };

    const closeShareDialogToDashboard = useCallback(() => {
        setGeneratedInvoiceInfo(null);
        billing.resetBilling();
        router.replace('/portal/dashboard');
    }, [billing, router]);

    const handlePrintGeneratedInvoice = useCallback(() => {
        const printed = printElementById(BILLING_PREVIEW_PRINT_ROOT_ID, {
            title: `Invoice ${generatedInvoiceInfo?.number || generatedInvoiceInfo?.id || 'Draft'}`,
        });
        if (!printed) {
            alert('Unable to generate print preview. Please retry.');
        }
    }, [generatedInvoiceInfo]);

    // Add product to cart with GST rate
    const handleAddToCart = useCallback(async (product: Product, gstRate: number) => {
        await billing.addToCart(product, gstRate);
    }, [billing]);

    // Generate Invoice / Quotation
    const handleGenerate = useCallback(async () => {
        const token = getToken();
        if (!token) {
            showServerError('Authentication required. Please log in again.');
            return;
        }

        const round = (val: number) => Math.round((val + Number.EPSILON) * 100) / 100;
        const grandTotal = billing.totals.grandTotal;
        const isGstMode = billing.taxMode === 'GST';
        const isCustomerSelectionDisabled =
            !isGstMode && shopDetails.nonGstBillingMode === 'CUSTOMER_DISABLED';
        const resolveDiscountAmount = (
            baseAmount: number,
            discountType: DiscountType,
            discountValue: number,
        ) => {
            if (!Number.isFinite(baseAmount) || baseAmount <= 0) return 0;
            if (!Number.isFinite(discountValue) || discountValue <= 0) return 0;
            if (discountType === 'PERCENT') {
                return Math.min(baseAmount, (baseAmount * Math.min(100, discountValue)) / 100);
            }
            if (discountType === 'AMOUNT') {
                return Math.min(baseAmount, discountValue);
            }
            return 0;
        };

        const isQuotation = billing.billingType === 'Quotation';
        if (!isQuotation && stockOverrideEnabled && !stockOverrideReason.trim()) {
            showServerError('Override reason is required when allowing negative stock.');
            return;
        }
        let finalAmountPaid = 0;
        const roundedCreditsUsed = round(Number(billing.creditsUsed || 0));
        if (isQuotation || billing.paymentMethod === 'Due') {
            finalAmountPaid = 0;
        } else if (billing.paymentMethod === 'Partial') {
            finalAmountPaid = round(Number(billing.partialAmount) || 0);
        } else {
            finalAmountPaid = round(Math.max(0, grandTotal - roundedCreditsUsed));
        }

        const finalBalanceDue = round(grandTotal - (finalAmountPaid + roundedCreditsUsed));
        const isInterState = isInterStateTransaction(
            billing.customer?.gstin,
            billing.transportDetails.placeOfSupply,
            shopDetails,
        );

        try {
            const res = await fetch(`${API_URL}/invoices`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    customerId: isCustomerSelectionDisabled ? null : billing.customer.id,
                    customerName: isCustomerSelectionDisabled
                        ? 'Walk-in Customer'
                        : billing.customer.name,
                    customerPhone: isCustomerSelectionDisabled ? '' : billing.customer.phone,
                    customerEmail: isCustomerSelectionDisabled ? '' : billing.customer.email,
                    customerAddress: isCustomerSelectionDisabled
                        ? 'Fast Counter Sale'
                        : billing.customer.billingAddress,
                    customerGstin: isGstMode ? billing.customer.gstin : undefined,
                    paymentMode: billing.paymentMethod === 'Partial'
                        ? billing.partialPaymentMode
                        : billing.paymentMethod,
                    amountPaid: finalAmountPaid,
                    creditsUsed: roundedCreditsUsed,
                    paymentRef: billing.paymentRef,
                    balanceDue: finalBalanceDue,
                    status: isQuotation ? 'QUOTATION' : 'PAID',
                    poNumber: billing.transportDetails.poNumber,
                    vehicleNumber: billing.transportDetails.vehicleNumber,
                    transportMode: billing.transportDetails.transportMode,
                    placeOfSupply: isGstMode ? billing.transportDetails.placeOfSupply : undefined,
                    placeOfDelivery: billing.transportDetails.placeOfDelivery,
                    dueDate: billing.dueDate ? billing.dueDate.toISOString() : undefined,
                    invoiceNote: billing.invoiceNote,
                    invoiceAttachments: billing.invoiceAttachments,
                    billDiscountType: billing.billDiscountType,
                    billDiscountValue: billing.billDiscountValue,
                    discountPercent: billing.totals.discountPercent,
                    discountAmount: billing.totals.discountAmount,
                    billDiscountAmount: billing.totals.billDiscountAmount,
                    itemDiscountAmount: billing.totals.itemDiscountAmount,
                    cgstTotal: isGstMode ? billing.totals.cgst : 0,
                    sgstTotal: isGstMode ? billing.totals.sgst : 0,
                    igstTotal: isGstMode ? billing.totals.igst : 0,
                    taxMode: billing.taxMode,
                    roundOff: billing.totals.roundOff ?? true,
                    stockOverride:
                        !isQuotation && stockOverrideEnabled
                            ? {
                                allowNegative: true,
                                reason: stockOverrideReason.trim(),
                            }
                            : undefined,
                    items: billing.cart.map(item => {
                        const lineTotal = (Number(item.price) || 0) * (Number(item.qty) || 0);
                        const discountType = item.itemDiscountType || 'NONE';
                        const discountValue = Number(item.itemDiscountValue) || 0;
                        const lineDiscountAmount = round(
                            resolveDiscountAmount(lineTotal, discountType, discountValue),
                        );
                        const discountedLineTotal = round(Math.max(0, lineTotal - lineDiscountAmount));

                        let itemTax = 0;
                        let baseUnitPrice = Number(item.price) || 0;
                        let baseLineSubtotal = discountedLineTotal;
                        let baseDiscountAmount = lineDiscountAmount;

                        if (!isGstMode) {
                            itemTax = 0;
                        } else if (shopDetails.gstMode === 'exclusive') {
                            itemTax = (discountedLineTotal * (Number(item.gstRate) || 0)) / 100;
                        } else {
                            itemTax = (discountedLineTotal * (Number(item.gstRate) || 0)) / (100 + (Number(item.gstRate) || 0));
                            baseLineSubtotal = discountedLineTotal - itemTax;
                            baseUnitPrice = baseUnitPrice / (1 + (Number(item.gstRate) || 0) / 100);
                            baseDiscountAmount = lineDiscountAmount / (1 + (Number(item.gstRate) || 0) / 100);
                        }

                        return {
                            id: item.id,
                            sku: item.sku,
                            name: item.name,
                            price: round(baseUnitPrice),
                            quantity: item.qty,
                            taxRate: isGstMode ? item.gstRate : 0,
                            discountType,
                            discountValue: round(discountValue),
                            discountAmount: round(baseDiscountAmount),
                            cgst: !isGstMode ? 0 : isInterState ? 0 : round(itemTax / 2),
                            sgst: !isGstMode ? 0 : isInterState ? 0 : round(itemTax / 2),
                            igst: !isGstMode ? 0 : isInterState ? round(itemTax) : 0,
                            hsnCode: isGstMode ? item.hsn : undefined,
                            unit: item.unit,
                            total: round(baseLineSubtotal + itemTax)
                        };
                    })
                })
            });

            if (res.ok) {
                const data = await res.json();
                const generatedId = String(data?.id || billing.invoiceId || '').trim();
                const generatedNumber = String(
                    data?.number || data?.invoiceNumber || generatedId || 'DRAFT',
                ).trim();
                setGeneratedInvoiceInfo({
                    id: generatedId,
                    number: generatedNumber,
                    type: billing.billingType
                });
            } else {
                const err = await res.json().catch(() => ({}));
                const errorMessage = Array.isArray(err?.message)
                    ? err.message.join(', ')
                    : err?.message || 'Unknown error';

                if (err?.code === 'INSUFFICIENT_STOCK' && Array.isArray(err?.shortages)) {
                    const shortageText = err.shortages
                        .slice(0, 3)
                        .map((shortage: any) => {
                            const itemName = String(shortage?.itemName || shortage?.itemId || 'Item');
                            const requiredQty = Number(shortage?.requiredQty || 0).toFixed(2);
                            const availableQty = Number(shortage?.availableQty || 0).toFixed(2);
                            const unit = String(shortage?.unit || '').trim();
                            return `${itemName} (${availableQty}/${requiredQty}${unit ? ` ${unit}` : ''})`;
                        })
                        .join(', ');
                    const overrideHint =
                        err?.canOverride && canOverrideNegativeStock
                            ? ' Enable admin override and add a reason to continue.'
                            : '';
                    showServerError(
                        `${errorMessage}${shortageText ? ` Shortage: ${shortageText}.` : ''}${overrideHint}`,
                    );
                } else {
                    showServerError(`Failed to generate ${billing.billingType}: ${errorMessage}`);
                }
            }
        } catch (e) {
            console.error(e);
            showServerError('Error generating document. Please check your connection.');
        }
    }, [
        API_URL,
        billing,
        canOverrideNegativeStock,
        shopDetails,
        showServerError,
        stockOverrideEnabled,
        stockOverrideReason,
    ]);

    return (
        <div className="flex flex-col min-h-[85dvh] lg:h-full w-full bg-[var(--bg-primary)] rounded-xl shadow-sm border border-[var(--card-border)] lg:overflow-hidden relative print:border-none print:shadow-none print:rounded-none">
            {/* Progress Indicator */}
            <div className="print:hidden">
                <BillingProgress currentStep={billing.currentStep} />
            </div>

            {/* Step Content */}
            <div className="flex-1 overflow-y-auto lg:overflow-hidden print:overflow-visible">
                {/* Step 1: Customer Intake */}
                {billing.currentStep === 1 && (
                    <CustomerSelectionStep
                        customer={billing.customer}
                        onCustomerChange={billing.setCustomer}
                        onNext={billing.nextStep}
                        billingTaxMode={billing.billingTaxMode}
                        nonGstSubMode={billing.nonGstSubMode}
                        onBillingTaxModeChange={billing.setBillingTaxMode}
                        onNonGstSubModeChange={billing.setNonGstSubMode}
                        isRuntimeTaxModeEnabled={shopDetails.isRuntimeTaxModeEnabled}
                    />
                )}

                {/* Step 2: Add Line Items */}
                {billing.currentStep === 2 && (
                    <div className="h-full">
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
                            onNext={billing.nextStep}
                            onBack={billing.prevStep}
                            roundOff={billing.roundOff}
                            onRoundOffChange={billing.setRoundOff}
                            isBillDiscountEnabled={billing.isBillDiscountEnabled}
                            onIsBillDiscountEnabledChange={billing.setIsBillDiscountEnabled}
                        />
                    </div>
                )}

                {/* Step 3: Finalize (Merged Review & Preview) */}
                {billing.currentStep === 3 && (
                    <div className="h-full">
                        <FinalizeBillingStep
                            customer={billing.customer}
                            cart={billing.cart}
                            paymentMethod={billing.paymentMethod}
                            partialAmount={billing.partialAmount}
                            partialPaymentMode={billing.partialPaymentMode}
                            creditsUsed={billing.creditsUsed}
                            paymentRef={billing.paymentRef}
                            billingType={billing.billingType}
                            tandc={billing.tandc}
                            transportDetails={billing.transportDetails}
                            totals={billing.totals}
                            invoiceId={generatedInvoiceInfo?.id || billing.invoiceId}
                            invoiceNumber={generatedInvoiceInfo?.number || billing.invoiceId}
                            gstMode={billing.gstMode}
                            allowNegativeStockSetting={shopDetails.allowNegativeStock}
                            canOverrideNegativeStock={canOverrideNegativeStock}
                            stockOverrideEnabled={stockOverrideEnabled}
                            stockOverrideReason={stockOverrideReason}
                            dueDate={billing.dueDate}
                            invoiceNote={billing.invoiceNote}
                            onDueDateChange={billing.setDueDate}
                            onPaymentMethodChange={billing.setPaymentMethod}
                            onPartialAmountChange={billing.setPartialAmount}
                            onPartialPaymentModeChange={billing.setPartialPaymentMode}
                            onCreditsUsedChange={billing.setCreditsUsed}
                            onPaymentRefChange={billing.setPaymentRef}
                            onBillingTypeChange={billing.setBillingType}
                            onTandcChange={billing.setTandc}
                            onTransportDetailsChange={billing.setTransportDetails}
                            onStockOverrideEnabledChange={setStockOverrideEnabled}
                            onStockOverrideReasonChange={setStockOverrideReason}
                            onGenerate={handleGenerate}
                            onBack={billing.prevStep}
                            onEditDetails={() => billing.goToStep(2)}
                        />
                    </div>
                )}
            </div>

            {/* Post-Generation Success Overlay */}
            {generatedInvoiceInfo && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm print:hidden">
                    <div className="relative bg-[var(--card-bg)] rounded-3xl shadow-2xl border border-[var(--card-border)] w-full max-w-md p-8 text-center m-4 animate-in fade-in zoom-in-95">
                        <button
                            type="button"
                            onClick={closeShareDialogToDashboard}
                            aria-label="Close and go to dashboard"
                            className="absolute top-4 right-4 p-2 rounded-lg border border-[var(--card-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors"
                        >
                            <X size={16} />
                        </button>
                        <div className="w-20 h-20 bg-[var(--bg-secondary)] text-[var(--primary)] border border-[var(--card-border)] rounded-full flex items-center justify-center mx-auto mb-6">
                            <CheckCircle size={40} />
                        </div>
                        <h2 className="text-2xl font-black text-[var(--text-primary)] mb-2">
                            {generatedInvoiceInfo.type} Generated!
                        </h2>
                        <p className="text-sm font-medium text-[var(--text-secondary)] mb-8">
                            Document <span className="font-bold text-[var(--text-primary)]">#{generatedInvoiceInfo.number || generatedInvoiceInfo.id}</span> has been successfully saved to your system.
                        </p>

                        <div className="space-y-3">
                            <button
                                onClick={handlePrintGeneratedInvoice}
                                className="w-full h-12 flex items-center justify-center gap-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white rounded-xl font-bold tracking-wider transition-colors"
                            >
                                <FileText size={18} />
                                Print Document
                            </button>
                            <div className="grid grid-cols-2 gap-3">
                                <button
                                    onClick={() => handleShareInvoice('WHATSAPP')}
                                    disabled={isSharing}
                                    className="h-12 flex items-center justify-center gap-2 border border-[var(--card-border)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)] rounded-xl font-bold transition-colors disabled:opacity-50"
                                >
                                    <Share2 size={16} />
                                    WhatsApp
                                </button>
                                <button
                                    onClick={() => handleShareInvoice('EMAIL')}
                                    disabled={isSharing}
                                    className="h-12 flex items-center justify-center gap-2 border border-[var(--card-border)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)] rounded-xl font-bold transition-colors disabled:opacity-50"
                                >
                                    <Mail size={16} />
                                    Email
                                </button>
                            </div>
                        </div>

                        <button
                            onClick={() => {
                                setGeneratedInvoiceInfo(null);
                                billing.resetBilling();
                            }}
                            className="mt-8 text-sm font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                        >
                            Start New Billing
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
