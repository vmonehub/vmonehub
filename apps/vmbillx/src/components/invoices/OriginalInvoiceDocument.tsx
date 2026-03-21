'use client';

import React from 'react';
import { useShop } from '@/context/ShopContext';
import { FileText, CheckCircle } from 'lucide-react';
import { UpiQrBlock } from './UpiQrBlock';
import {
    resolveBuyerPlaceOfSupply,
    resolveDefaultPlaceOfSupply,
    isInterStateTransaction,
} from '@/utils/gstState';
import {
    normalizePaymentProfile,
    toLegacyBankDetails,
} from '@/utils/paymentProfile';

type InvoiceLine = {
    description?: string;
    hsnCode?: string | null;
    quantity?: number | string;
    unit?: string | null;
    unitPrice?: number | string;
    taxRate?: number | string;
    total?: number | string;
    cgst?: number | string;
    sgst?: number | string;
    igst?: number | string;
    discountAmount?: number | string;
};

type PaperSize = 'thermal' | 'a4' | 'a5';

type InvoiceView = {
    id?: string;
    number?: string;
    date?: string | Date;
    status?: string;
    documentType?: string | null;
    taxMode?: string | null;
    customer?: {
        name?: string | null;
        gstin?: string | null;
        billing?: string | null;
        billingAddress?: string | null;
    } | null;
    items?: InvoiceLine[];
    subtotal?: number | string;
    taxTotal?: number | string;
    grandTotal?: number | string;
    cgstTotal?: number | string;
    sgstTotal?: number | string;
    igstTotal?: number | string;
    amountPaid?: number | string;
    balanceDue?: number | string;
    paymentMode?: string | null;
    placeOfSupply?: string | null;
    placeOfDelivery?: string | null;
    deliveryNote?: string | null;
    paymentTerms?: string | null;
    invoiceAttachments?: Array<{
        name?: string;
        size?: number;
        type?: string;
        lastModified?: number;
        url?: string;
    }> | null;
    paymentDays?: number | null;
    dueDate?: string | Date | null;
    invoiceNote?: string | null;
    billDiscountAmount?: number | string;
    roundOffAmount?: number | string;
    itemDiscountAmount?: number | string;
};

type InvoiceShopDetails = {
    name?: string;
    address?: string;
    phone?: string;
    email?: string;
    gstin?: string;
    stateCode?: string;
    profileImageUrl?: string;
    paperSize?: PaperSize;
    paymentProfile?: {
        upiId?: string;
        upiPayeeName?: string;
        upiQrEnabled?: boolean;
        bankDetails?: {
            bankAccountName?: string;
            bankAccountNumber?: string;
            bankIFSC?: string;
            bankName?: string;
            bankBranch?: string;
        };
    };
    bankDetails?: {
        bankAccountName?: string;
        bankName?: string;
        accountNumber?: string;
        ifscCode?: string;
        branchName?: string;
    };
};

interface OriginalInvoiceDocumentProps {
    invoice: InvoiceView;
    className?: string;
    shopDetailsOverride?: InvoiceShopDetails | null;
    copyLabel?: string;
}

const toNumber = (value: unknown) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
};

