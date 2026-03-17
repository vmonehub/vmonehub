'use client';
import React, { useEffect, useState } from 'react';
import { Customer, CartItem, TransportDetails, BillingTotals, TransportMode, PaymentMethod, BillingType } from '../types';
import { Button } from '@/components/ui/Button';
import { Switch } from '@/components/ui/Switch';
import { useShop } from '@/context/ShopContext';
import { OriginalInvoiceDocument } from '@/components/invoices/OriginalInvoiceDocument';
import {
    Printer, Share2, Save, FileText, ArrowLeft, CheckCircle, File,
    Truck, Train, Plane, Ship, MapPin, CreditCard, QrCode, Banknote,
    ChevronLeft, Settings, Info, Download, Mail, Send, Eye
} from 'lucide-react';
import {
    isInterStateTransaction,
    resolveBuyerPlaceOfSupply,
    resolveDefaultPlaceOfSupply,
} from '@/utils/gstState';
import {
    normalizePaymentProfile,
} from '@/utils/paymentProfile';

interface FinalizeBillingStepProps {
    customer: Customer;
    cart: CartItem[];
    paymentMethod: PaymentMethod;
    partialAmount: string;
    partialPaymentMode?: string;
    creditsUsed: number;
    paymentRef: string;
    billingType: BillingType;
    tandc: boolean;
    transportDetails: TransportDetails;
    totals: BillingTotals;
    invoiceId: string;
    invoiceNumber?: string;
    gstMode: string;
    allowNegativeStockSetting: boolean;
    canOverrideNegativeStock: boolean;
    stockOverrideEnabled: boolean;
    stockOverrideReason: string;
    dueDate: Date | null;
    invoiceNote: string;
    onDueDateChange: (date: Date | null) => void;
    onPaymentMethodChange: (method: PaymentMethod) => void;
    onPartialAmountChange: (val: string) => void;
    onPartialPaymentModeChange: (val: string) => void;
    onCreditsUsedChange: (val: number) => void;
    onPaymentRefChange: (val: string) => void;
    onBillingTypeChange: (type: BillingType) => void;
    onTandcChange: (val: boolean) => void;
    onTransportDetailsChange: (details: TransportDetails) => void;
    onStockOverrideEnabledChange: (enabled: boolean) => void;
    onStockOverrideReasonChange: (reason: string) => void;
    onGenerate: () => Promise<void>;
    onBack: () => void;
    onEditDetails: () => void;
}

export const BILLING_PREVIEW_PRINT_ROOT_ID = 'billing-finalize-preview-print-root';
const INVOICE_COPY_VARIANTS = [
    { key: 'original', label: 'ORIGINAL FOR RECIPIENT' },
    { key: 'duplicate', label: 'DUPLICATE' },
    { key: 'triplicate', label: 'TRIPLICATE' },
] as const;
const INVOICE_COPY_PAGE_BREAK_STYLE = `
    @media print {
        .invoice-copy-page-break {
            page-break-after: always;
            break-after: page;
        }
        .invoice-copy-page-break:last-child {
            page-break-after: auto;
            break-after: auto;
        }
    }
`;

