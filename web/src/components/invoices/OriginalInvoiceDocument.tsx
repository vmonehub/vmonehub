'use client';

import React from 'react';
import { useShop } from '@/context/ShopContext';
import { FileText, CheckCircle } from 'lucide-react';
import {
    resolveBuyerPlaceOfSupply,
    resolveDefaultPlaceOfSupply,
    isInterStateTransaction,
} from '@/utils/gstState';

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
};

type InvoiceView = {
    id?: string;
    number?: string;
    date?: string | Date;
    status?: string;
    documentType?: string | null;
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
};

type InvoiceShopDetails = {
    name?: string;
    address?: string;
    gstin?: string;
    stateCode?: string;
    bankDetails?: {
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

const resolveDocumentLabel = (invoice: InvoiceView) => {
    if (String(invoice?.status || '').toUpperCase() === 'QUOTATION') return 'QUOTATION';
    const type = String(invoice?.documentType || 'INV').toUpperCase();
    if (type === 'PROFORMA') return 'PROFORMA';
    if (type === 'DN') return 'DELIVERY CHALLAN';
    if (type === 'CN') return 'CREDIT NOTE';
    return 'INVOICE';
};

export function OriginalInvoiceDocument({
    invoice,
    className = '',
    shopDetailsOverride = null,
}: OriginalInvoiceDocumentProps) {
    const { shopDetails } = useShop();
    const effectiveShopDetails = {
        ...shopDetails,
        ...(shopDetailsOverride || {}),
        bankDetails: {
            ...(shopDetails.bankDetails || {}),
            ...((shopDetailsOverride && shopDetailsOverride.bankDetails) || {}),
        },
    };
    const currentDate = new Date(invoice?.date || new Date()).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });

    const supplierPlaceOfSupply = resolveDefaultPlaceOfSupply(effectiveShopDetails);
    const buyerPlaceOfSupply = resolveBuyerPlaceOfSupply(
        invoice?.customer?.gstin,
        invoice?.placeOfSupply || null,
        effectiveShopDetails,
    );
    const placeOfSupply = invoice?.placeOfSupply || buyerPlaceOfSupply || supplierPlaceOfSupply;
    const isInterState = isInterStateTransaction(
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

    return (
        <div className={`w-full max-w-[800px] mx-auto bg-[var(--card-bg)] rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.05)] border border-[var(--card-border)] overflow-hidden min-h-[1000px] flex flex-col ${className}`}>
            <div className="p-10 flex justify-between items-start">
                <div className="flex items-center gap-4">
                    <div className="w-16 h-16 bg-emerald-600 rounded-2xl flex items-center justify-center text-white">
                        <FileText size={32} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-black text-[var(--text-primary)] uppercase tracking-tighter">
                            {effectiveShopDetails.name || 'YOUR BUSINESS'}
                        </h1>
                        <p className="text-xs font-medium text-[var(--text-secondary)] max-w-[260px] leading-relaxed mt-1">
                            {effectiveShopDetails.address || '-'}
                        </p>
                        {effectiveShopDetails.gstin && (
                            <p className="text-[10px] font-bold text-emerald-600 mt-1">GSTIN: {effectiveShopDetails.gstin}</p>
                        )}
                    </div>
                </div>

                <div className="text-right">
                    <h2 className="text-4xl font-black text-[var(--text-muted)] uppercase tracking-tighter leading-none mb-1">
                        {resolveDocumentLabel(invoice)}
                    </h2>
                    <p className="text-sm font-bold text-[var(--text-primary)] tracking-tight">#{invoice?.number || '-'}</p>
                    <p className="text-xs font-medium text-[var(--text-secondary)] mt-1">Date: {currentDate}</p>
                </div>
            </div>

            <div className="px-10 py-8 grid grid-cols-2 gap-12 border-y border-[var(--card-border)] bg-[var(--bg-secondary)]/40">
                <div>
                    <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] mb-3">Billed To</p>
                    <h3 className="text-md font-extrabold text-[var(--text-primary)]">
                        {invoice?.customer?.name || 'Walk-in Customer'}
                    </h3>
                    <p className="text-xs font-medium text-[var(--text-secondary)] mt-1 max-w-[250px] leading-relaxed">
                        {invoice?.customer?.billing || invoice?.customer?.billingAddress || '-'}
                    </p>
                    <p className="text-xs font-bold text-[var(--text-primary)] mt-2">
                        GSTIN: {invoice?.customer?.gstin || 'Not Provided'}
                    </p>
                </div>
                <div>
                    <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] mb-3">Ship To</p>
                    <h3 className="text-md font-extrabold text-[var(--text-primary)]">
                        {invoice?.customer?.name || 'Walk-in Customer'}
                    </h3>
                    <p className="text-xs font-medium text-[var(--text-secondary)] mt-1 max-w-[250px] leading-relaxed">
                        {invoice?.placeOfDelivery || invoice?.customer?.billing || invoice?.customer?.billingAddress || '-'}
                    </p>
                    <p className="text-xs font-medium text-[var(--text-secondary)] mt-2">
                        Place of Supply: {placeOfSupply || '-'}
                    </p>
                </div>
            </div>

            <div className="p-10 flex-1">
                <table className="w-full text-left">
                    <thead>
                        <tr className="border-b border-[var(--card-border)]">
                            <th className="pb-4 text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em]">Item & Description</th>
                            <th className="pb-4 text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] text-center">HSN/SAC</th>
                            <th className="pb-4 text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] text-center">Qty</th>
                            <th className="pb-4 text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] text-right">Rate</th>
                            <th className="pb-4 text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] text-center">GST %</th>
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
                            const lineDiscount = Math.max(0, (qty * baseUnitPrice) - lineTaxable);
                            return (
                                <tr key={`${line.description || 'line'}-${idx}`} className="group">
                                    <td className="py-5">
                                        <p className="text-sm font-bold text-[var(--text-primary)]">{line.description || '-'}</p>
                                        {lineDiscount > 0 && (
                                            <p className="text-[10px] font-medium text-[var(--text-secondary)] mt-1 italic uppercase tracking-wider">
                                                Discount: {formatInr(lineDiscount)}
                                            </p>
                                        )}
                                    </td>
                                    <td className="py-5 text-center text-xs font-bold text-[var(--text-secondary)]">{line.hsnCode || '-'}</td>
                                    <td className="py-5 text-center text-xs font-bold text-[var(--text-primary)]">
                                        {qty.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}{' '}
                                        <span className="text-[var(--text-secondary)] font-medium">{line.unit || ''}</span>
                                    </td>
                                    <td className="py-5 text-right text-xs font-bold text-[var(--text-primary)]">
                                        {formatInr(netUnitPrice)}
                                        {lineDiscount > 0 && (
                                            <div className="text-[10px] font-medium text-[var(--text-muted)]">
                                                Base: {formatInr(baseUnitPrice)}
                                            </div>
                                        )}
                                    </td>
                                    <td className="py-5 text-center text-xs font-bold text-emerald-600">
                                        {toNumber(line.taxRate).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}%
                                    </td>
                                    <td className="py-5 text-right text-sm font-black text-[var(--text-primary)]">
                                        {formatInr(lineTaxable)}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            <div className="p-10 border-t border-[var(--card-border)] bg-[var(--bg-secondary)]/30">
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
                        {!isInterState ? (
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
                        )}
                        <div className="pt-3 border-t border-[var(--card-border)]">
                            <div className="flex justify-between items-center">
                                <span className="text-lg font-black text-[var(--text-primary)] tracking-tighter uppercase">Total</span>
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

                <div className="mt-12 flex justify-between items-end">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                                <CheckCircle size={16} />
                            </div>
                            <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Authorized Signatory</p>
                        </div>
                    </div>
                    <div className="text-right">
                        <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-1">Generated By</p>
                        <p className="text-xs font-extrabold text-[var(--text-primary)] tracking-tight">BILLX POWERED SYSTEM</p>
                    </div>
                </div>

                {effectiveShopDetails.bankDetails?.accountNumber && (
                    <div className="mt-8 pt-6 border-t border-[var(--card-border)]">
                        <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em] mb-3">Bank Details for Payment</p>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs font-bold text-[var(--text-primary)]">
                            <div>
                                <span className="text-[var(--text-secondary)] block mb-1">Bank Name</span>
                                {effectiveShopDetails.bankDetails.bankName || '-'}
                            </div>
                            <div>
                                <span className="text-[var(--text-secondary)] block mb-1">Account Number</span>
                                {effectiveShopDetails.bankDetails.accountNumber || '-'}
                            </div>
                            <div>
                                <span className="text-[var(--text-secondary)] block mb-1">IFSC Code</span>
                                {effectiveShopDetails.bankDetails.ifscCode || '-'}
                            </div>
                            <div>
                                <span className="text-[var(--text-secondary)] block mb-1">Branch</span>
                                {effectiveShopDetails.bankDetails.branchName || '-'}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