const formatInr = (value: unknown) =>
    `₹${toNumber(value).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
const QR_INVOICE_MAX_AMOUNT = 100000;

const parseInvoiceAttachments = (value: unknown) => {
    if (Array.isArray(value)) return value;
    if (typeof value !== 'string' || !value.trim()) return [];
    try {
        const parsed = JSON.parse(value);
        if (Array.isArray(parsed)) return parsed;
        if (
            parsed &&
            typeof parsed === 'object' &&
            Array.isArray((parsed as any).invoiceAttachments)
        ) {
            return (parsed as any).invoiceAttachments;
        }
    } catch {
        return [];
    }
    return [];
};

const resolveDocumentLabel = (invoice: InvoiceView, isGstMode: boolean) => {
    if (String(invoice?.status || '').toUpperCase() === 'QUOTATION') return 'QUOTATION';
    const type = String(invoice?.documentType || 'INV').toUpperCase();
    if (type === 'PROFORMA') return 'PROFORMA';
    if (type === 'DN') return 'DELIVERY CHALLAN';
    if (type === 'CN') return 'CREDIT NOTE';
    return isGstMode ? 'INVOICE' : 'RECEIPT';
};

const normalizePaperSize = (value: unknown): PaperSize => {
    const normalized = String(value || '').trim().toLowerCase();
    if (normalized === 'thermal' || normalized === 'a4' || normalized === 'a5') {
        return normalized as PaperSize;
    }
    return 'a4';
};

export function OriginalInvoiceDocument({
    invoice,
    className = '',
    shopDetailsOverride = null,
    copyLabel = 'ORIGINAL FOR RECIPIENT',
}: OriginalInvoiceDocumentProps) {
    const { shopDetails } = useShop();
    const resolvedPaymentProfile = normalizePaymentProfile(
        {
            ...(shopDetails.paymentProfile || {}),
            ...(shopDetailsOverride?.paymentProfile || {}),
            bankDetails: {
                ...(shopDetails.paymentProfile?.bankDetails || {}),
                ...(shopDetailsOverride?.paymentProfile?.bankDetails || {}),
                bankAccountName:
                    shopDetailsOverride?.paymentProfile?.bankDetails?.bankAccountName
                    || shopDetails.paymentProfile?.bankDetails?.bankAccountName
                    || shopDetailsOverride?.bankDetails?.bankAccountName
                    || shopDetails.bankDetails?.bankAccountName
                    || '',
                bankName:
                    shopDetailsOverride?.paymentProfile?.bankDetails?.bankName
                    || shopDetails.paymentProfile?.bankDetails?.bankName
                    || shopDetailsOverride?.bankDetails?.bankName
                    || shopDetails.bankDetails?.bankName
                    || '',
                bankAccountNumber:
                    shopDetailsOverride?.paymentProfile?.bankDetails?.bankAccountNumber
                    || shopDetails.paymentProfile?.bankDetails?.bankAccountNumber
                    || shopDetailsOverride?.bankDetails?.accountNumber
                    || shopDetails.bankDetails?.accountNumber
                    || '',
                bankIFSC:
                    shopDetailsOverride?.paymentProfile?.bankDetails?.bankIFSC
                    || shopDetails.paymentProfile?.bankDetails?.bankIFSC
                    || shopDetailsOverride?.bankDetails?.ifscCode
                    || shopDetails.bankDetails?.ifscCode
                    || '',
                bankBranch:
                    shopDetailsOverride?.paymentProfile?.bankDetails?.bankBranch
                    || shopDetails.paymentProfile?.bankDetails?.bankBranch
                    || shopDetailsOverride?.bankDetails?.branchName
                    || shopDetails.bankDetails?.branchName
                    || '',
            },
        },
        shopDetailsOverride?.name || shopDetails.name || '',
    );
    const resolvedLegacyBankDetails = toLegacyBankDetails(
        resolvedPaymentProfile.bankDetails,
    );
    const effectiveShopDetails = {
        ...shopDetails,
        ...(shopDetailsOverride || {}),
        bankDetails: {
            bankAccountName: resolvedPaymentProfile.bankDetails.bankAccountName,
            ...resolvedLegacyBankDetails,
        },
        paymentProfile: resolvedPaymentProfile,
    };
    const profileImageUrl = String(effectiveShopDetails.profileImageUrl || '').trim();
    const hasProfileImage = Boolean(profileImageUrl);
    const profileImageAlt = `${effectiveShopDetails.name || 'Business'} logo`;
    const selectedPaperSize = normalizePaperSize(
        shopDetailsOverride?.paperSize ?? shopDetails?.paperSize,
    );
    const isThermalPrint = selectedPaperSize === 'thermal';
    const isA5Print = selectedPaperSize === 'a5';
    const invoiceDate = new Date(invoice?.date || new Date());
    const currentDate = invoiceDate.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
    const showPaymentDays = Boolean(effectiveShopDetails.showPaymentDays ?? shopDetails.showPaymentDays);
    const paymentDays = invoice?.paymentDays ?? null;
    const dueDateDisplay = invoice?.dueDate
        ? new Date(invoice.dueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
        : (showPaymentDays && paymentDays && paymentDays > 0)
            ? (() => {
                const d = new Date(invoiceDate);
                d.setDate(d.getDate() + paymentDays);
                return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
            })()
            : null;
    const isGstMode =
        String(invoice?.taxMode || shopDetails?.taxMode || 'GST')
            .trim()
            .toUpperCase() !== 'NON_GST';

    // Diagnostic logging for troubleshooting GST issues
    if (process.env.NODE_ENV === 'development') {
        console.log('[OriginalInvoiceDocument] Diagnostics:', {
            invoiceId: invoice?.id,
            invoiceTaxMode: invoice?.taxMode,
            shopTaxMode: shopDetails?.taxMode,
            isGstMode,
            taxTotal: invoice?.taxTotal,
            subtotal: invoice?.subtotal,
            grandTotal: invoice?.grandTotal
        });
    }

    const supplierPlaceOfSupply = isGstMode
        ? resolveDefaultPlaceOfSupply(effectiveShopDetails)
        : '';
    const buyerPlaceOfSupply = isGstMode
        ? resolveBuyerPlaceOfSupply(
            invoice?.customer?.gstin,
            invoice?.placeOfSupply || null,
            effectiveShopDetails,
        )
        : '';
    const placeOfSupply = isGstMode
        ? (invoice?.placeOfSupply || buyerPlaceOfSupply || supplierPlaceOfSupply)
        : '';
    const isInterState = isGstMode && isInterStateTransaction(
        invoice?.customer?.gstin || null,
        placeOfSupply,
        effectiveShopDetails,
    );

    const subtotal = toNumber(invoice?.subtotal);
    const grandTotal = toNumber(invoice?.grandTotal);
    const taxTotal = toNumber(invoice?.taxTotal);
    const cgstTotal = toNumber(invoice?.cgstTotal);
    const sgstTotal = toNumber(invoice?.sgstTotal);
    const igstTotal = toNumber(invoice?.igstTotal);
    const amountPaid = toNumber(invoice?.amountPaid);
    const balanceDue = toNumber(invoice?.balanceDue);

    const effectiveTaxBase = Math.max(0, grandTotal - taxTotal) || subtotal;
    const cgstRate = effectiveTaxBase > 0 ? (cgstTotal / effectiveTaxBase) * 100 : 0;
    const sgstRate = effectiveTaxBase > 0 ? (sgstTotal / effectiveTaxBase) * 100 : 0;
    const igstRate = effectiveTaxBase > 0 ? (igstTotal / effectiveTaxBase) * 100 : 0;
    const lines = Array.isArray(invoice?.items) ? invoice.items : [];
    const upiId = effectiveShopDetails.paymentProfile?.upiId || '';
    const upiPayeeName =
        effectiveShopDetails.paymentProfile?.upiPayeeName
        || effectiveShopDetails.name
        || '';
    const hasAnyBankDetails = Boolean(
        effectiveShopDetails.bankDetails?.bankAccountName
        || effectiveShopDetails.bankDetails?.bankName
        || effectiveShopDetails.bankDetails?.accountNumber
        || effectiveShopDetails.bankDetails?.ifscCode
        || effectiveShopDetails.bankDetails?.branchName,
    );
    const canRenderInvoiceQr = Boolean(
        effectiveShopDetails.paymentProfile?.upiQrEnabled
        && upiId
        && grandTotal > 0
        && grandTotal < QR_INVOICE_MAX_AMOUNT,
    );
    const invoiceNote = String(invoice?.invoiceNote || invoice?.deliveryNote || '').trim();
    const invoiceAttachments = Array.isArray(invoice?.invoiceAttachments)
        ? invoice.invoiceAttachments
        : parseInvoiceAttachments(invoice?.paymentTerms);

    if (isThermalPrint) {
        return (
            <div
                data-paper-size={selectedPaperSize}
                className={`w-full max-w-[360px] mx-auto bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-slate-900 ${className}`}
            >
                <div className="text-center border-b border-dashed border-slate-300 pb-3">
                    {hasProfileImage && (
                        <div className="mx-auto mb-2 h-14 w-14 overflow-hidden rounded-xl border border-slate-200 bg-white">
                            <img
                                src={profileImageUrl}
                                alt={profileImageAlt}
                                className="h-full w-full object-cover"
                            />
                        </div>
                    )}
                    <h1 className="text-base font-black uppercase tracking-tight">
                        {effectiveShopDetails.name || 'YOUR BUSINESS'}
                    </h1>
                    <p className="text-[10px] mt-1 text-slate-600">
                        {effectiveShopDetails.address || '-'}
                    </p>
                    {isGstMode && effectiveShopDetails.gstin && (
                        <p className="text-[10px] font-semibold mt-1">
                            GSTIN: {effectiveShopDetails.gstin}
                        </p>
                    )}
                    <p className="text-[10px] mt-1">
                        {resolveDocumentLabel(invoice, isGstMode)} #{invoice?.number || '-'}
                    </p>
                    <p className="text-[10px] text-slate-600">Date: {currentDate}</p>
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-700 mt-1">
                        {copyLabel}
                    </p>
                    {dueDateDisplay && (
                        <p className="text-[10px] text-slate-600">Due: {dueDateDisplay} (Net {paymentDays})</p>
                    )}
                    <div className="mt-1 flex flex-wrap justify-center gap-x-2 text-[9px] text-slate-500">
                        {effectiveShopDetails.phone && <span>Ph: {effectiveShopDetails.phone}</span>}
                        {effectiveShopDetails.email && <span>Email: {effectiveShopDetails.email}</span>}
                    </div>
                </div>

                <div className="py-3 border-b border-dashed border-slate-300 text-[11px] space-y-1">
                    <p><span className="font-semibold">Customer:</span> {invoice?.customer?.name || 'Walk-in Customer'}</p>
                    {isGstMode && (
                        <>
                            <p><span className="font-semibold">GSTIN:</span> {invoice?.customer?.gstin || 'Not Provided'}</p>
                            <p><span className="font-semibold">POS:</span> {placeOfSupply || '-'}</p>
                        </>
                    )}
                </div>

                <div className="py-3 border-b border-dashed border-slate-300">
                    <div className="grid grid-cols-[1fr_auto_auto] text-[10px] font-bold uppercase tracking-wide text-slate-600 pb-2">
                        <span>Item</span>
                        <span className="text-center">Qty</span>
                        <span className="text-right">Amount</span>
                    </div>
                    <div className="space-y-2">
                        {lines.map((line, idx) => {
                            const qty = toNumber(line.quantity);
                            const rate = toNumber(line.unitPrice);
                            const lineTax = toNumber(line.cgst) + toNumber(line.sgst) + toNumber(line.igst);
                            const lineTotal = toNumber(line.total);
                            const lineTaxable = Math.max(0, lineTotal - lineTax);
                            const lineDiscount = toNumber(line.discountAmount) || Math.max(0, (qty * rate) - lineTaxable);
                            return (
                                <div key={`${line.description || 'line'}-${idx}`} className="text-[11px] border-b border-slate-50 pb-1 last:border-0 last:pb-0">
                                    <div className="flex justify-between items-start gap-2 font-medium">
                                        <div className="flex flex-col">
                                            <span className="whitespace-pre-line break-words">{line.description || '-'}</span>
                                            {lineDiscount > 0 && (
                                                <span className="text-[9px] text-slate-500 italic mt-0.5">Discount: {formatInr(lineDiscount)}</span>
                                            )}
                                        </div>
                                        {line.hsnCode ? <span className="text-[9px] text-slate-500 shrink-0">({line.hsnCode})</span> : null}
                                    </div>
                                    <div className="flex justify-between text-[10px] text-slate-600 mt-0.5">
                                        <span>{formatInr(rate)} x {qty.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
                                        <span className="font-semibold text-slate-900">{formatInr(lineTotal)}</span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="pt-3 space-y-1 text-[11px]">
                    <div className="flex justify-between">
                        <span className="text-slate-600">Subtotal</span>
                        <span>{formatInr(subtotal)}</span>
                    </div>
                    {toNumber(invoice?.itemDiscountAmount) > 0 && (
                        <div className="flex justify-between text-red-600">
                            <span className="">Item Discount</span>
                            <span>-{formatInr(invoice.itemDiscountAmount)}</span>
                        </div>
                    )}
                    {toNumber(invoice?.billDiscountAmount) > 0 && (
                        <div className="flex justify-between text-red-600">
                            <span className="">Bill Discount</span>
                            <span>-{formatInr(invoice.billDiscountAmount)}</span>
                        </div>
                    )}
                    {isGstMode && (!isInterState ? (
                        <>
                            <div className="flex justify-between">
                                <span className="text-slate-600">CGST ({cgstRate.toFixed(1)}%)</span>
                                <span>{formatInr(cgstTotal)}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-600">SGST ({sgstRate.toFixed(1)}%)</span>
                                <span>{formatInr(sgstTotal)}</span>
                            </div>
                        </>
                    ) : (
                        <div className="flex justify-between">
                            <span className="text-slate-600">IGST ({igstRate.toFixed(1)}%)</span>
                            <span>{formatInr(igstTotal)}</span>
                        </div>
                    ))}
                    {toNumber(invoice?.roundOffAmount) !== 0 && (
                        <div className="flex justify-between italic text-slate-500">
                            <span>Round-off</span>
                            <span>{toNumber(invoice?.roundOffAmount) > 0 ? '+' : ''}{formatInr(invoice?.roundOffAmount)}</span>
                        </div>
                    )}
                    <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-black">
                        <span>{isGstMode ? 'Total' : 'Net Total'}</span>
                        <span>{formatInr(grandTotal)}</span>
                    </div>
                    <div className="print-export-hide flex justify-between">
                        <span className="text-slate-600">Paid</span>
                        <span>{formatInr(amountPaid)}</span>
                    </div>
                    <div className="print-export-hide flex justify-between font-semibold text-red-600">
                        <span>Balance</span>
                        <span>{formatInr(balanceDue)}</span>
                    </div>
                </div>
                {canRenderInvoiceQr && (
                    <div className="mt-3 pt-3 border-t border-dashed border-slate-300">
                        <UpiQrBlock
                            upiId={upiId}
                            upiPayeeName={upiPayeeName}
                            amount={grandTotal}
                            invoiceNumber={invoice?.number || ''}
                            compact
                        />
                    </div>
                )}
                {hasAnyBankDetails && (
                    <div className="mt-3 border-t border-dashed border-slate-300 pt-3 text-[10px] space-y-1">
                        <p className="font-semibold text-slate-700">Bank Details</p>
                        {effectiveShopDetails.bankDetails.bankAccountName && (
                            <p>
                                <span className="font-semibold">A/c Name:</span>{' '}
                                {effectiveShopDetails.bankDetails.bankAccountName}
                            </p>
                        )}
                        <p>
                            <span className="font-semibold">A/c No:</span>{' '}
                            {effectiveShopDetails.bankDetails.accountNumber}
                        </p>
                        <p>
                            <span className="font-semibold">IFSC:</span>{' '}
                            {effectiveShopDetails.bankDetails.ifscCode}
                        </p>
                    </div>
                )}
                <div className="mt-4 pt-2 border-t border-slate-200 text-center text-[8px] text-slate-500 italic">
                    software developed by: VM TechLabs. for software contact: 9442317887
                </div>

                {/* Invoice Terms */}
                <div className="mt-3 pt-2 border-t border-dashed border-slate-300 text-[8px] text-slate-500 space-y-0.5">
                    <p>1. Goods once sold will not be taken back or exchanged.</p>
                    {effectiveShopDetails.jurisdictionCity && (
                        <p>2. All disputes are subject to {effectiveShopDetails.jurisdictionCity} jurisdiction only.</p>
                    )}
                </div>

                {(invoiceNote || invoiceAttachments.length > 0) && (
                    <div className="mt-3 border-t border-dashed border-slate-300 pt-3 text-[9px] text-slate-600">
                        {invoiceNote && (
                            <div className="italic">
                                <p className="font-bold text-slate-700 not-italic uppercase tracking-tighter mb-1">Note:</p>
                                {invoiceNote}
                            </div>
                        )}
                        {invoiceAttachments.length > 0 && (
                            <div className={invoiceNote ? 'mt-2' : ''}>
                                <p className="font-bold text-slate-700 uppercase tracking-tighter mb-1">Attachments ({invoiceAttachments.length})</p>
                                <ul className="space-y-0.5">
                                    {invoiceAttachments.map((file: any, index: number) => (
                                        <li key={`${String(file?.name || 'attachment')}-${index}`} className="truncate" title={String(file?.name || '')}>
                                            {String(file?.url || '').trim() ? (
                                                <a
                                                    href={String(file.url)}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="text-emerald-700 underline"
                                                >
                                                    {String(file?.name || `Attachment ${index + 1}`)}
                                                </a>
                                            ) : (
                                                String(file?.name || `Attachment ${index + 1}`)
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>
                )}

                <div className="mt-6 pt-6 border-t border-slate-100 flex flex-col items-center">
                    <div className="w-32 border-b border-slate-300 mb-1"></div>
                    <p className="text-[9px] font-bold uppercase tracking-widest text-slate-500">Authorized Signatory</p>
                </div>
            </div>
        );
    }

    const documentWidthClass = isA5Print ? 'max-w-[620px]' : 'max-w-[800px]';
    const sectionPaddingClass = isA5Print ? 'p-7' : 'p-10';
    const addressSectionClass = isA5Print ? 'px-7 py-6' : 'px-10 py-8';
    const documentTitleClass = isA5Print ? 'text-3xl' : 'text-4xl';

    return (
        <div
            data-paper-size={selectedPaperSize}
            className={`w-full ${documentWidthClass} mx-auto bg-[var(--card-bg)] rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.05)] border border-[var(--card-border)] overflow-hidden min-h-[1000px] flex flex-col print:display-block print:min-h-0 print:rounded-none print:shadow-none print:border-none print:mx-0 ${className}`}
        >
            <style dangerouslySetInnerHTML={{
                __html: `
                @media print {
                    @page { 
                        margin: 5mm; 
                        size: auto;
                    }
                    body { 
                        background: white !important; 
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                    }
                    * {
                        overflow: visible !important;
                    }
                    .print-compact-row td {
                        padding-top: 2px !important;
                        padding-bottom: 2px !important;
                        line-height: 1.1 !important;
                    }
                    .invoice-footer {
                        break-inside: avoid !important;
                        margin-top: 10px !important;
                    }
                    .print-no-break {
                        break-inside: avoid !important;
                    }
                    /* Prevent empty first page */
                    html, body {
                        height: auto !important;
                        margin: 0 !important;
                        padding: 0 !important;
                    }
                    [data-paper-size="a4"], [data-paper-size="a5"] {
                        min-height: 0 !important;
                        box-shadow: none !important;
                        border: none !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        width: 100% !important;
                        max-width: none !important;
                    }
                }
            `}} />
            <div className={`${sectionPaddingClass} flex justify-between items-start print:pt-4 print:pb-2 invoice-header`}>
                <div className="flex items-center gap-4">
                    {hasProfileImage ? (
                        <div className="w-16 h-16 rounded-2xl overflow-hidden border border-emerald-600/35 bg-white print:border print:border-emerald-600">
                            <img
                                src={profileImageUrl}
                                alt={profileImageAlt}
                                className="w-full h-full object-cover"
                            />
                        </div>
                    ) : (
                        <div className="w-16 h-16 bg-emerald-600 rounded-2xl flex items-center justify-center text-white print:border print:border-emerald-600">
                            <FileText size={32} />
                        </div>
                    )}
                    <div>
                        <h1 className="text-2xl font-black text-[var(--text-primary)] uppercase tracking-tighter">
                            {effectiveShopDetails.name || 'YOUR BUSINESS'}
                        </h1>
                        <p className="text-xs font-medium text-[var(--text-secondary)] max-w-[260px] leading-relaxed mt-1">
                            {effectiveShopDetails.address || '-'}
                        </p>
                        {isGstMode && effectiveShopDetails.gstin && (
                            <p className="text-[10px] font-bold text-emerald-600 mt-1">GSTIN: {effectiveShopDetails.gstin}</p>
                        )}
                    </div>
                </div>

                <div className="text-right">
                    <h2 className={`${documentTitleClass} font-black text-[var(--text-muted)] uppercase tracking-tighter leading-none mb-1`}>
                        {resolveDocumentLabel(invoice, isGstMode)}
                    </h2>
                    <p className="text-sm font-bold text-[var(--text-primary)] tracking-tight">#{invoice?.number || '-'}</p>
                    <p className="text-xs font-medium text-[var(--text-secondary)] mt-1">Date: {currentDate}</p>
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-600 mt-1">
                        {copyLabel}
                    </p>
                    {dueDateDisplay && (
                        <p className="text-xs font-medium text-amber-600 mt-0.5">Due: {dueDateDisplay} <span className="text-[var(--text-muted)] font-normal">(Net {paymentDays} days)</span></p>
                    )}
                </div>
            </div>

            <div className={`${addressSectionClass} grid grid-cols-2 gap-12 print:gap-4 border-y border-[var(--card-border)] bg-[var(--bg-secondary)]/40 print:py-4`}>
                <div>
                    <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] mb-3 print:mb-1">Billed To</p>
                    <h3 className="text-md font-extrabold text-[var(--text-primary)]">
                        {invoice?.customer?.name || 'Walk-in Customer'}
                    </h3>
                    <p className="text-xs font-medium text-[var(--text-secondary)] mt-1 max-w-[250px] leading-relaxed">
                        {invoice?.customer?.billing || invoice?.customer?.billingAddress || '-'}
                    </p>
                    {isGstMode && (
                        <p className="text-xs font-bold text-[var(--text-primary)] mt-2 print:mt-1">
                            GSTIN: {invoice?.customer?.gstin || 'Not Provided'}
                        </p>
                    )}
                </div>
                <div>
                    <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] mb-3 print:mb-1">Ship To</p>
                    <h3 className="text-md font-extrabold text-[var(--text-primary)]">
                        {invoice?.customer?.name || 'Walk-in Customer'}
                    </h3>
                    <p className="text-xs font-medium text-[var(--text-secondary)] mt-1 max-w-[250px] leading-relaxed">
                        {invoice?.placeOfDelivery || invoice?.customer?.billing || invoice?.customer?.billingAddress || '-'}
                    </p>
                    {isGstMode && (
                        <p className="text-xs font-medium text-[var(--text-secondary)] mt-2">
                            Place of Supply: {placeOfSupply || '-'}
                        </p>
                    )}
                </div>
            </div>

            <div className={`${sectionPaddingClass} flex-1`}>
                <table className="w-full text-left">
                    <thead>
                        <tr className="border-b border-[var(--card-border)]">
                            <th className="pb-4 text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em]">Item & Description</th>
                            {isGstMode && (
                                <th className="pb-4 text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] text-center">HSN/SAC</th>
                            )}
                            <th className="pb-4 text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] text-center">Qty</th>
                            <th className="pb-4 text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] text-right">Rate</th>
                            {isGstMode && (
                                <th className="pb-4 text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] text-center">GST %</th>
                            )}
                            <th className="pb-4 text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] text-right">Amount</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--card-border)]">
                        {lines.map((line, idx) => {
                            const qty = toNumber(line.quantity);
                            const baseUnitPrice = toNumber(line.unitPrice);
                            const lineTax = toNumber(line.cgst) + toNumber(line.sgst) + toNumber(line.igst);
                            const lineTotal = toNumber(line.total);
                            const lineTaxable = Math.max(0, lineTotal - lineTax);
                            const netUnitPrice = qty > 0 ? lineTaxable / qty : baseUnitPrice;
                            const lineDiscount = toNumber(line.discountAmount) || Math.max(0, (qty * baseUnitPrice) - lineTaxable);
                            return (
                                <tr key={`${line.description || 'line'}-${idx}`} className="group print-compact-row">
                                    <td className="py-4 print:py-1.5 pl-10 print:pl-6">
                                        <p className="text-sm font-bold text-[var(--text-primary)] whitespace-pre-line">{line.description || '-'}</p>
                                        {lineDiscount > 0 && (
                                            <p className="text-[10px] font-medium text-[var(--text-secondary)] mt-1 italic uppercase tracking-wider">
                                                Discount: {formatInr(lineDiscount)}
                                            </p>
                                        )}
                                    </td>
                                    {isGstMode && (
                                        <td className="py-4 print:py-1 text-center text-xs font-bold text-[var(--text-secondary)]">{line.hsnCode || '-'}</td>
                                    )}
                                    <td className="py-4 print:py-1 text-center text-xs font-bold text-[var(--text-primary)]">
                                        {qty.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}{' '}
                                        <span className="text-[var(--text-secondary)] font-medium">{line.unit || ''}</span>
                                    </td>
                                    <td className="py-4 print:py-1 text-right text-xs font-bold text-[var(--text-primary)]">
                                        {formatInr(netUnitPrice)}
                                    </td>
                                    {isGstMode && (
                                        <td className="py-4 print:py-1 text-center text-xs font-bold text-emerald-600">
                                            {toNumber(line.taxRate).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}%
                                        </td>
                                    )}
                                    <td className="py-4 print:py-1 text-right text-sm font-black text-[var(--text-primary)]">
                                        {formatInr(lineTaxable)}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {/* Premium Header Layout */}
            <div className="px-10 py-8 print:px-6 print:py-4 border-b border-[var(--card-border)] bg-gradient-to-br from-[var(--bg-secondary)]/50 to-transparent relative overflow-hidden">
                <div className="flex justify-between items-end">
                    <div className="text-[10px] font-medium text-[var(--text-secondary)] italic max-w-[300px] leading-relaxed">
                        Certified that the particulars given above are true and correct and
                        the amount indicated represents the price actually charged.
                    </div>
                    <div className="w-72 space-y-3">
                        <div className="flex justify-between text-xs font-bold">
                            <span className="text-[var(--text-secondary)]">Subtotal</span>
                            <span className="text-[var(--text-primary)] font-black tracking-tight">{formatInr(subtotal)}</span>
                        </div>
                        {isGstMode && (!isInterState ? (
                            <>
                                <div className="flex justify-between text-xs font-bold">
                                    <span className="text-[var(--text-secondary)]">CGST ({cgstRate.toFixed(1)}%)</span>
                                    <span className="text-[var(--text-primary)] font-black tracking-tight">{formatInr(cgstTotal)}</span>
                                </div>
                                <div className="flex justify-between text-xs font-bold">
                                    <span className="text-[var(--text-secondary)]">SGST ({sgstRate.toFixed(1)}%)</span>
                                    <span className="text-[var(--text-primary)] font-black tracking-tight">{formatInr(sgstTotal)}</span>
                                </div>
                            </>
                        ) : (
                            <div className="flex justify-between text-xs font-bold">
                                <span className="text-[var(--text-secondary)]">IGST ({igstRate.toFixed(1)}%)</span>
                                <span className="text-[var(--text-primary)] font-black tracking-tight">{formatInr(igstTotal)}</span>
                            </div>
                        ))}

                        {toNumber(invoice?.itemDiscountAmount) > 0 && (
                            <div className="flex justify-between text-xs font-bold text-red-500">
                                <span>Item Discount</span>
                                <span className="font-black">-{formatInr(invoice.itemDiscountAmount)}</span>
                            </div>
                        )}
                        {toNumber(invoice?.billDiscountAmount) > 0 && (
                            <div className="flex justify-between text-xs font-bold text-red-500">
                                <span>Bill Discount</span>
                                <span className="font-black">-{formatInr(invoice.billDiscountAmount)}</span>
                            </div>
                        )}
                        {toNumber(invoice?.roundOffAmount) !== 0 && (
                            <div className="flex justify-between text-xs font-bold italic text-[var(--text-muted)]">
                                <span>Round-off</span>
                                <span className="font-black">
                                    {toNumber(invoice?.roundOffAmount) > 0 ? '+' : ''}
                                    {formatInr(invoice?.roundOffAmount)}
                                </span>
                            </div>
                        )}
                        <div className="pt-3 border-t border-[var(--card-border)]">
                            <div className="flex justify-between items-center">
                                <span className="text-lg font-black text-[var(--text-primary)] tracking-tighter uppercase">{isGstMode ? 'Total' : 'Net Total'}</span>
                                <span className="text-2xl font-black text-emerald-600 tracking-tighter">{formatInr(grandTotal)}</span>
                            </div>
                        </div>
                        <div className="pt-2">
                            <div className="print-export-hide flex justify-between text-xs font-bold">
                                <span className="text-emerald-600">Amount Paid</span>
                                <span className="text-[var(--text-primary)]">{formatInr(amountPaid)}</span>
                            </div>
                            <div className="print-export-hide flex justify-between text-xs font-bold mt-1">
                                <span className="text-red-500 font-black">Balance Due</span>
                                <span className="text-red-500 font-black">{formatInr(balanceDue)}</span>
                            </div>
                            {invoice?.paymentMode && (
                                <div className="flex justify-between text-[10px] font-bold mt-2">
                                    <span className="text-[var(--text-secondary)]">Payment Mode</span>
                                    <span className="text-[var(--text-primary)]">{invoice.paymentMode}</span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <div className="mt-6 print:mt-4 grid grid-cols-2 gap-8 print:gap-10 items-start invoice-footer border-t border-[var(--card-border)] pt-6 print:pt-4">
                    {/* Left Column: Bank Details & Terms */}
                    <div className="space-y-4">
                        {hasAnyBankDetails && (
                            <div className="p-4 print:p-2 rounded-2xl bg-[var(--bg-secondary)]/40 border border-[var(--card-border)] print:border-none print:bg-transparent print:p-0">
                                <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] mb-3 print:mb-1 underline">Bank Details for Payment</p>
                                <div className="space-y-2 print:space-y-1 text-xs font-bold text-[var(--text-primary)]">
                                    {effectiveShopDetails.bankDetails.bankAccountName && (
                                        <div className="flex justify-between border-b border-[var(--card-border)]/50 pb-1 print:border-none print:pb-0">
                                            <span className="text-[var(--text-secondary)] font-medium">A/c Name:</span>
                                            <span className="ml-2">{effectiveShopDetails.bankDetails.bankAccountName || '-'}</span>
                                        </div>
                                    )}
                                    <div className="flex justify-between border-b border-[var(--card-border)]/50 pb-1 print:border-none print:pb-0">
                                        <span className="text-[var(--text-secondary)] font-medium">Bank Name:</span>
                                        <span className="ml-2">{effectiveShopDetails.bankDetails.bankName || '-'}</span>
                                    </div>
                                    <div className="flex justify-between border-b border-[var(--card-border)]/50 pb-1 print:border-none print:pb-0">
                                        <span className="text-[var(--text-secondary)] font-medium">A/c No:</span>
                                        <span className="ml-2">{effectiveShopDetails.bankDetails.accountNumber || '-'}</span>
                                    </div>
                                    <div className="flex justify-between border-b border-[var(--card-border)]/50 pb-1 print:border-none print:pb-0">
                                        <span className="text-[var(--text-secondary)] font-medium">IFSC:</span>
                                        <span className="ml-2 font-mono">{effectiveShopDetails.bankDetails.ifscCode || '-'}</span>
                                    </div>
                                    {effectiveShopDetails.bankDetails.branchName && (
                                        <div className="flex justify-between">
                                            <span className="text-[var(--text-secondary)] font-medium">Branch:</span>
                                            <span className="ml-2">{effectiveShopDetails.bankDetails.branchName || '-'}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {(invoiceNote || invoiceAttachments.length > 0) && (
                            <div className="p-4 print:p-2 rounded-2xl bg-[var(--bg-secondary)]/40 border border-[var(--card-border)] print:border-none print:bg-transparent print:p-0">
                                {invoiceNote && (
                                    <div>
                                        <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] mb-1">Invoice Note</p>
                                        <p className="text-xs text-[var(--text-secondary)] whitespace-pre-wrap leading-relaxed">{invoiceNote}</p>
                                    </div>
                                )}
                                {invoiceAttachments.length > 0 && (
                                    <div className={invoiceNote ? 'mt-3' : ''}>
                                        <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] mb-1">
                                            Attachments ({invoiceAttachments.length})
                                        </p>
                                        <ul className="space-y-1">
                                            {invoiceAttachments.map((file: any, index: number) => (
                                                <li
                                                    key={`${String(file?.name || 'attachment')}-${index}`}
                                                    className="text-xs text-[var(--text-secondary)] truncate"
                                                    title={String(file?.name || '')}
                                                >
                                                    {String(file?.url || '').trim() ? (
                                                        <a
                                                            href={String(file.url)}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="text-[var(--primary)] underline"
                                                        >
                                                            {String(file?.name || `Attachment ${index + 1}`)}
                                                        </a>
                                                    ) : (
                                                        String(file?.name || `Attachment ${index + 1}`)
                                                    )}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="flex items-center gap-2 pt-2 print:pt-4">
                            <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center print:hidden">
                                <CheckCircle size={16} />
                            </div>
                            <div>
                                <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest leading-tight">Authorized Signatory</p>
                                <p className="text-[9px] text-[var(--text-muted)] mt-1 print:mt-0">{effectiveShopDetails.name}</p>
                            </div>
                        </div>
                    </div>

                    {/* Right Column: UPI & System Info */}
                    <div className="flex flex-col items-end gap-6 print:gap-4">
                        {canRenderInvoiceQr && (
                            <div className="w-full max-w-[180px] print:max-w-[110px] bg-white p-2 rounded-xl border border-[var(--card-border)] print:border-none print:p-0">
                                <UpiQrBlock
                                    upiId={upiId}
                                    upiPayeeName={upiPayeeName}
                                    amount={grandTotal}
                                    invoiceNumber={invoice?.number || ''}
                                    compact
                                />
                                <p className="text-[8px] font-bold text-center text-[var(--text-muted)] mt-2 uppercase tracking-tighter print:mt-1">Scan to pay via UPI</p>
                            </div>
                        )}
                        <div className="text-right">
                            <p className="text-[9px] font-bold text-[var(--text-muted)] uppercase tracking-widest mb-0.5">VMBillX Cloud Billing</p>
                            <p className="text-[8px] text-[var(--text-muted)] opacity-70 italic tracking-tighter">This is a computer generated document.</p>
                        </div>
                    </div>
                </div>

                <div className="mt-4 mb-2 text-center text-[9px] text-[var(--text-muted)] opacity-60 font-medium">
                    software developed by: VM TechLabs. for software contact: 9442317887
                </div>

                {/* Invoice Terms */}
                <div className="mx-6 mb-4 pt-3 border-t border-[var(--card-border)] text-[9px] text-[var(--text-muted)] space-y-0.5">
                    <p>1. Goods once sold will not be taken back or exchanged.</p>
                    {effectiveShopDetails.jurisdictionCity && (
                        <p>2. All disputes are subject to {effectiveShopDetails.jurisdictionCity} jurisdiction only.</p>
                    )}
                </div>
            </div>
        </div>
    );
}
