"use client";

import React, { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { 
  ArrowLeft, 
  Save, 
  Eye, 
  Zap, 
  X, 
  MoreVertical,
  Info,
  ShieldCheck,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { useShop } from '@/context/ShopContext';
import { appNotify } from "@/lib/appDialog";
import EInvoiceForm from '@/components/gst/EInvoiceForm';
import { EInvoiceFormState } from '@/components/gst/types';
import { isInterStateTransaction } from '@/utils/gstState';

export default function CreateEInvoicePage() {
  const router = useRouter();
  const { shopDetails } = useShop();
  
  const [formState, setFormState] = useState<EInvoiceFormState>({
    basic: {
      docType: 'INV',
      docNumber: '',
      docDate: new Date().toISOString().split('T')[0],
      supplyType: 'B2B',
      reverseCharge: false,
      igstOnIntra: false
    },
    buyer: {
      gstin: '',
      name: '',
      address: '',
      loc: '',
      pincode: '',
      stateCode: '',
      pos: ''
    },
    items: [
      { id: '1', name: '', hsn: '', qty: 1, unit: 'PCS', price: 0, taxRate: 18 }
    ],
    dispatch: { enabled: false, name: '', address: '', loc: '', pincode: '', stateCode: '' },
    shipping: { enabled: false, gstin: '', name: '', address: '', loc: '', pincode: '', stateCode: '' },
    transport: {
      isEWayBillEnabled: false,
      transporterId: '',
      transporterName: '',
      transporterMode: '1',
      distance: 0,
      vehicleNo: '',
      vehicleType: 'R'
    },
    export: {
      lutAvailable: false,
      portCode: '',
      shippingBillNo: '',
      shippingBillDate: '',
      countryCode: ''
    }
  });

  // --- Live Totals ---
  const totals = useMemo(() => {
    let taxable = 0;
    let totalTax = 0;
    const isInterState = isInterStateTransaction(formState.buyer.gstin, formState.buyer.pos, shopDetails);

    formState.items.forEach(item => {
      const lineTaxable = item.qty * item.price;
      const lineTax = (lineTaxable * item.taxRate) / 100;
      taxable += lineTaxable;
      totalTax += lineTax;
    });

    return {
      taxable,
      totalTax,
      grandTotal: taxable + totalTax,
      isInterState
    };
  }, [formState, shopDetails]);

  // --- Validation Logic ---
  const validations = useMemo(() => {
     return {
       buyer: formState.buyer.gstin.length === 15,
       hsn: formState.items.every(i => i.hsn.length >= 4),
       items: formState.items.length > 0 && formState.items[0].name.length > 0,
       transport: formState.transport.isEWayBillEnabled ? (!!formState.transport.transporterId || !!formState.transport.vehicleNo) : true
     };
  }, [formState]);
  const [status, setStatus] = useState<'idle' | 'busy' | 'success' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    try {
      setStatus('busy');
      setError(null);
      
      const token = localStorage.getItem("token");
      if (!token) throw new Error("Authentication required");

      const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
      
      // 1. Map Form State to Invoice Save Model
      const isInterState = isInterStateTransaction(formState.buyer.gstin, formState.buyer.pos, shopDetails);
      
      const saveBody = {
          date: formState.basic.docDate,
          documentType: formState.basic.docType,
          status: 'PAID', // Compliance invoices are usually saved as finalized
          customer: {
              gstin: formState.buyer.gstin,
              name: formState.buyer.name,
              billingAddress: formState.buyer.address,
              city: formState.buyer.loc,
              pincode: formState.buyer.pincode,
              placeOfSupply: formState.buyer.pos,
              stateCode: formState.buyer.stateCode
          },
          items: formState.items.map(item => ({
              name: item.name,
              description: item.name,
              hsnCode: item.hsn,
              quantity: item.qty,
              unitPrice: item.price,
              taxRate: item.taxRate,
              total: item.qty * item.price,
              cgst: !isInterState ? (item.qty * item.price * item.taxRate / 200) : 0,
              sgst: !isInterState ? (item.qty * item.price * item.taxRate / 200) : 0,
              igst: isInterState ? (item.qty * item.price * item.taxRate / 100) : 0,
          })),
          einvoiceMeta: {
              supplyType: formState.basic.supplyType,
              reverseCharge: formState.basic.reverseCharge,
              igstOnIntra: formState.basic.igstOnIntra,
              dispatchName: formState.dispatch.enabled ? formState.dispatch.name : undefined,
              dispatchAddress: formState.dispatch.enabled ? formState.dispatch.address : undefined,
              dispatchLoc: formState.dispatch.enabled ? formState.dispatch.loc : undefined,
              dispatchPincode: formState.dispatch.enabled ? formState.dispatch.pincode : undefined,
              dispatchStcd: formState.dispatch.enabled ? formState.dispatch.stateCode : undefined,
              shipToLglNm: formState.shipping.enabled ? formState.shipping.name : undefined,
              shipToGstin: formState.shipping.enabled ? formState.shipping.gstin : undefined,
              shipToAddr: formState.shipping.enabled ? formState.shipping.address : undefined,
              shipToLoc: formState.shipping.enabled ? formState.shipping.loc : undefined,
              shipToPin: formState.shipping.enabled ? parseInt(formState.shipping.pincode || "0", 10) : undefined,
              shipToStcd: formState.shipping.enabled ? formState.shipping.stateCode : undefined,
              isEWayBillEnabled: formState.transport.isEWayBillEnabled,
              transporterId: formState.transport.transporterId,
              transporterName: formState.transport.transporterName,
              transporterMode: formState.transport.transporterMode,
              distance: formState.transport.distance,
              vehicleNo: formState.transport.vehicleNo,
              vehicleType: formState.transport.vehicleType
          }
      };

      // 2. Save Invoice
      const saveRes = await fetch(`${API_URL}/invoices`, {
          method: 'POST',
          headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(saveBody)
      });

      if (!saveRes.ok) {
          const errData = await saveRes.json().catch(() => ({}));
          throw new Error(errData.message || "Failed to save invoice record");
      }

      const { id } = await saveRes.json();

      // 3. Trigger IRN Generation
      appNotify("Invoice Saved. Pushing to NIC...", "info");
      
      const complianceRes = await fetch(`${API_URL}/gst/invoices/${id}/generate-irn`, {
          method: 'POST',
          headers: { 
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
          },
          body: JSON.stringify(formState)
      });

      if (!complianceRes.ok) {
          const errData = await complianceRes.json().catch(() => ({}));
          throw new Error(errData.message || "Government Authentication Failed");
      }

      appNotify("IRN Generated & Synced Successfully!", "success");
      setStatus('success');
      router.push(`/portal/gst/e-invoicing/success/${id}`);
      
    } catch (err: any) {
      setError(err.message || "Failed to generate eInvoice");
      appNotify(err.message || "Compliance Push Failed", "error");
      setStatus('error');
    }
  };

  const togglePreview = () => {
    const payload = require('@/utils/einvoiceUtils').mapStateToIrpPayload(formState, shopDetails);
    console.log("IRP Payload Preview:", payload);
    alert("Check console for JSON Payload Preview");
  };

  return (
    <div className="flex flex-col h-full bg-surface">
      {/* Premium Header */}
      <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-md border-b border-border px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => router.back()}
            className="p-2 hover:bg-surface rounded-xl transition-colors text-[var(--text-muted)]"
          >
            <ArrowLeft size={20} />
          </button>
          <div>
            <h1 className="text-lg font-bold text-[var(--text-primary)] tracking-tight">Create eInvoice</h1>
            <p className="text-caption uppercase font-bold tracking-widest text-primary opacity-70">GST Compliance Portal</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button className="h-[42px] px-4 text-sm font-bold text-[var(--text-muted)] hover:bg-surface rounded-xl transition-all flex items-center gap-2">
            <Save size={16} />
            <span>Save Draft</span>
          </button>
          
          <button 
            onClick={togglePreview}
            className="h-[42px] px-4 text-sm font-bold text-[var(--text-muted)] hover:bg-surface rounded-xl transition-all flex items-center gap-2"
          >
            <Eye size={16} />
            <span>Preview JSON</span>
          </button>

          <div className="h-6 w-px bg-[var(--card-border)] mx-1" />

          <button 
            disabled={!validations.buyer || !validations.items || status === 'busy'}
            onClick={handleGenerate}
            className="px-6 py-2 bg-primary disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-black rounded-xl shadow-lg shadow-[var(--primary)]/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-2"
          >
            <Zap size={16} className={status === 'busy' ? 'animate-pulse' : ''} />
            <span>{status === 'busy' ? 'Processing...' : 'Generate IRN'}</span>
          </button>

          <button className="p-2 hover:bg-surface rounded-xl transition-colors">
            <MoreVertical size={20} />
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto w-full max-w-[1400px] mx-auto p-5 flex gap-5">
        {/* Form Area */}
        <div className="flex-1 min-w-0 max-w-[900px]">
          <EInvoiceForm 
            shopDetails={shopDetails} 
            state={formState}
            onChange={setFormState}
          />
        </div>

        {/* Live Summary Sidebar */}
        <aside className="w-[380px] hidden xl:block sticky top-5 self-start">
           <div className="bg-background border border-border rounded-3xl shadow-xl overflow-hidden sticky top-5">
              <div className="bg-primary p-5 text-white transition-all duration-500">
                <div className="flex justify-between items-start mb-4">
                  <p className="text-xs font-bold uppercase tracking-widest opacity-80">Invoice Summary</p>
                  <ShieldCheck size={20} className="opacity-80" />
                </div>
                <h2 className="text-3xl font-black">₹{totals.grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</h2>
                <div className="mt-2 flex gap-4">
                  <div>
                    <p className="text-caption uppercase font-bold opacity-70">Taxable</p>
                    <p className="font-bold">₹{totals.taxable.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                  </div>
                  <div className="w-px h-8 bg-background/20" />
                  <div>
                    <p className="text-caption uppercase font-bold opacity-70">Total Tax ({totals.isInterState ? 'IGST' : 'CGST+SGST'})</p>
                    <p className="font-bold">₹{totals.totalTax.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                  </div>
                </div>
              </div>

              <div className="p-5 space-y-6">
                {/* Validation Checklist */}
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-[var(--text-muted)] mb-4">Validation Signals</h3>
                  <div className="space-y-3">
                    <ValidationItem label="Buyer Identity" status={validations.buyer ? 'success' : 'error'} reason={!validations.buyer ? "GSTIN invalid or missing" : undefined} />
                    <ValidationItem label="Item Details" status={validations.items ? 'success' : 'error'} reason={!validations.items ? "At least one item required" : undefined} />
                    <ValidationItem label="HSN Compliance" status={validations.hsn ? 'success' : 'pending'} reason={!validations.hsn ? "Min 4 digits for B2B" : undefined} />
                    <ValidationItem label="E-Way Bill Ready" status={validations.transport ? 'success' : (formState.transport.isEWayBillEnabled ? 'error' : 'pending')} reason={formState.transport.isEWayBillEnabled && !validations.transport ? "Transporter/Vehicle req." : undefined} />
                  </div>
                </div>

                <div className="h-px bg-dashed-border opacity-30" />

                {/* Helpful Tips */}
                <div className="bg-sky-50 rounded-xl p-4 flex gap-3">
                  <Info size={18} className="text-sky-600 shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-sky-900">Pro-Tip</p>
                    <p className="text-caption text-sky-800 leading-relaxed mt-1">
                      Entering a valid GSTIN will automatically set the correct Tax Type (CGST/SGST or IGST) based on state codes.
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-surface/50 border-t border-border">
                 <p className="text-caption text-center font-bold text-[var(--text-muted)] uppercase tracking-tight">
                    Secure Legal push to NIC IRP Portal
                 </p>
              </div>
           </div>
        </aside>
      </main>

      <style jsx>{`
        .bg-dashed-border {
          background-image: linear-gradient(to right, var(--card-border) 33%, rgba(255,255,255,0) 0%);
          background-position: bottom;
          background-size: 8px 1px;
          background-repeat: repeat-x;
        }
      `}</style>
    </div>
  );
}

function ValidationItem({ label, status, reason }: { label: string, status: 'success' | 'error' | 'pending', reason?: string }) {
  return (
    <div className="flex items-start gap-3">
      {status === 'success' && <CheckCircle2 size={16} className="text-emerald-500 mt-0.5" />}
      {status === 'error' && <AlertCircle size={16} className="text-rose-500 mt-0.5" />}
      {status === 'pending' && <div className="w-4 h-4 rounded-xl border-2 border-amber-400 mt-0.5" />}
      
      <div className="flex-1">
        <p className={`text-xs font-bold ${status === 'error' ? 'text-rose-700' : status === 'success' ? 'text-emerald-700' : 'text-[var(--text-muted)]'}`}>
          {label}
        </p>
        {reason && <p className="text-caption text-[var(--text-muted)] mt-0.5">{reason}</p>}
      </div>
    </div>
  );
}