export function FinalizeBillingStep({
    customer,
    cart,
    paymentMethod,
    partialAmount,
    partialPaymentMode,
    creditsUsed,
    paymentRef,
    billingType,
    tandc,
    transportDetails,
    totals,
    invoiceId,
    invoiceNumber,
    gstMode,
    allowNegativeStockSetting,
    canOverrideNegativeStock,
    stockOverrideEnabled,
    stockOverrideReason,
    onPaymentMethodChange,
    onPartialAmountChange,
    onPartialPaymentModeChange,
    onCreditsUsedChange,
    onPaymentRefChange,
    onBillingTypeChange,
    onTandcChange,
    onTransportDetailsChange,
    onStockOverrideEnabledChange,
    onStockOverrideReasonChange,
    dueDate,
    invoiceNote,
    onDueDateChange,
    onGenerate,
    onBack,
    onEditDetails
}: FinalizeBillingStepProps) {
    const { shopDetails } = useShop();
    const normalizePaperSize = (value: unknown): 'thermal' | 'a4' | 'a5' => {
        const normalized = String(value || '').trim().toLowerCase();
        if (normalized === 'thermal' || normalized === 'a4' || normalized === 'a5') {
            return normalized as 'thermal' | 'a4' | 'a5';
        }
        return 'a4';
    };
    const selectedPaperSize = normalizePaperSize(shopDetails.paperSize);
    const isThermalPrint = selectedPaperSize === 'thermal';
    const isA5Print = selectedPaperSize === 'a5';
    const previewHeaderWidthClass = isThermalPrint
        ? 'max-w-[360px]'
        : isA5Print
            ? 'max-w-[620px]'
            : 'max-w-[800px]';
    const roundMoney = (value: number) =>
        Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
    const formatMoney = (value: number) =>
        roundMoney(value).toLocaleString('en-IN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });
    const [isProcessing, setIsProcessing] = useState(false);
    const [creditLimitOverride, setCreditLimitOverride] = useState(false);
    const [useCredits, setUseCredits] = useState(creditsUsed > 0);
    const availableCredit = roundMoney(Number(
        customer.totalAvailableCredit ?? customer.totalCreditBalance ?? 0,
    ));
    const roundedCreditsUsed = roundMoney(creditsUsed);
    const cashPaidForSummary = paymentMethod === 'Partial'
        ? Number(partialAmount) || 0
        : paymentMethod === 'Due'
            ? 0
            : totals.grandTotal - roundedCreditsUsed;
    const totalPaidForSummary = roundMoney(Math.max(0, cashPaidForSummary + roundedCreditsUsed));
    const balanceDueForSummary = roundMoney(Math.max(0, totals.grandTotal - totalPaidForSummary));

    // Credit Limit calculations based on the new invoice total and amount paid
    const cashPaidAmount = paymentMethod === 'Due' ? 0 :
        paymentMethod === 'Partial' ? (Number(partialAmount) || 0) :
            totals.grandTotal;

    // Effective amount paid includes credits
    const totalEffectivePaid = cashPaidAmount + roundedCreditsUsed;
    const addedToOutstanding = Math.max(0, totals.grandTotal - totalEffectivePaid);

    const newOutstandingBalance = (customer.totalOutstanding || 0) + addedToOutstanding;
    const isOverLimit = Boolean(!customer.isWalkin && customer.creditLimit !== undefined && customer.creditLimit > 0 && newOutstandingBalance > customer.creditLimit);

    const isGstMode = String(shopDetails.taxMode || 'GST').toUpperCase() !== 'NON_GST';
    const paymentProfile = normalizePaymentProfile(
        {
            ...(shopDetails.paymentProfile || {}),
            bankDetails: {
                ...(shopDetails.paymentProfile?.bankDetails || {}),
                bankAccountName:
                    shopDetails.paymentProfile?.bankDetails?.bankAccountName
                    || shopDetails.bankDetails?.bankAccountName
                    || '',
                bankName:
                    shopDetails.paymentProfile?.bankDetails?.bankName
                    || shopDetails.bankDetails?.bankName
                    || '',
                bankAccountNumber:
                    shopDetails.paymentProfile?.bankDetails?.bankAccountNumber
                    || shopDetails.bankDetails?.accountNumber
                    || '',
                bankIFSC:
                    shopDetails.paymentProfile?.bankDetails?.bankIFSC
                    || shopDetails.bankDetails?.ifscCode
                    || '',
                bankBranch:
                    shopDetails.paymentProfile?.bankDetails?.bankBranch
                    || shopDetails.bankDetails?.branchName
                    || '',
            },
        },
        shopDetails.name || '',
    );
    const hasPaymentActionRequired = Boolean(
        !paymentProfile.isBankDetailsComplete
        || (paymentProfile.upiQrEnabled && !paymentProfile.isUpiComplete),
    );
    const documentLabel = isGstMode
        ? billingType
        : (billingType === 'Quotation' ? 'Quotation' : 'Receipt');
    const isFullyPaidByCredit = useCredits && roundedCreditsUsed >= totals.grandTotal;

    const supplierPlaceOfSupply = resolveDefaultPlaceOfSupply(shopDetails);
    const buyerPlaceOfSupply = resolveBuyerPlaceOfSupply(
        customer.gstin,
        customer.placeOfSupply || transportDetails.placeOfSupply,
        shopDetails,
    );
    const isInterState = isGstMode && isInterStateTransaction(
        customer.gstin,
        transportDetails.placeOfSupply || buyerPlaceOfSupply,
        shopDetails,
    );

    useEffect(() => {
        if (!isGstMode) return;
        if (!buyerPlaceOfSupply) return;
        if (transportDetails.placeOfSupply === buyerPlaceOfSupply) return;

        onTransportDetailsChange({
            ...transportDetails,
            placeOfSupply: buyerPlaceOfSupply,
        });
    }, [
        buyerPlaceOfSupply,
        isGstMode,
        onTransportDetailsChange,
        transportDetails,
    ]);

    const handleGenerate = async () => {
        setIsProcessing(true);
        try {
            await onGenerate();
        } finally {
            setIsProcessing(false);
        }
    };

    const transportModes: { mode: TransportMode; icon: React.ReactNode }[] = [
        { mode: 'Road', icon: <Truck size={20} /> },
        { mode: 'Rail', icon: <Train size={20} /> },
        { mode: 'Air', icon: <Plane size={20} /> },
        { mode: 'Ship', icon: <Ship size={20} /> }
    ];

    const paymentMethods: { method: PaymentMethod; icon: React.ReactNode; sub: string }[] = [
        { method: 'Cash', icon: <Banknote size={20} />, sub: 'Direct Settlement' },
        { method: 'UPI/QR', icon: <QrCode size={20} />, sub: 'Instant verification' },
        { method: 'Bank Transfer', icon: <CreditCard size={20} />, sub: 'IMPS / NEFT Enabled' },
        { method: 'Partial', icon: <CreditCard size={20} />, sub: 'Split payment' },
        { method: 'Due', icon: <FileText size={20} />, sub: 'Full amount due' }
    ];

    const normalizeDiscountType = (value: unknown) => {
        const normalized = String(value || '').trim().toUpperCase();
        if (normalized === 'PERCENT' || normalized === 'AMOUNT') return normalized;
        return 'NONE';
    };

    const normalizeDiscountValue = (value: unknown, type: string) => {
        const parsed = Number(value);
        if (!Number.isFinite(parsed) || parsed <= 0) return 0;
        if (type === 'PERCENT') return Math.min(100, parsed);
        if (type === 'AMOUNT') return parsed;
        return 0;
    };

    const resolveDiscountAmount = (baseAmount: number, discountType: string, discountValue: number) => {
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

    const subtotalAfterItemDiscount = cart.reduce((acc, item) => {
        const qty = Number(item.qty) || 0;
        const baseUnitPrice = Number(item.price) || 0;
        const lineTotal = baseUnitPrice * qty;
        const discountType = normalizeDiscountType(item.itemDiscountType);
        const discountValue = normalizeDiscountValue(item.itemDiscountValue, discountType);
        const lineDiscount = resolveDiscountAmount(lineTotal, discountType, discountValue);
        return acc + Math.max(0, lineTotal - lineDiscount);
    }, 0);
    const billDiscountFactor = subtotalAfterItemDiscount > 0
        ? Math.max(0, Number(totals.taxableAmount) || 0) / subtotalAfterItemDiscount
        : 1;
    const previewInvoiceItems = cart.map((item) => {
        const qty = Number(item.qty) || 0;
        const baseUnitPrice = Number(item.price) || 0;
        const lineTotal = baseUnitPrice * qty;
        const discountType = normalizeDiscountType(item.itemDiscountType);
        const discountValue = normalizeDiscountValue(item.itemDiscountValue, discountType);
        const lineDiscount = resolveDiscountAmount(lineTotal, discountType, discountValue);
        const lineAfterItemDiscount = Math.max(0, lineTotal - lineDiscount);
        const lineTaxable = Math.max(0, lineAfterItemDiscount * billDiscountFactor);
        const taxRate = isGstMode ? Number(item.gstRate) || 0 : 0;
        const lineTax = isGstMode ? (lineTaxable * taxRate) / 100 : 0;
        const cgstLine = isGstMode && !isInterState ? lineTax / 2 : 0;
        const sgstLine = isGstMode && !isInterState ? lineTax / 2 : 0;
        const igstLine = isGstMode && isInterState ? lineTax : 0;
        return {
            description: item.name,
            hsnCode: item.hsn || null,
            quantity: qty,
            unit: item.unit || null,
            unitPrice: baseUnitPrice,
            taxRate,
            total: lineTaxable + lineTax,
            cgst: cgstLine,
            sgst: sgstLine,
            igst: igstLine,
        };
    });
    const customerBilling = [
        customer.billingAddress,
        customer.billingCity,
        customer.billingPinCode,
    ]
        .map((part) => String(part || '').trim())
        .filter(Boolean)
        .join(', ');
    const placeOfSupply = transportDetails.placeOfSupply || buyerPlaceOfSupply || supplierPlaceOfSupply;
    const placeOfDelivery = transportDetails.placeOfDelivery || customerBilling;
    const previewPaymentMode = paymentMethod === 'Partial'
        ? `Partial (${partialPaymentMode || 'Cash'})`
        : paymentMethod;
    const resolvedPreviewInvoiceNumber = String(invoiceNumber || '').trim() || String(invoiceId || '').trim() || 'DRAFT';
    const previewInvoice = {
        id: invoiceId,
        number: resolvedPreviewInvoiceNumber,
        date: new Date(),
        status: billingType === 'Quotation' ? 'QUOTATION' : 'DRAFT',
        taxMode: isGstMode ? 'GST' : 'NON_GST',
        customer: {
            name: customer.name || 'Walk-in Customer',
            gstin: customer.gstin || '',
            billing: customerBilling || 'Fast Counter Sale',
            billingAddress: customerBilling || 'Fast Counter Sale',
        },
        items: previewInvoiceItems,
        subtotal: totals.subtotal,
        taxTotal: isGstMode ? totals.totalTax : 0,
        grandTotal: totals.grandTotal,
        cgstTotal: isGstMode ? totals.cgst : 0,
        sgstTotal: isGstMode ? totals.sgst : 0,
        igstTotal: isGstMode ? totals.igst : 0,
        amountPaid: totalPaidForSummary,
        balanceDue: balanceDueForSummary,
        paymentMode: previewPaymentMode,
        placeOfSupply,
        placeOfDelivery,
        dueDate: dueDate ? dueDate.toISOString() : null,
        paymentDays: customer.paymentDays ? Number(customer.paymentDays) : null,
        invoiceNote,
        billDiscountAmount: totals.billDiscountAmount,
        roundOffAmount: totals.roundOff ? (totals.grandTotal - (totals.taxableAmount + totals.totalTax)) : 0,
        itemDiscountAmount: totals.itemDiscountAmount,
    };
    return (
        <div className="flex h-full min-h-0 bg-[var(--bg-primary)] text-[var(--text-primary)] overflow-hidden print:overflow-visible print:h-auto print:block">
            {/* Left: Live Preview */}
            <div className="flex-1 min-h-0 p-8 overflow-y-auto print:overflow-visible print:p-0 flex flex-col items-center print:block">
                <div className={`w-full ${previewHeaderWidthClass} flex items-center mb-6 print:hidden`}>
                    <div className="flex items-center gap-2 cursor-pointer text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors" onClick={onBack}>
                        <ChevronLeft size={20} />
                        <span className="text-sm font-semibold tracking-tight">Billing Flow / Review / <span className="text-[var(--text-primary)]">Finalize</span></span>
                    </div>
                </div>

                <div className="flex items-center gap-3 self-start mb-6 ml-4 print:hidden">
                    <div className="p-2 bg-[var(--bg-secondary)] text-[var(--primary)] rounded-lg">
                        <FileText size={24} />
                    </div>
                    <h2 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">Live Preview</h2>
                </div>

                <div id={BILLING_PREVIEW_PRINT_ROOT_ID} className="w-full mb-12">
                    <style
                        dangerouslySetInnerHTML={{
                            __html: INVOICE_COPY_PAGE_BREAK_STYLE,
                        }}
                    />
                    {INVOICE_COPY_VARIANTS.map((copy, index) => (
                        <div
                            key={`${copy.key}-${previewInvoice.number || previewInvoice.id || 'preview'}`}
                            className={[
                                index > 0 ? 'hidden print:block' : '',
                                index < INVOICE_COPY_VARIANTS.length - 1
                                    ? 'invoice-copy-page-break'
                                    : '',
                            ]
                                .filter(Boolean)
                                .join(' ')}
                        >
                            <OriginalInvoiceDocument
                                invoice={previewInvoice}
                                shopDetailsOverride={{ paperSize: selectedPaperSize }}
                                copyLabel={copy.label}
                            />
                        </div>
                    ))}
                </div>
            </div>

            {/* Right: Sidebar */}
            <div className="w-[450px] min-h-0 bg-[var(--card-bg)] border-l border-[var(--card-border)] shadow-[-10px_0_30px_rgba(0,0,0,0.02)] z-10 p-8 flex flex-col h-full overflow-y-auto print:hidden">
                <div className="flex items-center gap-3 mb-8">
                    <div className="p-2.5 bg-[var(--primary)] text-white rounded-xl shadow-lg">
                        <Settings size={22} />
                    </div>
                    <div>
                        <h2 className="text-xl font-black text-[var(--text-primary)] tracking-tight">Finalize Billing</h2>
                        <p className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest">Configure logistics and payment </p>
                    </div>
                </div>

                <div className="space-y-8 flex-1">
                    {hasPaymentActionRequired && (
                        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4">
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-700">
                                Payment profile incomplete
                            </p>
                            <p className="mt-1 text-xs text-amber-700/90">
                                {(paymentProfile.upiQrEnabled && !paymentProfile.isUpiComplete)
                                    ? 'UPI ID is required for invoice QR. '
                                    : ''}
                                {!paymentProfile.isBankDetailsComplete
                                    ? 'Complete bank details for invoice footer.'
                                    : ''}
                            </p>
                            <p className="mt-2 text-[10px] font-semibold text-amber-800">
                                Go to Settings → Business Profile to complete setup.
                            </p>
                        </div>
                    )}

                    {/* Billing Type Selector */}
                    <div>
                        <label className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] mb-4 block">Document Type</label>
                        <div className="grid grid-cols-2 gap-3">
                            {['Invoice', 'Quotation'].map(type => (
                                <button
                                    key={type}
                                    onClick={() => onBillingTypeChange(type as BillingType)}
                                    className={`py-3 px-4 rounded-xl text-xs font-bold border transition-all ${billingType === type
                                        ? 'bg-[var(--primary)] border-[var(--primary)] text-white shadow-lg'
                                        : 'bg-[var(--bg-secondary)] border-[var(--card-border)] text-[var(--text-secondary)] hover:border-[var(--border-secondary)]'}`}
                                >
                                    {type}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Logistics & Transport */}
                    <div>
                        <label className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] mb-4 block">Logistics & Transport</label>

                        <div className="space-y-5">
                            <div>
                                <p className="text-xs font-bold text-[var(--text-secondary)] mb-3">Mode of Transport</p>
                                <div className="grid grid-cols-4 gap-3">
                                    {transportModes.map(item => (
                                        <button
                                            key={item.mode}
                                            onClick={() => onTransportDetailsChange({ ...transportDetails, transportMode: item.mode })}
                                            className={`h-12 flex items-center justify-center rounded-xl border transition-all ${transportDetails.transportMode === item.mode
                                                ? 'bg-[var(--primary)] border-[var(--primary)] text-white shadow-lg'
                                                : 'bg-[var(--bg-secondary)] border-[var(--card-border)] text-[var(--text-secondary)] hover:border-[var(--border-secondary)] hover:text-[var(--text-primary)]'}`}
                                        >
                                            {item.icon}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <p className="text-xs font-bold text-[var(--text-secondary)] mb-2">Vehicle / Tracking ID</p>
                                <div className="relative group">
                                    <input
                                        type="text"
                                        value={transportDetails.vehicleNumber || ''}
                                        onChange={e => onTransportDetailsChange({ ...transportDetails, vehicleNumber: e.target.value })}
                                        placeholder="KA-01-AB-1234"
                                        className="w-full bg-[var(--input-bg)] text-[var(--text-primary)] border border-[var(--input-border)] rounded-xl px-4 py-3 text-sm font-medium outline-none transition-all focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)] shadow-sm"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                {isGstMode && (
                                    <div>
                                        <p className="text-xs font-bold text-[var(--text-secondary)] mb-2">Place of Supply</p>
                                        <div className="space-y-1">
                                            <input
                                                type="text"
                                                value={buyerPlaceOfSupply || supplierPlaceOfSupply}
                                                readOnly
                                                className="w-full bg-[var(--bg-secondary)] text-[var(--text-primary)] border border-[var(--input-border)] rounded-xl px-4 py-3 text-xs font-semibold outline-none"
                                            />
                                            {buyerPlaceOfSupply ? (
                                                <p className="text-[10px] text-[var(--text-muted)]">
                                                    Auto-set from customer state/GSTIN.
                                                </p>
                                            ) : null}
                                        </div>
                                    </div>
                                )}
                                <div className={isGstMode ? '' : 'col-span-2'}>
                                    <p className="text-xs font-bold text-[var(--text-secondary)] mb-2">PO Number</p>
                                    <input
                                        type="text"
                                        value={transportDetails.poNumber || ''}
                                        onChange={e => onTransportDetailsChange({ ...transportDetails, poNumber: e.target.value })}
                                        placeholder="PO-001"
                                        className="w-full bg-[var(--input-bg)] text-[var(--text-primary)] border border-[var(--input-border)] rounded-xl px-4 py-3 text-sm font-medium outline-none transition-all focus:border-[var(--primary)] shadow-sm"
                                    />
                                </div>
                            </div>

                            <div>
                                <p className="text-xs font-bold text-[var(--text-secondary)] mb-2">Place of Delivery</p>
                                <div className="relative group">
                                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)] group-focus-within:text-[var(--primary)] transition-colors">
                                        <MapPin size={16} />
                                    </div>
                                    <input
                                        type="text"
                                        value={transportDetails.placeOfDelivery || ''}
                                        onChange={e => onTransportDetailsChange({ ...transportDetails, placeOfDelivery: e.target.value })}
                                        placeholder="Bangalore, Karnataka"
                                        className="w-full bg-[var(--input-bg)] text-[var(--text-primary)] border border-[var(--input-border)] rounded-xl pl-11 pr-4 py-3 text-sm font-medium outline-none transition-all focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)] shadow-sm"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Invoice Due Date */}
                    <div>
                        <label className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] mb-4 block">Invoice Due Date</label>
                        <div className="relative group">
                            <input
                                type="date"
                                value={dueDate ? dueDate.toISOString().split('T')[0] : ''}
                                onChange={e => {
                                    const val = e.target.value;
                                    onDueDateChange(val ? new Date(val) : null);
                                }}
                                required
                                className="w-full bg-[var(--input-bg)] text-[var(--text-primary)] border border-[var(--input-border)] rounded-xl px-4 py-3 text-sm font-medium outline-none transition-all focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)] shadow-sm"
                            />
                            {!dueDate && (
                                <p className="text-[10px] text-red-500 mt-1 font-bold animate-pulse">
                                    Due date is mandatory for this invoice.
                                </p>
                            )}
                            {dueDate && (
                                <p className="text-[10px] text-[var(--text-muted)] mt-1">
                                    Calculated or selected payment deadline.
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Customer Credit Balance Prompt */}
                    {billingType !== 'Quotation' && availableCredit > 0 && (
                        <div className={`p-5 rounded-2xl border transition-all ${useCredits
                            ? 'bg-[var(--primary)]/10 border-[var(--primary)] shadow-sm'
                            : 'bg-[var(--bg-secondary)] border-[var(--card-border)]'}`}>
                            <div className="flex items-center justify-between mb-4">
                                <div className="flex items-center gap-3">
                                    <div className={`p-2 rounded-lg ${useCredits ? 'bg-[var(--primary)] text-white' : 'bg-[var(--card-bg)] text-[var(--text-muted)]'}`}>
                                        <Banknote size={18} />
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black uppercase tracking-[0.1em] text-[var(--text-muted)]">Available Credit</p>
                                        <p className="text-sm font-black text-[var(--text-primary)]">₹{formatMoney(availableCredit)}</p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => {
                                        const newState = !useCredits;
                                        setUseCredits(newState);
                                        if (newState) {
                                            onCreditsUsedChange(roundMoney(Math.min(totals.grandTotal, availableCredit)));
                                        } else {
                                            onCreditsUsedChange(0);
                                        }
                                    }}
                                    className="flex items-center gap-2 group"
                                >
                                    <div className={`w-12 h-6 rounded-full transition-all duration-300 relative ${useCredits ? 'bg-[var(--primary)] shadow-[0_0_10px_rgba(var(--primary-rgb),0.3)]' : 'bg-[var(--text-muted)]/20 shadow-inner'}`}>
                                        <div className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-all duration-300 ${useCredits ? 'translate-x-6' : 'translate-x-0'}`}></div>
                                    </div>
                                    <span className={`text-[10px] font-black uppercase tracking-widest ${useCredits ? 'text-[var(--primary)]' : 'text-[var(--text-muted)]'}`}>
                                        {useCredits ? 'Applied' : 'Tap to Use'}
                                    </span>
                                </button>
                            </div>

                            {useCredits && (
                                <div className="space-y-3 pt-2 border-t border-[var(--primary)]/10">
                                    <div className="flex flex-col gap-1">
                                        <p className="text-[10px] font-black text-[var(--text-secondary)] uppercase tracking-widest">Amount to Apply</p>
                                        <div className="relative group">
                                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--primary)] font-bold transition-transform group-focus-within:scale-110">₹</span>
                                            <input
                                                type="number"
                                                value={roundedCreditsUsed}
                                                max={Math.min(totals.grandTotal, availableCredit)}
                                                onChange={e => {
                                                    const val = roundMoney(Math.max(0, Math.min(Number(e.target.value), totals.grandTotal, availableCredit)));
                                                    onCreditsUsedChange(val);
                                                }}
                                                className="w-full bg-[var(--card-bg)] border border-[var(--primary)]/20 rounded-xl pl-8 pr-4 py-2.5 text-sm font-black text-[var(--text-primary)] outline-none focus:ring-4 focus:ring-[var(--primary)]/10 transition-all"
                                            />
                                        </div>
                                    </div>
                                    <div className="flex justify-between items-center text-[10px] bg-[var(--card-bg)]/50 p-2 rounded-lg border border-[var(--primary)]/10">
                                        <span className="text-[var(--text-muted)]">Remaining Credit</span>
                                        <span className="font-black text-[var(--primary)]">₹{formatMoney(Math.max(0, availableCredit - roundedCreditsUsed))}</span>
                                    </div>
                                    <p className="text-[10px] text-[var(--text-muted)] italic leading-tight">Apply credit balance to reduce the final payable amount.</p>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Payment Method */}
                    {billingType !== 'Quotation' && (
                        <div className={`transition-all duration-300 ${isFullyPaidByCredit ? 'opacity-40 grayscale pointer-events-none scale-[0.98]' : 'opacity-100'}`}>
                            <div className="flex items-center justify-between mb-4">
                                <label className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em]">Payment Method</label>
                                {isFullyPaidByCredit && (
                                    <span className="text-[10px] font-bold text-[var(--primary)] animate-pulse">Fully Paid via Credit</span>
                                )}
                            </div>
                            <div className="grid grid-cols-2 gap-3 mb-4">
                                {paymentMethods.map(item => (
                                    <button
                                        key={item.method}
                                        onClick={() => onPaymentMethodChange(item.method)}
                                        className={`flex items-center gap-3 p-3 rounded-xl border transition-all text-left group ${paymentMethod === item.method
                                            ? 'bg-[var(--bg-secondary)] border-[var(--primary)] ring-1 ring-[var(--primary)] shadow-sm'
                                            : 'bg-[var(--bg-secondary)] border-[var(--card-border)] hover:border-[var(--border-secondary)]'}`}
                                    >
                                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center transition-all ${paymentMethod === item.method
                                            ? 'bg-[var(--primary)] text-white shadow-lg'
                                            : 'bg-[var(--card-bg)] text-[var(--text-muted)] group-hover:text-[var(--text-primary)]'}`}>
                                            {item.icon}
                                        </div>
                                        <div className="flex-1">
                                            <p className={`text-[11px] font-black transition-colors leading-tight ${paymentMethod === item.method ? 'text-[var(--primary)]' : 'text-[var(--text-primary)]'}`}>{item.method}</p>
                                        </div>
                                    </button>
                                ))}
                            </div>

                            {(paymentMethod === 'UPI/QR' || paymentMethod === 'Bank Transfer') && (
                                <div className="mt-4 p-4 bg-[var(--primary)]/5 rounded-2xl border border-[var(--primary)]/20">
                                    <p className="text-[10px] font-black text-[var(--primary)] uppercase tracking-widest mb-2">Reference Number / Transaction ID</p>
                                    <input
                                        type="text"
                                        value={paymentRef}
                                        onChange={e => onPaymentRefChange(e.target.value)}
                                        placeholder="Enter UPI Ref / UTR Number"
                                        className="w-full bg-[var(--input-bg)] border border-[var(--primary)]/30 rounded-xl px-4 py-2.5 text-sm font-black text-[var(--text-primary)] outline-none focus:ring-4 focus:ring-[var(--primary)]/10"
                                    />
                                </div>
                            )}

                            {/* Partial Amount Input */}
                            {paymentMethod === 'Partial' && (
                                <div className="p-4 bg-orange-500/10 rounded-2xl border border-orange-500/30 mt-2 space-y-4">
                                    <div>
                                        <p className="text-[10px] font-black text-orange-600 uppercase tracking-widest mb-2">Partial Payment Amount</p>
                                        <div className="relative">
                                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-orange-400 font-bold">₹</span>
                                            <input
                                                type="number"
                                                value={partialAmount}
                                                onChange={e => {
                                                    onPartialAmountChange(e.target.value);
                                                }}
                                                className="w-full bg-[var(--input-bg)] border border-orange-500/40 rounded-xl pl-8 pr-4 py-2.5 text-sm font-black text-[var(--text-primary)] outline-none focus:ring-4 focus:ring-orange-500/20"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <p className="text-[10px] font-black text-orange-600 uppercase tracking-widest mb-2">Payment Mode</p>
                                        <div className="grid grid-cols-3 gap-2">
                                            {['Cash', 'UPI/QR', 'Bank Transfer'].map(mode => (
                                                <button
                                                    key={mode}
                                                    onClick={() => onPartialPaymentModeChange(mode)}
                                                    className={`py-2 px-1 rounded-lg text-[10px] font-black border transition-all ${partialPaymentMode === mode
                                                        ? 'bg-orange-500 text-white border-orange-500 shadow-md'
                                                        : 'bg-white border-orange-200 text-orange-700 hover:border-orange-400'}`}
                                                >
                                                    {mode}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {(partialPaymentMode === 'UPI/QR' || partialPaymentMode === 'Bank Transfer') && (
                                        <div className="mt-2">
                                            <p className="text-[10px] font-black text-orange-600 uppercase tracking-widest mb-2">Partial Payment Reference</p>
                                            <input
                                                type="text"
                                                value={paymentRef}
                                                onChange={e => onPaymentRefChange(e.target.value)}
                                                placeholder="Enter UPI Ref / UTR Number"
                                                className="w-full bg-white border border-orange-500/40 rounded-xl px-4 py-2.5 text-sm font-black text-[var(--text-primary)] outline-none focus:ring-4 focus:ring-orange-500/10"
                                            />
                                        </div>
                                    )}

                                    <p className="text-[10px] font-bold text-orange-400 mt-2 italic">* Balance ₹{formatMoney(Math.max(0, totals.grandTotal - roundedCreditsUsed - Number(partialAmount)))} will be marked as Due</p>
                                </div>
                            )}
                        </div>
                    )}

                    {billingType !== 'Quotation' && allowNegativeStockSetting && (
                        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-3">
                            <div>
                                <p className="text-[10px] font-black text-amber-700 uppercase tracking-[0.2em]">
                                    Negative Stock Override
                                </p>
                                <p className="text-[10px] mt-1 text-amber-800">
                                    Strict stock check is active. Only tenant admin can override with a reason.
                                </p>
                            </div>
                            {canOverrideNegativeStock ? (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => onStockOverrideEnabledChange(!stockOverrideEnabled)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${stockOverrideEnabled
                                            ? 'bg-amber-100 text-amber-800 border-amber-300'
                                            : 'bg-white text-amber-700 border-amber-200'
                                            }`}
                                    >
                                        {stockOverrideEnabled ? 'Override Enabled' : 'Enable Override'}
                                    </button>
                                    {stockOverrideEnabled && (
                                        <div>
                                            <p className="text-[10px] font-bold text-amber-800 mb-1 uppercase tracking-widest">
                                                Reason (Required)
                                            </p>
                                            <textarea
                                                value={stockOverrideReason}
                                                onChange={e => onStockOverrideReasonChange(e.target.value)}
                                                placeholder="Explain why this invoice can proceed with negative stock."
                                                className="w-full min-h-[70px] bg-white text-[var(--text-primary)] border border-amber-300 rounded-xl px-3 py-2 text-xs font-medium outline-none focus:ring-4 focus:ring-amber-500/20"
                                            />
                                        </div>
                                    )}
                                </>
                            ) : (
                                <p className="text-[10px] font-semibold text-amber-800">
                                    Ask a tenant admin account to apply the override when required.
                                </p>
                            )}
                        </div>
                    )}

                    {/* T&C Toggle */}
                    <div className="flex items-center justify-between p-4 bg-[var(--bg-secondary)] rounded-2xl border border-[var(--card-border)] hover:bg-[var(--bg-tertiary)] transition-colors">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-[var(--card-bg)] rounded-xl shadow-sm text-[var(--text-muted)] flex items-center justify-center border border-[var(--card-border)]">
                                <Info size={18} strokeWidth={2.5} />
                            </div>
                            <div className="flex flex-col">
                                <span className="text-[10px] font-black text-[var(--text-primary)] uppercase tracking-[0.15em] leading-none">Standard T&C Apply</span>
                                <span className="text-[9px] text-[var(--text-secondary)] font-medium mt-1">Default business terms</span>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <Switch
                                checked={tandc}
                                onChange={onTandcChange}
                                ariaLabel="Toggle standard terms and conditions"
                                size="sm"
                            />
                        </div>
                    </div>

                    {/* Credit Limit Override */}
                    {isOverLimit && (
                        <div className="flex items-center justify-between p-4 bg-red-500/10 rounded-2xl border border-red-500/30 overflow-hidden relative">
                            <div className="absolute top-0 left-0 w-1 h-full bg-red-500/70"></div>
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-red-100 dark:bg-red-900/50 rounded-xl shadow-sm text-red-600 dark:text-red-400 flex items-center justify-center border border-red-200 dark:border-red-800">
                                    <Info size={18} strokeWidth={2.5} />
                                </div>
                                <div className="flex flex-col">
                                    <span className="text-[10px] font-black text-red-700 dark:text-red-400 uppercase tracking-[0.15em] leading-none">Credit Limit Exceeded</span>
                                    <span className="text-[9px] text-red-600 dark:text-red-500 font-medium mt-1">
                                        Limit ₹{customer.creditLimit?.toLocaleString('en-IN')} &bull; Projected bal: ₹{newOutstandingBalance.toLocaleString('en-IN')}
                                    </span>
                                </div>
                            </div>
                            <label className="flex items-center gap-2 cursor-pointer group">
                                <span className="text-[10px] font-bold text-red-700 dark:text-red-400 group-hover:text-red-500 transition-colors">AUTHORIZE OVERRIDE</span>
                                <Switch
                                    checked={creditLimitOverride}
                                    onChange={setCreditLimitOverride}
                                    ariaLabel="Authorize credit limit override"
                                    size="sm"
                                    tone="danger"
                                />
                            </label>
                        </div>
                    )}
                </div>

                {/* Footer Actions */}
                <div className="pt-8 mt-8 border-t border-[var(--card-border)] space-y-4">
                    <Button
                        onClick={() => {
                            // If partial, ensure parent state is updated before generate call
                            if (paymentMethod === 'Partial') {
                                // Since we don't have a direct setter for partialAmount in props yet, we'll need to add it or handle it in onGenerate
                                // For now, I'll update handleGenerate in BillingWizard to use this local value if I can pass it
                                handleGenerate();
                            } else {
                                handleGenerate();
                            }
                        }}
                        disabled={isProcessing || cart.length === 0 || (isOverLimit && !creditLimitOverride)}
                        className="w-full h-16 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white rounded-2xl shadow-xl transition-all font-black uppercase tracking-widest text-sm"
                        leftIcon={isProcessing ? null : <CheckCircle size={20} />}
                    >
                        {isProcessing ? '⏳ Processing...' : `Save & Print ${documentLabel}`}
                    </Button>



                    <button
                        onClick={onEditDetails}
                        className="w-full py-2 text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] hover:text-blue-600 transition-colors"
                    >
                        Edit Invoice Details
                    </button>
                </div>
            </div>
        </div >
    );
}
