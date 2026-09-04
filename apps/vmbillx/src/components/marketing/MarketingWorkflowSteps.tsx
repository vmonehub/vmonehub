import React from 'react';

export default function MarketingWorkflowSteps() {
  return (
    <section className="py-24 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-20">
          <span className="text-teal-700 bg-teal-50 border border-teal-100 inline-block px-4 py-1.5 text-xs font-bold rounded-full uppercase tracking-wider mb-4">
            How VmBillX Works
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Three steps from invoice to paid
          </h2>
          <p className="mt-4 text-lg text-slate-600 leading-relaxed max-w-2xl mx-auto">
            A seamless workflow that handles every step from creating a GST invoice to tracking payments, without switching between tools.
          </p>
        </div>

        <div className="space-y-24">
          {/* Step 1: Create */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            <div>
              <div className="inline-flex items-center gap-3 mb-4">
                <span className="w-10 h-10 rounded-full bg-teal-50 text-teal-600 font-extrabold text-lg flex items-center justify-center border-2 border-teal-200">01</span>
                <span className="text-sm font-bold uppercase tracking-widest text-teal-600">Create</span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mb-4">
                Create GST invoices in seconds
              </h3>
              <p className="text-base text-slate-600 leading-relaxed mb-4">
                Select your customer and add line items — VmBillX automatically applies HSN codes, calculates taxes based on location, and generates e-invoices. Your first invoice is ready instantly.
              </p>
              <p className="text-sm text-slate-500 leading-relaxed border-l-2 border-teal-200 pl-4">
                Supports tax invoices, proforma invoices, delivery challans, and e-invoices with QR codes.
              </p>
            </div>
            <div>
              <div className="rounded-2xl border overflow-hidden bg-white border-slate-200 shadow-xl shadow-teal-500/5">
                <div aria-hidden="true" className="bg-slate-50 border-slate-200 px-4 py-3 flex items-center gap-2 border-b">
                  <div className="bg-red-300 w-3 h-3 rounded-full"></div>
                  <div className="bg-yellow-300 w-3 h-3 rounded-full"></div>
                  <div className="bg-teal-300 w-3 h-3 rounded-full"></div>
                  <span className="text-slate-400 ml-2 text-xs font-medium">New Invoice</span>
                </div>
                <div className="p-6 bg-slate-50 min-h-[200px] flex items-center justify-center">
                  <div className="w-full max-w-md bg-white border border-slate-100 rounded-xl shadow-sm p-5 space-y-4">
                     <div className="h-6 w-1/3 bg-slate-100 rounded-md"></div>
                     <div className="h-10 w-full bg-slate-50 border border-slate-100 rounded-lg"></div>
                     <div className="grid grid-cols-4 gap-2">
                       <div className="col-span-2 h-10 w-full bg-slate-50 border border-slate-100 rounded-lg"></div>
                       <div className="h-10 w-full bg-slate-50 border border-slate-100 rounded-lg"></div>
                       <div className="h-10 w-full bg-slate-50 border border-slate-100 rounded-lg"></div>
                     </div>
                     <div className="flex justify-end gap-2 mt-4">
                       <div className="h-9 w-24 bg-slate-100 rounded-lg"></div>
                       <div className="h-9 w-32 bg-teal-500 rounded-lg shadow-sm shadow-teal-500/20"></div>
                     </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Step 2: Send (Reversed) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            <div className="lg:order-2">
              <div className="inline-flex items-center gap-3 mb-4">
                <span className="w-10 h-10 rounded-full bg-teal-50 text-teal-600 font-extrabold text-lg flex items-center justify-center border-2 border-teal-200">02</span>
                <span className="text-sm font-bold uppercase tracking-widest text-teal-600">Send</span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mb-4">
                Send via WhatsApp or Email
              </h3>
              <p className="text-base text-slate-600 leading-relaxed mb-4">
                One click sends a branded invoice PDF and a secure payment link directly to your customer. Automated reminders ensure you never have to chase payments manually.
              </p>
              <p className="text-sm text-slate-500 leading-relaxed border-l-2 border-teal-200 pl-4">
                Integrated with popular payment gateways. Customers can pay via UPI, cards, or net banking easily.
              </p>
            </div>
            <div className="lg:order-1">
              <div className="rounded-2xl border overflow-hidden bg-white border-slate-200 shadow-xl shadow-teal-500/5">
                <div aria-hidden="true" className="bg-slate-50 border-slate-200 px-4 py-3 flex items-center gap-2 border-b">
                  <div className="bg-red-300 w-3 h-3 rounded-full"></div>
                  <div className="bg-yellow-300 w-3 h-3 rounded-full"></div>
                  <div className="bg-teal-300 w-3 h-3 rounded-full"></div>
                  <span className="text-slate-400 ml-2 text-xs font-medium">Send Options</span>
                </div>
                <div className="p-6 bg-slate-50 min-h-[200px] flex items-center justify-center relative overflow-hidden">
                  <div className="w-full max-w-sm bg-white border border-slate-100 rounded-xl shadow-sm overflow-hidden z-10">
                     <div className="p-4 border-b border-slate-100 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-teal-100 flex items-center justify-center">
                          <svg className="w-4 h-4 text-teal-600" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9V8h2v8zm4 0h-2V8h2v8z"/></svg>
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-900">Payment Link Generated</p>
                          <p className="text-xs text-slate-500">inv_8902_pay</p>
                        </div>
                     </div>
                     <div className="p-4 bg-slate-50 flex gap-2">
                        <button className="flex-1 py-2 px-3 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 flex items-center justify-center gap-2 shadow-sm">
                          Email
                        </button>
                        <button className="flex-1 py-2 px-3 bg-[#25D366] text-white rounded-lg text-xs font-bold flex items-center justify-center gap-2 shadow-sm">
                          WhatsApp
                        </button>
                     </div>
                  </div>
                  {/* Decorative Elements */}
                  <div className="absolute top-1/2 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-teal-200 to-transparent"></div>
                </div>
              </div>
            </div>
          </div>

          {/* Step 3: Track */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            <div>
              <div className="inline-flex items-center gap-3 mb-4">
                <span className="w-10 h-10 rounded-full bg-teal-50 text-teal-600 font-extrabold text-lg flex items-center justify-center border-2 border-teal-200">03</span>
                <span className="text-sm font-bold uppercase tracking-widest text-teal-600">Track</span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mb-4">
                Track every rupee in real-time
              </h3>
              <p className="text-base text-slate-600 leading-relaxed mb-4">
                Your dashboard updates instantly as payments come in. Receivables aging tells you who owes you and for how long. GST liability is calculated automatically and ready to file.
              </p>
              <p className="text-sm text-slate-500 leading-relaxed border-l-2 border-teal-200 pl-4">
                One-click GSTR-1 and GSTR-3B preparation. Reconcile books easily before every filing.
              </p>
            </div>
            <div>
              <div className="rounded-2xl border overflow-hidden bg-white border-slate-200 shadow-xl shadow-teal-500/5">
                <div aria-hidden="true" className="bg-slate-50 border-slate-200 px-4 py-3 flex items-center gap-2 border-b">
                  <div className="bg-red-300 w-3 h-3 rounded-full"></div>
                  <div className="bg-yellow-300 w-3 h-3 rounded-full"></div>
                  <div className="bg-teal-300 w-3 h-3 rounded-full"></div>
                  <span className="text-slate-400 ml-2 text-xs font-medium">Tracking Dashboard</span>
                </div>
                <div className="p-6 bg-slate-50 min-h-[200px] flex items-center justify-center">
                   <div className="w-full max-w-md space-y-3">
                     <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm flex items-center justify-between">
                       <div className="flex items-center gap-3">
                          <div className="w-2 h-10 bg-teal-400 rounded-full"></div>
                          <div>
                            <p className="text-xs text-slate-500 font-medium">Received Today</p>
                            <p className="text-lg font-bold text-slate-900">₹45,200</p>
                          </div>
                       </div>
                       <div className="text-xs font-bold text-teal-600 bg-teal-50 px-2 py-1 rounded-md">+12%</div>
                     </div>
                     <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm flex items-center justify-between">
                       <div className="flex items-center gap-3">
                          <div className="w-2 h-10 bg-amber-400 rounded-full"></div>
                          <div>
                            <p className="text-xs text-slate-500 font-medium">Pending Approvals</p>
                            <p className="text-lg font-bold text-slate-900">₹12,400</p>
                          </div>
                       </div>
                       <div className="text-xs font-bold text-amber-600 bg-amber-50 px-2 py-1 rounded-md">Action req.</div>
                     </div>
                   </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
