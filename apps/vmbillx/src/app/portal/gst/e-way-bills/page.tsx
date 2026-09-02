'use client';
import React, { useState, useEffect } from 'react';
import { Truck, MapPin, Search, ChevronRight, CheckCircle2, Download, AlertTriangle, PlayCircle, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { getTokenFromStorage } from '@/lib/auth/token';
import { EmptyState } from '@/components/system-states/EmptyState';

export default function EWayBillsPage() {
    const [selectedInvoice, setSelectedInvoice] = useState<any>(null);
    const [summary, setSummary] = useState({ pending: 0, active: 0 });
    const [pendingInvoices, setPendingInvoices] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isActioning, setIsActioning] = useState(false);
    const [transporterGstin, setTransporterGstin] = useState('');
    const [transporterName, setTransporterName] = useState('');
    const [distance, setDistance] = useState('');
    const [vehicleNo, setVehicleNo] = useState('');

    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

    const fetchSummary = async () => {
        try {
            const token = getTokenFromStorage();
            if (!token) return;
            const res = await fetch(`${API_URL}/gst/summary`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                if (data?.eWayBill) {
                    setSummary(data.eWayBill);
                }
            }
        } catch (error) {
            console.error('Error fetching EWB summary:', error);
        }
    };

    const fetchPending = async () => {
        setIsLoading(true);
        try {
            const token = getTokenFromStorage();
            if (!token) {
                setIsLoading(false);
                return;
            }
            const res = await fetch(`${API_URL}/gst/invoices?type=E_WAY_BILL&status=pending`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setPendingInvoices(Array.isArray(data) ? data : []);
            } else {
                setPendingInvoices([]);
            }
        } catch (error) {
            console.error('Error fetching pending EWBs:', error);
            setPendingInvoices([]);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchSummary();
        fetchPending();
    }, []);

    const handleGenerateEwb = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedInvoice) return;
        
        setIsActioning(true);
        try {
            const token = getTokenFromStorage();
            const res = await fetch(`${API_URL}/gst/invoices/${selectedInvoice.id}/generate-ewaybill`, {
                method: 'POST',
                headers: { 
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    transporterGstin,
                    transporterName,
                    distance: Number(distance) || 50,
                    vehicleNo
                })
            });
            if (res.ok) {
                setSelectedInvoice(null);
                setTransporterGstin('');
                setTransporterName('');
                setDistance('');
                setVehicleNo('');
                fetchSummary();
                fetchPending();
                alert('E-Way Bill generated and synced successfully.');
            } else {
                const err = await res.json().catch(() => ({}));
                alert(err.message || 'Failed to generate E-Way bill');
            }
        } catch (error: any) {
            console.error('Error generating EWB:', error);
            alert(`Compliance Error: ${error.message || 'Failed'}`);
        } finally {
            setIsActioning(false);
        }
    };

    return (
        <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6 py-6 pb-12">
            {/* 1. Header */}
            <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                    <div className="flex items-center gap-2">
                        <h1 className="text-[20px] font-semibold leading-6 text-gray-900">E-Way Bills Management</h1>
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Transit Monitor
                        </span>
                    </div>
                    <p className="mt-1 text-[13px] text-gray-500">
                        Generate and manage statutory electronic transit documents for consignments exceeding ₹50,000.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        className="h-9 rounded-md px-3 text-[12px] border-gray-200 bg-white text-gray-700 hover:bg-gray-50 shadow-sm"
                        leftIcon={<RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />}
                        onClick={() => { fetchSummary(); fetchPending(); }}
                    >
                        Refresh Transit
                    </Button>
                </div>
            </header>

            {/* 2. KPI Cards */}
            <div className="mb-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Action Required</span>
                    <span className="text-[20px] font-semibold text-blue-700 font-sans tabular-nums">
                        {summary.pending}
                    </span>
                    <span className="text-[11px] text-gray-400">High-value consignments awaiting Part-B vehicle details</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Active Transit Bills</span>
                    <span className="text-[20px] font-semibold text-emerald-600 font-sans tabular-nums">
                        {summary.active}
                    </span>
                    <span className="text-[11px] text-gray-400">Valid electronic transit bills in circulation</span>
                </div>
            </div>

            {/* 3. Operational Two-Column Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left Column: Pending Invoices */}
                <div className="lg:col-span-5 space-y-3">
                    <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                        <div className="px-4 py-3 border-b border-gray-200 bg-gray-50/50 flex justify-between items-center">
                            <div>
                                <h3 className="font-semibold text-[13px] text-gray-900">Pending Consignments</h3>
                                <p className="text-[11px] text-gray-500">Select an invoice to attach vehicle & transporter details.</p>
                            </div>
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
                                {pendingInvoices.length} pending
                            </span>
                        </div>

                        <div className="divide-y divide-gray-100 max-h-[500px] overflow-y-auto">
                            {isLoading ? (
                                <div className="p-12 text-center text-[12px] text-gray-400">
                                    <Loader2 size={24} className="animate-spin text-blue-600 mx-auto mb-2" />
                                    Loading consignments...
                                </div>
                            ) : pendingInvoices.length === 0 ? (
                                <div className="p-8 text-center text-gray-400 text-[12px]">
                                    No pending consignments requiring an E-Way bill.
                                </div>
                            ) : (
                                pendingInvoices.map(inv => {
                                    const isSelected = selectedInvoice?.id === inv.id;
                                    return (
                                        <div
                                            key={inv.id}
                                            onClick={() => setSelectedInvoice(inv)}
                                            className={`p-3.5 cursor-pointer transition-colors hover:bg-gray-50/80 ${
                                                isSelected ? 'bg-blue-50/60 border-l-4 border-l-blue-600' : ''
                                            }`}
                                        >
                                            <div className="flex justify-between items-start">
                                                <div>
                                                    <h4 className="font-medium text-[13px] text-gray-900">{inv.customer?.name || 'Customer'}</h4>
                                                    <span className="font-mono text-[11px] text-gray-500">{inv.number}</span>
                                                </div>
                                                <span className="font-semibold text-[13px] text-emerald-600 tabular-nums">
                                                    ₹{Number(inv.grandTotal || 0).toLocaleString('en-IN')}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-1.5 mt-2 text-[11px] text-gray-500">
                                                <MapPin size={12} className="text-gray-400 shrink-0" />
                                                <span className="truncate">{inv.placeOfDelivery || inv.customer?.state || 'Local State'} • PIN: {inv.customer?.pincode || 'N/A'}</span>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </div>

                {/* Right Column: Part-B Form */}
                <div className="lg:col-span-7">
                    {selectedInvoice ? (
                        <div className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm space-y-5 text-[12px]">
                            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                                <div>
                                    <h3 className="text-[14px] font-semibold text-gray-900">Attach Part-B Logistics Details</h3>
                                    <p className="text-[11px] text-gray-500">Invoice: <span className="font-mono font-medium text-gray-800">{selectedInvoice.number}</span> • ₹{Number(selectedInvoice.grandTotal || 0).toLocaleString('en-IN')}</p>
                                </div>
                                <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                                    <Truck size={20} />
                                </div>
                            </div>

                            <form className="space-y-4" onSubmit={handleGenerateEwb}>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div className="sm:col-span-2">
                                        <label className="block text-[11px] font-medium text-gray-500 mb-1">Transporter GSTIN ID</label>
                                        <input
                                            type="text"
                                            value={transporterGstin}
                                            onChange={(e) => setTransporterGstin(e.target.value.toUpperCase())}
                                            className="w-full px-3 h-8 text-[12px] font-mono border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                            placeholder="15-digit GSTIN (e.g. 29ABCDE1234F1Z5)"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-medium text-gray-500 mb-1">Transporter Name</label>
                                        <input
                                            type="text"
                                            value={transporterName}
                                            onChange={(e) => setTransporterName(e.target.value)}
                                            className="w-full px-3 h-8 text-[12px] border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                            placeholder="e.g. VRL Logistics"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-medium text-gray-500 mb-1">Transit Distance (Kms)</label>
                                        <input
                                            type="number"
                                            value={distance}
                                            onChange={(e) => setDistance(e.target.value)}
                                            className="w-full px-3 h-8 text-[12px] border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                            placeholder="e.g. 120"
                                        />
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className="block text-[11px] font-medium text-gray-500 mb-1">Vehicle Registration Number *</label>
                                        <input
                                            type="text"
                                            required
                                            value={vehicleNo}
                                            onChange={(e) => setVehicleNo(e.target.value.toUpperCase())}
                                            className="w-full px-3 h-8 text-[12px] font-mono border border-gray-200 rounded-md bg-white text-gray-900 outline-none focus:border-blue-500"
                                            placeholder="e.g. TN 01 AB 1234 / MH 12 CD 5678"
                                        />
                                    </div>
                                </div>

                                <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="h-8 text-[12px]"
                                        onClick={() => setSelectedInvoice(null)}
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        type="submit"
                                        variant="fresh"
                                        size="sm"
                                        disabled={isActioning}
                                        className="h-8 !bg-blue-600 text-white hover:!bg-blue-700 text-[12px]"
                                        leftIcon={isActioning ? <Loader2 size={13} className="animate-spin" /> : <PlayCircle size={13} />}
                                    >
                                        {isActioning ? 'Generating...' : 'Generate E-Way Bill'}
                                    </Button>
                                </div>
                            </form>
                        </div>
                    ) : (
                        <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50/50 p-12 text-center space-y-2">
                            <Truck size={32} className="text-gray-300 mx-auto" />
                            <h4 className="font-semibold text-gray-800 text-[13px]">No Consignment Selected</h4>
                            <p className="text-[11px] text-gray-400 max-w-xs mx-auto">
                                Click on any pending consignment from the left list to attach Part-B transporter and vehicle details.
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
