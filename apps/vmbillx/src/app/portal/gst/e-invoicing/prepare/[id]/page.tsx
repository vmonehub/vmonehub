'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { 
  ArrowLeft, 
  Zap, 
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FileSearch,
  Package,
  Truck
} from 'lucide-react';
import { useShop } from '@/context/ShopContext';
import EInvoiceForm from '@/components/gst/EInvoiceForm';
import { EInvoiceFormState } from '@/components/gst/types';
import { isInterStateTransaction } from '@/utils/gstState';
import { appNotify } from "@/lib/appDialog";

export default function PrepareCompliancePage() {
  const router = useRouter();
  const params = useParams();
  const id = params?.id;
  const { shopDetails } = useShop();
  
  const [invoice, setInvoice] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [status, setStatus] = useState<'idle' | 'busy' | 'success' | 'error'>('idle');
  
  const [formState, setFormState] = useState<EInvoiceFormState>({
    basic: { docType: 'INV', docNumber: '', docDate: '', supplyType: 'B2B', reverseCharge: false, igstOnIntra: false },
    buyer: { gstin: '', name: '', address: '', loc: '', pincode: '', stateCode: '', pos: '' },
    items: [],
    dispatch: { enabled: false, name: '', address: '', loc: '', pincode: '', stateCode: '' },
    shipping: { enabled: false, gstin: '', name: '', address: '', loc: '', pincode: '', stateCode: '' },
    transport: { isEWayBillEnabled: false, transporterId: '', transporterName: '', transporterMode: '1', distance: 0, vehicleNo: '', vehicleType: 'R' },
    export: { lutAvailable: false, portCode: '', shippingBillNo: '', shippingBillDate: '', countryCode: '' }
  });

  useEffect(() => {
    if (!id) return;
    const fetchInvoice = async () => {
      try {
        const token = localStorage.getItem("token");
        const res = await fetch(`/api/invoices/${id}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setInvoice(data);
          
          // Map existing invoice to compliance form state
          let extractedPin = '';
          if (data.customer?.billing) {
            const pinMatch = data.customer.billing.match(/\b\d{6}\b/);
            if (pinMatch) extractedPin = pinMatch[0];
          }

          setFormState(prev => ({
            ...prev,
            basic: {
              ...prev.basic,
              docNumber: data.number,
              docDate: data.date ? new Date(data.date).toISOString().split('T')[0] : '',
              docType: data.documentType || 'INV',
              supplyType: data.einvoiceMeta?.supplyType || 'B2B',
              reverseCharge: !!data.einvoiceMeta?.reverseCharge,
              igstOnIntra: !!data.einvoiceMeta?.igstOnIntra
            },
            buyer: {
              gstin: data.customer?.gstin || '',
              name: data.customer?.name || '',
              address: data.customer?.billing || '',
              loc: data.customer?.stateName || '',
              pincode: extractedPin,
              stateCode: data.customer?.stateCode || '',
              pos: data.customer?.placeOfSupply || data.customer?.stateCode || ''
            },
            items: (data.items || []).map((item: any) => ({
              id: item.id,
              name: item.description || item.name || '',
              hsn: item.hsnCode || '',
              qty: Number(item.quantity),
              unit: item.unit || 'PCS',
              price: Number(item.unitPrice),
              taxRate: Number(item.taxRate)
            })),
            dispatch: data.einvoiceMeta?.dispatchName ? {
                enabled: true,
                name: data.einvoiceMeta.dispatchName,
                address: data.einvoiceMeta.dispatchAddress || '',
                loc: data.einvoiceMeta.dispatchLoc || '',
                pincode: String(data.einvoiceMeta.dispatchPincode || ''),
                stateCode: data.einvoiceMeta.dispatchStcd || ''
            } : prev.dispatch,
            shipping: data.einvoiceMeta?.shipToLglNm ? {
                enabled: true,
                gstin: data.einvoiceMeta.shipToGstin || '',
                name: data.einvoiceMeta.shipToLglNm,
                address: data.einvoiceMeta.shipToAddr || '',
                loc: data.einvoiceMeta.shipToLoc || '',
                pincode: String(data.einvoiceMeta.shipToPin || ''),
                stateCode: data.einvoiceMeta.shipToStcd || ''
            } : prev.shipping,
            transport: data.einvoiceMeta ? {
                isEWayBillEnabled: data.einvoiceMeta.isEWayBillEnabled,
                transporterId: data.einvoiceMeta.transporterId || '',
                transporterName: data.einvoiceMeta.transporterName || '',
                transporterMode: data.einvoiceMeta.transporterMode || '1',
                distance: data.einvoiceMeta.distance || 0,
                vehicleNo: data.einvoiceMeta.vehicleNo || '',
                vehicleType: data.einvoiceMeta.vehicleType || 'R'
            } : prev.transport
          }));
        }
      } catch (e) {
        console.error("Failed to fetch invoice", e);
      } finally {
        setIsLoading(false);
      }
    };
    fetchInvoice();
  }, [id]);

  const validations = useMemo(() => {
    return {
      buyer: formState.buyer.gstin.length === 15,
      hsn: formState.items.every(i => i.hsn && i.hsn.length >= 4),
      items: formState.items.length > 0,
      transport: formState.transport.isEWayBillEnabled ? (!!formState.transport.transporterId || !!formState.transport.vehicleNo) : true
    };
  }, [formState]);

  const handleGenerate = async () => {
    try {
      setStatus('busy');
      const token = localStorage.getItem("token");
      
      // 1. Update invoice with compliance metadata first
      const updateRes = await fetch(`/api/invoices/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify({
              einvoiceMeta: {
                  supplyType: formState.basic.supplyType,
                  reverseCharge: formState.basic.reverseCharge,
                  igstOnIntra: formState.basic.igstOnIntra,
                  isEWayBillEnabled: formState.transport.isEWayBillEnabled,
                  transporterId: formState.transport.transporterId,
                  transporterName: formState.transport.transporterName,
                  transporterMode: formState.transport.transporterMode,
                  distance: formState.transport.distance,
                  vehicleNo: formState.transport.vehicleNo,
                  vehicleType: formState.transport.vehicleType,
                  dispatchName: formState.dispatch.enabled ? formState.dispatch.name : undefined,
                  dispatchAddress: formState.dispatch.enabled ? formState.dispatch.address : undefined,
                  dispatchLoc: formState.dispatch.enabled ? formState.dispatch.loc : undefined,
                  dispatchPincode: formState.dispatch.enabled ? formState.dispatch.pincode : undefined,
                  dispatchStcd: formState.dispatch.enabled ? formState.dispatch.stateCode : undefined,
                  shipToGstin: formState.shipping.enabled ? formState.shipping.gstin : undefined,
                  shipToLglNm: formState.shipping.enabled ? formState.shipping.name : undefined,
                  shipToAddr: formState.shipping.enabled ? formState.shipping.address : undefined,
                  shipToLoc: formState.shipping.enabled ? formState.shipping.loc : undefined,
                  shipToPin: formState.shipping.enabled ? formState.shipping.pincode : undefined,
                  shipToStcd: formState.shipping.enabled ? formState.shipping.stateCode : undefined,
              }
          })
      });

      if (!updateRes.ok) throw new Error("Failed to save transport details");

      // 2. Trigger IRN Generation
      appNotify("Compliance metadata saved. Authenticating with NIC...", "info");
      
      const complianceRes = await fetch(`/api/gst/invoices/${id}/generate-irn`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(formState)
      });

      if (!complianceRes.ok) {
          const errData = await complianceRes.json().catch(() => ({}));
          throw new Error(errData.message || "Government Authentication Failed");
      }

      appNotify("E-Invoice & E-Way Bill Generated!", "success");
      setStatus('success');
      router.push(`/portal/gst/e-invoicing/success/${id}`);
      
    } catch (err: any) {
      appNotify(err.message || "Generation Failed", "error");
      setStatus('error');
    }
  };

  if (isLoading) return (
    <div className="h-screen flex flex-col items-center justify-center bg-surface gap-4">
        <Loader2 className="animate-spin text-primary" size={40} />
        <p className="text-sm font-black text-[var(--text-muted)] uppercase tracking-widest">Loading Document Data...</p>
    </div>
  );

  return (
    <div className="flex flex-col h-full bg-surface">
      <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-md border-b border-border px-8 py-5 flex items-center justify-between">
        <div className="flex items-center gap-5">
          <button onClick={() => router.back()} className="p-2 hover:bg-surface rounded-xl transition-colors">
            <ArrowLeft size={20} />
          </button>
          <div className="h-10 w-px bg-[var(--card-border)]" />
          <div>
            <h1 className="text-lg font-bold text-[var(--text-primary)] tracking-tight">Finalize Compliance</h1>
            <div className="flex items-center gap-2 mt-0.5">
                <span className="text-caption font-bold text-primary uppercase tracking-wider bg-primary/10 px-2 py-0.5 rounded-xl">Inv #{invoice?.number}</span>
                <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-[var(--text-muted)])]">{invoice?.date ? new Date(invoice.date).toLocaleDateString() : ''}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button 
            disabled={status === 'busy'}
            onClick={handleGenerate}
            className="px-8 py-3 bg-primary disabled:opacity-50 text-white text-sm font-black rounded-xl shadow-xl shadow-[var(--primary)]/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-3"
          >
            {status === 'busy' ? <Loader2 size={18} className="animate-spin" /> : <Zap size={18} />}
            <span>{status === 'busy' ? 'Pushing to NIC...' : 'Generate E-Invoice & EWB'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-hidden flex gap-5 p-5 max-w-[1600px] mx-auto w-full">
        {/* Left Panel */}
        <div className="flex-1 overflow-y-auto pr-4 scrollbar-hide">
            <div className="space-y-6">
                <div className="bg-sky-50 border border-sky-200 rounded-3xl p-5 flex items-start gap-4">
                    <FileSearch className="text-sky-600 mt-1" size={24} />
                    <div>
                        <h3 className="text-sm font-black text-sky-900">Review Compliance Data</h3>
                        <p className="text-xs text-sky-800 leading-relaxed mt-1">
                            We've pre-filled the data from your invoice. Please validate the Buyer GSTIN and add Transport details if you need an E-Way Bill.
                        </p>
                    </div>
                </div>

                <EInvoiceForm 
                    shopDetails={shopDetails} 
                    state={formState}
                    onChange={setFormState}
                />
            </div>
        </div>

        {/* Right Panel */}
        <aside className="w-[400px] flex flex-col gap-5">
            <div className="bg-background border border-border rounded-xl shadow-2xl overflow-hidden flex flex-col">
                <div className="bg-primary p-5 text-white">
                    <div className="flex justify-between items-center mb-6">
                        <Package size={24} className="opacity-80" />
                        <span className="text-caption font-black uppercase tracking-[0.2em] opacity-80">Document Summary</span>
                    </div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] opacity-70 mb-1">Payable Amount</p>
                    <h2 className="text-4xl font-black">₹{Number(invoice?.grandTotal || 0).toLocaleString('en-IN')}</h2>
                </div>

                <div className="p-5 space-y-8 flex-1">
                    <div>
                        <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-[var(--text-muted)])] mb-6">NIC Validation Signals</h3>
                        <div className="space-y-5">
                            <SignalItem label="Buyer GSTIN Registered" status={validations.buyer ? 'success' : 'error'} message={validations.buyer ? "Valid 15-char format" : "Invalid GSTIN format"} />
                            <SignalItem label="HSN/SAC Codes" status={validations.hsn ? 'success' : 'error'} message={validations.hsn ? "All items compliant" : "Missing/Short HSN codes"} />
                            <SignalItem label="E-Way Bill Ready" status={formState.transport.isEWayBillEnabled ? (validations.transport ? 'success' : 'error') : 'pending'} message={formState.transport.isEWayBillEnabled ? (validations.transport ? "Transport data complete" : "Distance/Vehicle required") : "EWB is optional"} />
                        </div>
                    </div>

                    <div className="h-px bg-slate-100" />

                    <div className="p-5 bg-surface rounded-3xl space-y-4">
                        <h4 className="text-xs font-black text-[var(--text-primary)] uppercase tracking-widest flex items-center gap-2">
                            <Truck size={14} className="text-[var(--text-muted)]" /> E-Way Bill Setup
                        </h4>
                        <p className="text-caption text-slate-600 leading-relaxed font-medium">
                            Combined Generation is active. If you provide transport details, the E-Way Bill will be generated alongside the IRN.
                        </p>
                    </div>
                </div>

                <div className="p-5 border-t border-slate-100 bg-surface/50">
                    <div className="flex items-center gap-2 justify-center text-caption font-black text-success uppercase tracking-widest">
                        <ShieldCheck size={14} /> Ready for Government Push
                    </div>
                </div>
            </div>
        </aside>
      </main>

      <style jsx global>{`
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </div>
  );
}

function SignalItem({ label, status, message }: { label: string, status: 'success' | 'error' | 'pending', message: string }) {
  return (
    <div className="flex items-start gap-4">
        <div className={`mt-1 h-5 w-5 rounded-xl flex items-center justify-center shrink-0 ${
            status === 'success' ? 'bg-emerald-100 text-success' : 
            status === 'error' ? 'bg-rose-100 text-rose-600' : 'bg-amber-100 text-amber-600'
        }`}>
            {status === 'success' && <CheckCircle2 size={12} />}
            {status === 'error' && <AlertCircle size={12} />}
            {status === 'pending' && <div className="h-1.5 w-1.5 rounded-xl bg-amber-500" />}
        </div>
        <div>
            <p className={`text-xs font-black ${status === 'error' ? 'text-rose-900' : 'text-[var(--text-primary)]'}`}>{label}</p>
            <p className="text-caption font-bold text-[var(--text-muted)] uppercase tracking-tighter mt-0.5">{message}</p>
        </div>
    </div>
  );
}
