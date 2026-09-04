'use client';
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { FileCheck, ShieldAlert, Cpu, RefreshCw, CheckCircle2, QrCode, Loader2, AlertTriangle, Building2, Receipt, Printer, Eye, Upload } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { getTokenFromStorage } from '@/lib/auth/token';
import { PortalModal } from '@/components/ui/PortalModal';
import { useShop } from '@/context/ShopContext';
import { OriginalInvoiceDocument } from '@/components/invoices/OriginalInvoiceDocument';
import { printElementById } from '@/utils/print';
import { EmptyState } from '@/components/system-states/EmptyState';

export default function EInvoicingPage() {
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<'pending' | 'generated' | 'failed'>('pending');
    const [summary, setSummary] = useState({ pending: 0, generatedMonth: 0, failed: 0 });
    const [invoices, setInvoices] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isActioning, setIsActioning] = useState<string | null>(null);
    const [confirmInvoice, setConfirmInvoice] = useState<any>(null);
    const [cancelInvoice, setCancelInvoice] = useState<any>(null);
    const [cancelReason, setCancelReason] = useState("1");
    const [cancelRemark, setCancelRemark] = useState("Cancelled");
    const { shopDetails } = useShop();

    const [printInvoice, setPrintInvoice] = useState<any>(null);
    const [isPrinting, setIsPrinting] = useState<string | null>(null);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

    const handlePrintInvoice = async (invoiceId: string) => {
        setIsPrinting(invoiceId);
        try {
            const token = getTokenFromStorage();
            const res = await fetch(`${API_URL}/reports/invoice-view/${invoiceId}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setPrintInvoice(data);
            } else {
                alert('Failed to load invoice details for printing');
            }
        } catch (error) {
            console.error('Error loading invoice details:', error);
            alert('Failed to load invoice details');
        } finally {
            setIsPrinting(null);
        }
    };

    useEffect(() => {
        if (printInvoice) {
            const timer = setTimeout(() => {
                const printed = printElementById('einvoicing-dashboard-print', {
                    title: `E-Invoice_${printInvoice.number || printInvoice.id}`
                });
                if (!printed) {
                    alert('Failed to generate print preview.');
                }
                setPrintInvoice(null);
            }, 100);
            return () => clearTimeout(timer);
        }
    }, [printInvoice]);

    const fetchSummary = async () => {
        try {
            const token = getTokenFromStorage();
            if (!token) return;
            const res = await fetch(`${API_URL}/gst/summary`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                if (data?.eInvoicing) {
                    setSummary(data.eInvoicing);
                }
            }
        } catch (error) {
            console.error('Error fetching GST summary:', error);
        }
    };

    const fetchInvoices = async () => {
        setIsLoading(true);
        try {
            const token = getTokenFromStorage();
            if (!token) {
                setIsLoading(false);
                return;
            }
            const res = await fetch(`${API_URL}/gst/invoices?type=E_INVOICE&status=${activeTab}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setInvoices(Array.isArray(data) ? data : []);
            } else {
                setInvoices([]);
            }
        } catch (error) {
            console.error('Error fetching compliance invoices:', error);
            setInvoices([]);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchSummary();
    }, []);

    useEffect(() => {
        fetchInvoices();
    }, [activeTab]);

    const handleGenerateIrn = async () => {
        if (!confirmInvoice) return;
        setIsActioning(confirmInvoice.id);
        try {
            const token = getTokenFromStorage();
            if (!token) throw new Error("Authentication required");

            const complianceRes = await fetch(`${API_URL}/gst/invoices/${confirmInvoice.id}/generate-irn`, {
                method: 'POST',
                headers: { 
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (!complianceRes.ok) {
                const errData = await complianceRes.json().catch(() => ({}));
                throw new Error(errData.message || "NIC Compliance Push Failed via Backend");
            }

            setConfirmInvoice(null);
            fetchSummary();
            fetchInvoices();
            alert("IRN Generated & Synced Successfully!");
            
        } catch (error: any) {
            console.error('Error generating IRN:', error);
            alert(`Compliance Error: ${error.message || 'Verification Failed'}`);
        } finally {
            setIsActioning(null);
        }
    };

    const handleGenerateEwb = async (invoiceId: string) => {
        setIsActioning(`ewb_${invoiceId}`);
        try {
            const token = getTokenFromStorage();
            if (!token) throw new Error("Authentication required");

            const res = await fetch(`${API_URL}/gst/invoices/${invoiceId}/generate-ewaybill`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!res.ok) {
                let errMessage = "Failed to generate E-Way Bill";
                try {
                    const errData = await res.json();
                    if (errData?.message) errMessage = errData.message;
                } catch (e) {}
                throw new Error(errMessage);
            }

            alert("E-Way Bill Generated Successfully!");
            fetchInvoices();
        } catch (error: any) {
            console.warn('Error generating EWB:', error.message || error);
            alert(`Error: ${error.message}`);
        } finally {
            setIsActioning(null);
        }
    };

    const handleCancelIrn = async () => {
        if (!cancelInvoice) return;
        setIsActioning(`cancel_${cancelInvoice.id}`);
        try {
            const token = getTokenFromStorage();
            if (!token) throw new Error("Authentication required");

            const res = await fetch(`${API_URL}/gst/invoices/${cancelInvoice.id}/cancel-irn`, {
                method: 'POST',
                headers: { 
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    reasonCode: cancelReason,
                    remark: cancelRemark
                })
            });

            if (!res.ok) {
                let errMessage = "Failed to cancel IRN";
                try {
                    const errData = await res.json();
                    if (errData?.message) errMessage = errData.message;
                } catch (e) {}
                throw new Error(errMessage);
            }

            alert("IRN Cancelled Successfully!");
            setCancelInvoice(null);
            fetchInvoices();
            fetchSummary();
        } catch (error: any) {
            console.warn('Error cancelling IRN:', error.message || error);
            alert(`Error: ${error.message}`);
        } finally {
            setIsActioning(null);
        }
    };

    return (
        <div className="mx-auto w-full px-4 sm:px-6 py-6 pb-12">
            {/* 1. Header */}
            <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                    <div className="flex items-center gap-2">
                        <h1 className="text-[20px] font-semibold leading-6 text-gray-900">E-Invoicing Management</h1>
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-teal-50 text-teal-700 border border-teal-200/60">
                            <span className="h-1.5 w-1.5 rounded-full bg-teal-500 animate-pulse" />
                            NIC Live Link
                        </span>
                    </div>
                    <p className="mt-1 text-[13px] text-gray-500">
                        Authenticate B2B invoices with the Government IRP, generate IRN hash, and print signed QR codes.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        className="h-9 rounded-md px-3 text-[12px] border-gray-200 bg-white text-gray-700 hover:bg-gray-50 shadow-sm"
                        leftIcon={<RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />}
                        onClick={() => { fetchSummary(); fetchInvoices(); }}
                    >
                        Sync NIC
                    </Button>
                </div>
            </header>

            {/* 2. KPI Cards */}
            <div className="mb-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Action Required</span>
                    <span className="text-[20px] font-semibold text-teal-700 font-sans tabular-nums">
                        {summary.pending}
                    </span>
                    <span className="text-[11px] text-gray-400">Pending B2B invoices awaiting IRN</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Generated IRNs</span>
                    <span className="text-[20px] font-semibold text-teal-600 font-sans tabular-nums">
                        {summary.generatedMonth}
                    </span>
                    <span className="text-[11px] text-gray-400">Successfully authenticated this month</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Failed Validations</span>
                    <span className="text-[20px] font-semibold text-rose-600 font-sans tabular-nums">
                        {summary.failed}
                    </span>
                    <span className="text-[11px] text-rose-600/80 font-medium">Requires GSTIN/HSN correction</span>
                </div>
            </div>

            {/* 3. Segmented Tabs */}
            <div className="mb-6 flex items-center gap-1 overflow-x-auto rounded-lg border border-gray-200 bg-gray-100 p-1 shadow-sm">
                {[
                    { id: 'pending', label: `Pending IRN (${summary.pending})`, icon: RefreshCw },
                    { id: 'generated', label: `Generated (${summary.generatedMonth})`, icon: CheckCircle2 },
                    { id: 'failed', label: `Failed (${summary.failed})`, icon: ShieldAlert },
                ].map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id as any)}
                            className={`flex items-center gap-2 whitespace-nowrap rounded-md px-3.5 py-1.5 text-[12px] font-medium transition-all ${
                                isActive
                                    ? 'bg-teal-600 text-white shadow-sm border-transparent font-semibold'
                                    : 'text-gray-600 hover:text-gray-900 hover:bg-white/50'
                            }`}
                        >
                            <Icon size={14} className={isActive ? 'text-teal-600' : 'text-gray-400'} />
                            <span>{tab.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* 4. Table */}
            {isLoading ? (
                <div className="flex items-center justify-center p-16 rounded-lg border border-gray-200 bg-white">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600" />
                </div>
            ) : invoices.length === 0 ? (
                <div className="p-8 rounded-lg border border-gray-200 bg-white">
                    <EmptyState
                        title={
                            activeTab === 'pending'
                                ? 'No pending invoices for e-invoicing'
                                : activeTab === 'generated'
                                ? 'No e-invoices generated yet'
                                : 'No failed compliance records'
                        }
                        message={
                            activeTab === 'pending'
                                ? 'All registered B2B invoices have IRN numbers assigned.'
                                : activeTab === 'generated'
                                ? 'Generated IRNs with QR codes will appear here for reprint and download.'
                                : 'Great job! No invoices encountered format or portal rejections.'
                        }
                    />
                </div>
            ) : (
                <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-gray-50/80 border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                                    <th className="px-3 py-2.5">Invoice #</th>
                                    <th className="px-3 py-2.5">Customer Name</th>
                                    <th className="px-3 py-2.5">Buyer GSTIN</th>
                                    {activeTab === 'generated' && <th className="px-3 py-2.5">IRN Reference</th>}
                                    {activeTab === 'failed' && <th className="px-3 py-2.5">Error Detail</th>}
                                    <th className="px-3 py-2.5 text-right">Invoice Total</th>
                                    <th className="px-3 py-2.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 text-[12px] text-gray-700">
                                {invoices.map((inv) => (
                                    <tr key={inv.id} className="h-10 hover:bg-gray-50/80 transition-colors">
                                        <td className="px-3 py-2 font-mono font-medium text-[11px] text-gray-900">
                                            {inv.number}
                                        </td>
                                        <td className="px-3 py-2 font-medium text-gray-900 truncate">
                                            {inv.customer?.name || '-'}
                                        </td>
                                        <td className="px-3 py-2 font-mono text-[11px] text-gray-600">
                                            {inv.customer?.gstin || 'UNREGISTERED'}
                                        </td>
                                        {activeTab === 'generated' && (
                                            <td className="px-3 py-2 font-mono text-[11px] text-gray-500 truncate" title={inv.irn}>
                                                {inv.irn ? `${inv.irn.slice(0, 16)}...` : '-'}
                                            </td>
                                        )}
                                        {activeTab === 'failed' && (
                                            <td className="px-3 py-2 text-rose-600 text-[11px]">
                                                Compliance error check required
                                            </td>
                                        )}
                                        <td className="px-3 py-2 text-right font-medium text-gray-900 tabular-nums">
                                            ₹{Number(inv.grandTotal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                        </td>
                                        <td className="px-3 py-2 text-right">
                                            {activeTab === 'pending' ? (
                                                <Button
                                                    variant="fresh"
                                                    size="sm"
                                                    className="h-7 text-[11px] !bg-teal-600 px-3 text-white hover:!bg-teal-700 shadow-sm"
                                                    leftIcon={<QrCode size={12} />}
                                                    onClick={() => router.push(`/portal/gst/e-invoicing/prepare/${inv.id}`)}
                                                >
                                                    Prepare & Push
                                                </Button>
                                            ) : activeTab === 'generated' ? (
                                                <div className="flex flex-wrap items-center justify-end gap-1.5">
                                                    {!inv.ewayBillNo && (
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            className="h-7 text-[11px] px-2.5 border-teal-200 text-teal-700 hover:bg-teal-50"
                                                            disabled={isActioning === `ewb_${inv.id}`}
                                                            onClick={() => handleGenerateEwb(inv.id)}
                                                        >
                                                            {isActioning === `ewb_${inv.id}` ? '...' : '+ E-Way Bill'}
                                                        </Button>
                                                    )}
                                                    <button
                                                        onClick={() => setCancelInvoice(inv)}
                                                        className="px-2 py-1 border border-rose-200 text-rose-600 rounded text-[11px] hover:bg-rose-50 transition-colors"
                                                    >
                                                        Cancel
                                                    </button>
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        className="h-7 text-[11px] px-2.5 border-gray-200 bg-white"
                                                        leftIcon={<Printer size={12} />}
                                                        disabled={isPrinting === inv.id}
                                                        onClick={() => handlePrintInvoice(inv.id)}
                                                    >
                                                        {isPrinting === inv.id ? 'Loading...' : 'Print'}
                                                    </Button>
                                                </div>
                                            ) : (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    className="h-7 text-[11px] px-2.5 text-rose-600 border-rose-200 hover:bg-rose-50"
                                                    leftIcon={<RefreshCw size={12} />}
                                                    onClick={() => router.push(`/portal/gst/e-invoicing/prepare/${inv.id}`)}
                                                >
                                                    Fix & Retry
                                                </Button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Confirmation Modal */}
            <PortalModal
                isOpen={!!confirmInvoice}
                onClose={() => setConfirmInvoice(null)}
                title="Authenticate Government E-Invoice"
            >
                {confirmInvoice && (
                    <div className="p-5 space-y-4 w-full sm:w-[460px] text-[12px]">
                        <div className="p-3 bg-teal-50 border border-teal-100 rounded-lg flex items-start gap-2.5">
                            <AlertTriangle size={18} className="text-teal-600 shrink-0 mt-0.5" />
                            <div>
                                <h4 className="font-semibold text-teal-900 text-[12px]">Legal Push to NIC Portal</h4>
                                <p className="text-teal-700/80 text-[11px] mt-0.5 leading-relaxed">
                                    Document data will be authenticated via GSTZen IRP. This action is irreversible once the IRN hash is generated.
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 block mb-1">Buyer GSTIN</span>
                                <div className="font-mono font-semibold text-gray-900 text-[12px]">
                                    {confirmInvoice.customer?.gstin || "UNREGISTERED"}
                                </div>
                                <div className="text-[11px] text-gray-500 mt-0.5 truncate">
                                    {confirmInvoice.customer?.name}
                                </div>
                            </div>
                            <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 block mb-1">Invoice Value</span>
                                <div className="text-[14px] font-semibold text-teal-600 tabular-nums">
                                    ₹{Number(confirmInvoice.grandTotal || 0).toLocaleString('en-IN')}
                                </div>
                                <div className="text-[11px] text-gray-500 mt-0.5">
                                    Inv #{confirmInvoice.number}
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                            <Button
                                variant="outline"
                                size="sm"
                                className="h-8 text-[12px]"
                                onClick={() => setConfirmInvoice(null)}
                            >
                                Cancel
                            </Button>
                            <Button
                                variant="fresh"
                                size="sm"
                                className="h-8 !bg-teal-600 text-white hover:!bg-teal-700 text-[12px]"
                                disabled={!!isActioning}
                                onClick={handleGenerateIrn}
                                leftIcon={isActioning ? <Loader2 size={13} className="animate-spin" /> : <QrCode size={13} />}
                            >
                                {isActioning ? 'Pushing to NIC...' : 'Confirm & Push to NIC'}
                            </Button>
                        </div>
                    </div>
                )}
            </PortalModal>

            {/* Cancel IRN Modal */}
            <PortalModal
                isOpen={!!cancelInvoice}
                onClose={() => setCancelInvoice(null)}
                title="Cancel E-Invoice (IRN)"
            >
                {cancelInvoice && (
                    <div className="p-5 space-y-4 w-full sm:w-[400px]">
                        <div className="p-3 bg-rose-50 border border-rose-100 rounded-lg flex items-start gap-2.5 text-[12px]">
                            <AlertTriangle size={18} className="text-rose-600 shrink-0 mt-0.5" />
                            <div>
                                <h4 className="font-semibold text-rose-900">Cancel IRN on NIC Portal</h4>
                                <p className="text-rose-700/80 mt-0.5">
                                    IRN cancellation is only allowed within 24 hours of generation. Once cancelled, the same invoice number cannot be reused for a new IRN.
                                </p>
                            </div>
                        </div>

                        <div className="space-y-3 text-[12px]">
                            <div>
                                <label className="block text-gray-700 font-medium mb-1">Cancellation Reason</label>
                                <select 
                                    className="w-full h-9 rounded-md border-gray-300 shadow-sm focus:border-teal-500 focus:ring-teal-500 text-[12px]"
                                    value={cancelReason}
                                    onChange={e => setCancelReason(e.target.value)}
                                >
                                    <option value="1">1 - Duplicate</option>
                                    <option value="2">2 - Data Entry Mistake</option>
                                    <option value="3">3 - Order Cancelled</option>
                                    <option value="4">4 - Others</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-gray-700 font-medium mb-1">Remarks</label>
                                <input 
                                    type="text" 
                                    placeholder="Enter reason for cancellation"
                                    className="w-full h-9 rounded-md border-gray-300 shadow-sm focus:border-teal-500 focus:ring-teal-500 text-[12px]"
                                    value={cancelRemark}
                                    onChange={e => setCancelRemark(e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                            <Button variant="outline" size="sm" onClick={() => setCancelInvoice(null)}>
                                Close
                            </Button>
                            <Button 
                                variant="fresh" 
                                size="sm" 
                                className="!bg-rose-600 text-white hover:!bg-rose-700"
                                disabled={!!isActioning || !cancelRemark}
                                onClick={handleCancelIrn}
                                leftIcon={isActioning ? <Loader2 size={13} className="animate-spin" /> : undefined}
                            >
                                {isActioning ? 'Cancelling...' : 'Confirm Cancellation'}
                            </Button>
                        </div>
                    </div>
                )}
            </PortalModal>

            {printInvoice && (
                <div id="einvoicing-dashboard-print" className="hidden print:block text-black bg-white">
                    <OriginalInvoiceDocument invoice={printInvoice} copyLabel="ORIGINAL FOR RECIPIENT" />
                </div>
            )}
        </div>
    );
}
