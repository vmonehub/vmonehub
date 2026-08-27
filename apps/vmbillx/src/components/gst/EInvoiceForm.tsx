import React, { useMemo } from 'react';
import { 
  Plus, 
  Trash2, 
  ChevronDown, 
  ChevronUp, 
  Globe, 
  Truck, 
  MapPin, 
  Building2,
  Package,
  Layers,
  ArrowRightLeft
} from 'lucide-react';
import { extractStateCodeFromGstin, getStateLabelFromCode } from '@/utils/gstState';
import { EInvoiceFormState } from './types';

import BuyerGstinLookup from './BuyerGstinLookup';

interface EInvoiceFormProps {
  shopDetails: any;
  state: EInvoiceFormState;
  onChange: (newState: EInvoiceFormState) => void;
}

export default function EInvoiceForm({ shopDetails, state, onChange }: EInvoiceFormProps) {
  const { basic, buyer, items, dispatch, shipping, transport, export: exp } = state;

  const [isTransportOpen, setIsTransportOpen] = React.useState(state.transport.isEWayBillEnabled);
  const [isExportOpen, setIsExportOpen] = React.useState(state.export.lutAvailable || !!state.export.portCode);

  const updateBasic = (updates: any) => onChange({ ...state, basic: { ...basic, ...updates } });
  const updateBuyer = (updates: any) => onChange({ ...state, buyer: { ...buyer, ...updates } });
  const updateDispatch = (updates: any) => onChange({ ...state, dispatch: { ...dispatch, ...updates } });
  const updateShipping = (updates: any) => onChange({ ...state, shipping: { ...shipping, ...updates } });
  const updateTransport = (updates: any) => onChange({ ...state, transport: { ...transport, ...updates } });
  const updateExport = (updates: any) => onChange({ ...state, export: { ...exp, ...updates } });

  const addItem = () => {
    const newItem = { id: Math.random().toString(36).slice(2, 9), name: '', hsn: '', qty: 1, unit: 'PCS', price: 0, taxRate: 18 };
    onChange({ ...state, items: [...items, newItem] });
  };

  const removeItem = (id: string) => {
    if (items.length > 1) {
      onChange({ ...state, items: items.filter(item => item.id !== id) });
    }
  };

  const updateItem = (id: string, updates: any) => {
    onChange({
      ...state,
      items: items.map(item => item.id === id ? { ...item, ...updates } : item)
    });
  };

  // --- Render Helpers ---
  const SectionHeader = ({ icon: Icon, title, toggle, isOpen }: any) => (
    <button 
      onClick={() => toggle(!isOpen)}
      className={`w-full flex items-center justify-between p-5 bg-background border rounded-[24px] transition-all duration-300 group ${isOpen ? 'border-primary shadow-lg shadow-[var(--primary)]/5' : 'border-border hover:border-[var(--text-muted)]/30'}`}
    >
      <div className="flex items-center gap-4">
        <div className={`p-3 rounded-2xl transition-all duration-300 ${isOpen ? 'bg-primary text-white scale-110 shadow-lg shadow-[var(--primary)]/20' : 'bg-surface text-muted group-hover:bg-primary/10 group-hover:text-primary'}`}>
          <Icon size={20} />
        </div>
        <div className="text-left">
            <span className="block text-xs font-black text-muted uppercase tracking-widest mb-0.5">Advanced Module</span>
            <span className="text-base font-black text-foreground">{title}</span>
        </div>
      </div>
      <div className={`p-2 rounded-full transition-transform duration-300 ${isOpen ? 'rotate-180 bg-primary/10 text-primary' : 'bg-surface'}`}>
        <ChevronDown size={20} />
      </div>
    </button>
  );

  return (
    <div className="space-y-8 pb-32 max-w-[1000px] mx-auto">
      {/* 1. Basic Details */}
      <section className="bg-background rounded-[40px] p-10 border border-border shadow-xl shadow-black/[0.02]">
        <div className="flex items-center gap-4 mb-8">
            <div className="w-12 h-12 bg-primary/10 rounded-2xl flex items-center justify-center">
                <Layers className="text-primary" size={28} />
            </div>
            <div>
                <h2 className="text-xl font-black text-foreground tracking-tight">Invoice Identity</h2>
                <p className="text-xs font-bold text-muted uppercase tracking-widest">Document particulars & Supply Type</p>
            </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <InputGroup label="Document Type">
            <select 
              value={basic.docType}
              onChange={(e) => updateBasic({ docType: e.target.value })}
              className="form-select-premium"
            >
              <option value="INV">Tax Invoice</option>
              <option value="CRN">Credit Note</option>
              <option value="DBN">Debit Note</option>
            </select>
          </InputGroup>

          <InputGroup label="Document Number">
            <input 
              type="text" 
              placeholder="e.g. INV/24/001"
              value={basic.docNumber || ''}
              onChange={(e) => updateBasic({ docNumber: e.target.value })}
              className="form-input-premium"
            />
          </InputGroup>

          <InputGroup label="Date">
            <input 
              type="date" 
              value={basic.docDate || ''}
              onChange={(e) => updateBasic({ docDate: e.target.value })}
              className="form-input-premium"
            />
          </InputGroup>

          <InputGroup label="Supply Type">
            <select 
              value={basic.supplyType}
              onChange={(e) => updateBasic({ supplyType: e.target.value })}
              className="form-select-premium"
            >
              <option value="B2B">B2B (Regular)</option>
              <option value="EXP">Export</option>
              <option value="SEZWP">SEZ with Payment</option>
              <option value="SEZEXP">SEZ without Payment</option>
              <option value="DEXP">Deemed Export</option>
            </select>
          </InputGroup>

          <div className="flex items-center gap-8 pt-8 md:col-span-2">
            <ToggleGroup 
              label="Reverse Charge" 
              checked={basic.reverseCharge} 
              onChange={(v) => updateBasic({ reverseCharge: v })} 
            />
            <ToggleGroup 
              label="IGST on Intra" 
              checked={basic.igstOnIntra} 
              onChange={(v) => updateBasic({ igstOnIntra: v })} 
            />
          </div>
        </div>
      </section>

      {/* 2. Buyer Details */}
      <section className="bg-background rounded-[40px] p-10 border border-border shadow-xl shadow-black/[0.02]">
        <div className="flex items-center gap-4 mb-8">
            <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center">
                <Building2 className="text-indigo-600" size={28} />
            </div>
            <div>
                <h2 className="text-xl font-black text-foreground tracking-tight">Buyer Particulars</h2>
                <p className="text-xs font-bold text-muted uppercase tracking-widest">Client identification & Location</p>
            </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <InputGroup label="Buyer GSTIN">
             <BuyerGstinLookup 
                value={buyer.gstin} 
                onChange={(data) => updateBuyer(data)} 
             />
          </InputGroup>

          <InputGroup label="Legal Name">
            <input 
              type="text" 
              placeholder="Company Name"
              value={buyer.name || ''}
              onChange={(e) => updateBuyer({ name: e.target.value })}
              className="form-input-premium"
            />
          </InputGroup>

          <div className="md:col-span-2">
            <InputGroup label="Billing Address">
              <textarea 
                rows={2}
                placeholder="Plot No, Building, Area..."
                value={buyer.address || ''}
                onChange={(e) => updateBuyer({ address: e.target.value })}
                className="form-input-premium py-3"
              />
            </InputGroup>
          </div>

          <InputGroup label="Location / City">
            <input 
              type="text" 
              placeholder="e.g. Mumbai"
              value={buyer.loc || ''}
              onChange={(e) => updateBuyer({ loc: e.target.value })}
              className="form-input-premium"
            />
          </InputGroup>
          <InputGroup label="Pincode">
            <input 
              type="text" 
              placeholder="400001"
              maxLength={6}
              value={buyer.pincode || ''}
              onChange={(e) => updateBuyer({ pincode: e.target.value })}
              className="form-input-premium"
            />
          </InputGroup>

          <InputGroup label="Place of Supply">
            <input 
              type="text" 
              readOnly
              value={buyer.pos || ''}
              className="form-input-premium bg-surface/50 cursor-not-allowed opacity-80"
            />
          </InputGroup>

          <div className="flex items-center gap-4 pt-6">
             <button 
               onClick={() => updateShipping({ enabled: !shipping.enabled })}
               className={`flex items-center gap-2 text-xs font-bold px-4 py-2 rounded-xl border transition-all ${shipping.enabled ? 'border-primary text-primary bg-primary/5' : 'border-border text-muted'}`}
             >
               <Truck size={14} />
               <span>Different Shipping Address?</span>
             </button>
             <button 
               onClick={() => updateDispatch({ enabled: !dispatch.enabled })}
               className={`flex items-center gap-2 text-xs font-bold px-4 py-2 rounded-xl border transition-all ${dispatch.enabled ? 'border-primary text-primary bg-primary/5' : 'border-border text-muted'}`}
             >
               <ArrowRightLeft size={14} />
               <span>Dispatch From Warehouse?</span>
             </button>
          </div>
        </div>

        {/* Dispatch Section */}
        {dispatch.enabled && (
          <div className="mt-8 pt-8 border-t border-dashed border-border animate-fade-in">
             <div className="flex justify-between items-center mb-4">
                <h3 className="text-sm font-black uppercase text-muted tracking-wider flex items-center gap-2">
                   <MapPin size={16} /> Dispatch From Details
                </h3>
                <button onClick={() => updateDispatch({ enabled: false })} className="text-rose-500 hover:bg-rose-50 p-1.5 rounded-lg transition-colors"><Trash2 size={16} /></button>
             </div>
             <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <InputGroup label="Warehouse Name">
                  <input type="text" value={dispatch.name || ''} onChange={(e) => updateDispatch({ name: e.target.value })} className="form-input-premium" />
                </InputGroup>
                <InputGroup label="Warehouse Address">
                  <input type="text" value={dispatch.address || ''} onChange={(e) => updateDispatch({ address: e.target.value })} className="form-input-premium" />
                </InputGroup>
                <InputGroup label="Location">
                  <input type="text" value={dispatch.loc || ''} onChange={(e) => updateDispatch({ loc: e.target.value })} className="form-input-premium" />
                </InputGroup>
                <InputGroup label="Pincode">
                  <input type="text" value={dispatch.pincode || ''} onChange={(e) => updateDispatch({ pincode: e.target.value })} className="form-input-premium" />
                </InputGroup>
             </div>
          </div>
        )}

        {/* Shipping Section */}
        {shipping.enabled && (
          <div className="mt-8 pt-8 border-t border-dashed border-border animate-fade-in">
             <div className="flex justify-between items-center mb-4">
                <h3 className="text-sm font-black uppercase text-muted tracking-wider flex items-center gap-2">
                   <Truck size={16} /> Ship-To Details
                </h3>
                <button onClick={() => updateShipping({ enabled: false })} className="text-rose-500 hover:bg-rose-50 p-1.5 rounded-lg transition-colors"><Trash2 size={16} /></button>
             </div>
             <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <InputGroup label="Consignee GSTIN">
                  <input type="text" placeholder="URP or GSTIN" value={shipping.gstin || ''} onChange={(e) => updateShipping({ gstin: e.target.value.toUpperCase() })} className="form-input-premium uppercase" />
                </InputGroup>
                <InputGroup label="Consignee Name">
                  <input type="text" value={shipping.name || ''} onChange={(e) => updateShipping({ name: e.target.value })} className="form-input-premium" />
                </InputGroup>
                <div className="md:col-span-2">
                  <InputGroup label="Shipping Address">
                    <input type="text" value={shipping.address || ''} onChange={(e) => updateShipping({ address: e.target.value })} className="form-input-premium" />
                  </InputGroup>
                </div>
                <InputGroup label="Location">
                  <input type="text" value={shipping.loc || ''} onChange={(e) => updateShipping({ loc: e.target.value })} className="form-input-premium" />
                </InputGroup>
                <InputGroup label="Pincode">
                  <input type="text" value={shipping.pincode || ''} onChange={(e) => updateShipping({ pincode: e.target.value })} className="form-input-premium" />
                </InputGroup>
             </div>
          </div>
        )}
      </section>

      {/* 3. Item Entry Grid */}
      <section className="bg-background rounded-[32px] p-8 border border-border shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Package className="text-primary" size={24} />
            <h2 className="text-lg font-black text-foreground">Item Grid</h2>
          </div>
          <button 
            onClick={addItem}
            className="px-4 py-2 bg-primary/10 text-primary text-xs font-black rounded-xl hover:bg-primary/20 transition-all flex items-center gap-2"
          >
            <Plus size={16} />
            <span>Add Item</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border">
                <th className="pb-4 text-caption font-black uppercase tracking-widest text-muted">Description</th>
                <th className="pb-4 text-caption font-black uppercase tracking-widest text-muted w-28 text-center">HSN/SAC</th>
                <th className="pb-4 text-caption font-black uppercase tracking-widest text-muted w-20 text-center">Qty</th>
                <th className="pb-4 text-caption font-black uppercase tracking-widest text-muted w-24 text-center">Price</th>
                <th className="pb-4 text-caption font-black uppercase tracking-widest text-muted w-20 text-center">GST %</th>
                <th className="pb-4 text-caption font-black uppercase tracking-widest text-muted w-32 text-right">Amount</th>
                <th className="pb-4 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--card-border)]/40">
              {items.map((item, idx) => (
                <tr key={item.id} className="group">
                  <td className="py-4 pr-4">
                    <input 
                      type="text" 
                      placeholder="Product Name" 
                      value={item.name || ''}
                      onChange={(e) => updateItem(item.id, { name: e.target.value })}
                      className="form-input-minimal font-bold"
                    />
                  </td>
                  <td className="py-4 px-2">
                    <input 
                      type="text" 
                      placeholder="99-88" 
                      value={item.hsn || ''}
                      onChange={(e) => updateItem(item.id, { hsn: e.target.value })}
                      className="form-input-minimal text-center font-mono text-primary"
                    />
                  </td>
                  <td className="py-4 px-2">
                    <input 
                      type="number" 
                      value={item.qty || 0}
                      onChange={(e) => updateItem(item.id, { qty: parseFloat(e.target.value) || 0 })}
                      className="form-input-minimal text-center"
                    />
                  </td>
                  <td className="py-4 px-2">
                    <input 
                      type="number" 
                      value={item.price || 0}
                      onChange={(e) => updateItem(item.id, { price: parseFloat(e.target.value) || 0 })}
                      className="form-input-minimal text-center font-bold"
                    />
                  </td>
                  <td className="py-4 px-2">
                    <select 
                      value={item.taxRate || 0}
                      onChange={(e) => updateItem(item.id, { taxRate: parseInt(e.target.value, 10) || 0 })}
                      className="form-input-minimal text-center appearance-none"
                    >
                      <option value="18">18%</option>
                      <option value="12">12%</option>
                      <option value="5">5%</option>
                      <option value="28">28%</option>
                      <option value="0">0% (Nil)</option>
                    </select>
                  </td>
                  <td className="py-4 pl-4 text-right">
                    <span className="text-sm font-black text-foreground">
                       ₹{(item.qty * item.price).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </td>
                  <td className="py-4 text-right">
                    <button 
                      onClick={() => removeItem(item.id)}
                      className="p-1.5 text-rose-300 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 4. Advanced Sections */}
      <div className="space-y-4">
        <div>
          <SectionHeader 
            icon={Truck} 
            title="Transport & E-Way Bill Details" 
            toggle={(v: boolean) => setIsTransportOpen(v)} 
            isOpen={isTransportOpen} 
          />
          {isTransportOpen && (
            <div className="p-8 bg-background border-x border-b border-border rounded-b-2xl -mt-4 animate-fade-in flex flex-col gap-6 pt-12">
               {/* Toggle Switch */}
               <div className="flex items-center justify-between p-5 bg-surface rounded-[20px] border border-border">
                 <div className="flex flex-col gap-0.5">
                   <span className="text-sm font-black text-foreground">Generate E-Way Bill along with E-Invoice</span>
                   <span className="text-xs font-bold text-muted uppercase tracking-wider">Enable to add vehicle or transporter info to this compliance generation</span>
                 </div>
                 <label className="relative inline-flex items-center cursor-pointer select-none">
                   <input 
                     type="checkbox" 
                     checked={transport.isEWayBillEnabled} 
                     onChange={(e) => updateTransport({ isEWayBillEnabled: e.target.checked })}
                     className="sr-only peer" 
                   />
                   <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-background after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                 </label>
               </div>

               {transport.isEWayBillEnabled ? (
                 <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-fade-in">
                   <InputGroup label="Transporter GSTIN">
                      <input type="text" placeholder="Transporter ID" value={transport.transporterId || ''} onChange={(e) => updateTransport({ transporterId: e.target.value.toUpperCase() })} className="form-input-premium uppercase" />
                   </InputGroup>
                   <InputGroup label="Transporter Name">
                      <input type="text" value={transport.transporterName || ''} onChange={(e) => updateTransport({ transporterName: e.target.value })} className="form-input-premium" />
                   </InputGroup>
                   <InputGroup label="Mode">
                      <select value={transport.transporterMode || '1'} onChange={(e) => updateTransport({ transporterMode: e.target.value })} className="form-select-premium">
                        <option value="1">Road</option>
                        <option value="2">Rail</option>
                        <option value="3">Air</option>
                        <option value="4">Ship</option>
                      </select>
                   </InputGroup>
                   <InputGroup label="Distance (Km)">
                      <input type="number" value={transport.distance || 0} onChange={(e) => updateTransport({ distance: parseInt(e.target.value, 10) || 0 })} className="form-input-premium" />
                   </InputGroup>
                   <InputGroup label="Vehicle Number">
                      <input type="text" placeholder="KA-00-AA-0000" value={transport.vehicleNo || ''} onChange={(e) => updateTransport({ vehicleNo: e.target.value.toUpperCase() })} className="form-input-premium uppercase" />
                   </InputGroup>
                   <InputGroup label="Vehicle Type">
                      <select value={transport.vehicleType || 'R'} onChange={(e) => updateTransport({ vehicleType: e.target.value })} className="form-select-premium">
                        <option value="R">Regular</option>
                        <option value="O">Over Dimensional Cargo</option>
                      </select>
                   </InputGroup>
                 </div>
               ) : (
                 <div className="text-center py-8 text-sm font-bold text-muted border border-dashed border-border rounded-2xl">
                   E-Way Bill generation is currently disabled. Enable the toggle above to input transport details.
                 </div>
               )}
            </div>
          )}
        </div>

        <div>
           <SectionHeader 
            icon={Globe} 
            title="Export / SEZ Logic" 
            toggle={(v: boolean) => setIsExportOpen(v)} 
            isOpen={isExportOpen} 
          />
          {isExportOpen && (
            <div className="p-8 bg-background border-x border-b border-border rounded-b-2xl -mt-4 animate-fade-in grid grid-cols-1 md:grid-cols-3 gap-6 pt-12">
               <InputGroup label="LUT Number">
                  <input type="text" value={exp.lutAvailable ? "YES" : "NO"} readOnly className="form-input-premium" />
               </InputGroup>
               <InputGroup label="Port Code">
                  <input type="text" value={exp.portCode || ''} onChange={(e) => updateExport({ portCode: e.target.value.toUpperCase() })} className="form-input-premium uppercase" maxLength={6} />
               </InputGroup>
               <InputGroup label="Shipping Bill No">
                  <input type="text" value={exp.shippingBillNo || ''} onChange={(e) => updateExport({ shippingBillNo: e.target.value })} className="form-input-premium" />
               </InputGroup>
               <InputGroup label="Shipping Bill Date">
                  <input type="date" value={exp.shippingBillDate || ''} onChange={(e) => updateExport({ shippingBillDate: e.target.value })} className="form-input-premium" />
               </InputGroup>
               <InputGroup label="Country Code">
                  <input type="text" placeholder="AD (Andorra)" value={exp.countryCode || ''} onChange={(e) => updateExport({ countryCode: e.target.value.toUpperCase() })} className="form-input-premium uppercase" />
               </InputGroup>
            </div>
          )}
        </div>
      </div>

      {/* CSS Tokens */}
      <style jsx global>{`
        .form-input-premium {
          width: 100%;
          height: 48px;
          padding: 0 16px;
          background: var(--bg-secondary);
          border: 1px solid var(--card-border);
          border-radius: 12px;
          font-size: 14px;
          font-weight: 600;
          color: var(--text-primary);
          outline: none;
          transition: all 0.2s;
        }
        .form-input-premium:focus {
          border-color: var(--primary);
          background: white;
          box-shadow: 0 0 0 4px rgba(var(--primary-rgb), 0.1);
        }
        
        .form-select-premium {
          width: 100%;
          height: 48px;
          padding: 0 16px;
          background: var(--bg-secondary);
          border: 1px solid var(--card-border);
          border-radius: 12px;
          font-size: 14px;
          font-weight: 700;
          color: var(--text-primary);
          outline: none;
          appearance: none;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='currentColor'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: right 1rem center;
          background-size: 1rem;
        }

        .form-input-minimal {
          width: 100%;
          background: transparent;
          border: 1px solid transparent;
          border-radius: 8px;
          padding: 8px;
          font-size: 13px;
          outline: none;
          transition: all 0.2s;
        }
        .form-input-minimal:focus {
          background: var(--bg-secondary);
          border-color: var(--card-border);
        }

        .animate-fade-in {
          animation: fadeIn 0.3s ease-out forwards;
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}

function InputGroup({ label, children }: { label: string, children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <label className="text-caption uppercase font-black tracking-widest text-muted ml-1">{label}</label>
      {children}
    </div>
  );
}

function ToggleGroup({ label, checked, onChange }: { label: string, checked: boolean, onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-3 cursor-pointer group">
      <div 
        onClick={() => onChange(!checked)}
        className={`w-10 h-5 rounded-full relative transition-all ${checked ? 'bg-primary' : 'bg-[var(--card-border)]'}`}
      >
        <div className={`absolute top-1 w-3 h-3 rounded-full bg-background transition-all ${checked ? 'left-6' : 'left-1'}`} />
      </div>
      <span className="text-xs font-bold text-muted group-hover:text-foreground">{label}</span>
    </label>
  );
}

function CheckCircle({ status }: { status: boolean }) {
  return (
    <div className={`absolute right-4 top-1/2 -translate-y-1/2 transition-opacity ${status ? 'opacity-100' : 'opacity-0'}`}>
       <CheckCircle2 size={18} className="text-emerald-500" />
    </div>
  );
}

// Dummy lucide icons for missing ones
const CheckCircle2 = ({ size, className }: any) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" />
  </svg>
);
