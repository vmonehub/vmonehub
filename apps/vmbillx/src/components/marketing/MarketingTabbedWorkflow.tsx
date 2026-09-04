'use client';
import React, { useState } from 'react';

export default function MarketingTabbedWorkflow() {
  const [activeTab, setActiveTab] = useState(0);

  const tabs = [
    {
      id: 'generate',
      title: 'Generate',
      subtitle: 'Create compliant documents instantly',
      mockup: (
        <div className="w-full h-full bg-slate-50/50 rounded-2xl border border-slate-100 p-8 flex flex-col justify-center relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-transparent via-[var(--primary)]/5 to-transparent opacity-50"></div>
          <div className="bg-white rounded-xl p-6 shadow-xl shadow-slate-200/50 border border-slate-100 max-w-md mx-auto w-full relative z-10">
            <div className="flex justify-between items-center mb-6 border-b border-slate-100 pb-4">
               <div>
                 <h4 className="font-bold text-slate-800">Tax Invoice</h4>
                 <p className="text-[10px] text-slate-400">Auto-HSN Applied</p>
               </div>
               <div className="bg-[var(--primary)]/10 text-[var(--primary)] text-xs px-2.5 py-1 rounded-md font-bold">IRN Ready</div>
            </div>
            <div className="space-y-4 mb-6">
               <div className="bg-slate-50 border border-slate-100 rounded-md p-3">
                 <p className="text-[10px] text-slate-500 font-medium mb-1">Billed To</p>
                 <p className="text-xs font-bold text-slate-800">Acme Technologies Pvt Ltd</p>
                 <p className="text-[10px] text-slate-500">GSTIN: 29ABCDE1234F1Z5</p>
               </div>
               <div className="bg-slate-50 border border-slate-100 rounded-md p-3 flex justify-between items-center">
                 <div>
                   <p className="text-[10px] text-slate-500 font-medium mb-1">Item Description</p>
                   <p className="text-xs font-bold text-slate-800">Enterprise Cloud License</p>
                 </div>
                 <div className="text-right">
                   <p className="text-xs font-bold text-slate-800">₹1,45,000</p>
                   <p className="text-[10px] text-[var(--primary)] font-semibold">+18% IGST</p>
                 </div>
               </div>
               <div className="flex justify-between items-end px-2 pt-2 border-t border-slate-100">
                 <p className="text-xs font-semibold text-slate-600">Total Amount</p>
                 <p className="text-lg font-black text-slate-900">₹1,71,100</p>
               </div>
            </div>
            <button className="w-full py-3 mt-2 bg-[var(--primary)] text-white rounded-lg text-sm font-bold shadow-lg shadow-[var(--primary)]/25 opacity-90 hover:opacity-100 hover:-translate-y-0.5 transition-all">
              Generate E-Invoice
            </button>
          </div>
        </div>
      )
    },
    {
      id: 'distribute',
      title: 'Distribute',
      subtitle: 'Send secure links via WhatsApp & Email',
      mockup: (
        <div className="w-full h-full bg-slate-50/50 rounded-2xl border border-slate-100 p-8 flex items-center justify-center relative overflow-hidden">
          <div className="absolute top-1/2 left-0 w-full h-0.5 bg-gradient-to-r from-transparent via-[var(--primary)]/30 to-transparent"></div>
          <div className="bg-white rounded-2xl p-6 shadow-xl shadow-slate-200/50 border border-slate-100 max-w-sm mx-auto w-full z-10 transition-transform hover:scale-105 duration-500">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-12 h-12 rounded-full bg-[var(--primary)]/10 flex items-center justify-center">
                <svg className="w-6 h-6 text-[var(--primary)]" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9V8h2v8zm4 0h-2V8h2v8z"/></svg>
              </div>
              <div>
                <p className="text-sm font-bold text-slate-800">Payment Link</p>
                <p className="text-[10px] text-slate-400">Amount: ₹45,200</p>
              </div>
            </div>
            <div className="space-y-2">
              <button className="w-full py-2 bg-white border border-slate-200 text-slate-700 rounded-lg text-xs font-bold shadow-sm flex justify-center items-center gap-2">
                Send via Email
              </button>
              <button className="w-full py-2 bg-[var(--primary)] text-white rounded-lg text-xs font-bold shadow-sm flex justify-center items-center gap-2 opacity-90 hover:opacity-100 transition-opacity">
                Send via WhatsApp
              </button>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'reconcile',
      title: 'Reconcile',
      subtitle: 'Auto-match bank statements seamlessly',
      mockup: (
        <div className="w-full h-full bg-slate-50/50 rounded-2xl border border-slate-100 p-8 flex flex-col justify-center relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,var(--primary),transparent_50%)] opacity-5"></div>
          <div className="bg-white rounded-xl shadow-xl shadow-slate-200/50 border border-slate-100 w-full max-w-lg mx-auto overflow-hidden relative z-10">
            <div className="bg-slate-50 border-b border-slate-100 px-4 py-3 flex justify-between items-center">
               <span className="text-xs font-bold text-slate-600">Bank Statement</span>
               <span className="text-xs font-bold text-slate-600">VmBillX Ledger</span>
            </div>
            <div className="p-4 space-y-3">
              {[1, 2].map((i) => (
                <div key={i} className="flex items-center justify-between bg-slate-50/50 p-2 rounded border border-slate-100">
                  <div className="text-xs">
                    <p className="font-semibold text-slate-700">NEFT-ABC-123</p>
                    <p className="text-[10px] text-slate-400">₹12,400</p>
                  </div>
                  <div className="w-8 h-8 rounded-full bg-[var(--primary)]/10 flex items-center justify-center shadow-sm">
                    <svg className="w-4 h-4 text-[var(--primary)]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                  </div>
                  <div className="text-xs text-right">
                    <p className="font-semibold text-slate-700">INV-2024-001</p>
                    <p className="text-[10px] text-slate-400">₹12,400</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )
    }
  ];

  return (
    <section className="py-24 bg-white relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            A unified workflow for modern finance
          </h2>
          <p className="mt-4 text-lg text-slate-600 leading-relaxed max-w-2xl mx-auto">
            Experience a frictionless journey from document generation to payment reconciliation without ever leaving the platform.
          </p>
        </div>

        <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Tabs Navigation */}
          <div className="lg:col-span-4 space-y-4">
            {tabs.map((tab, idx) => {
              const isActive = activeTab === idx;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(idx)}
                  className={`w-full text-left p-6 rounded-2xl border transition-all duration-300 ${
                    isActive 
                      ? 'bg-[var(--primary)]/5 border-[var(--primary)]/30 shadow-lg shadow-[var(--primary)]/5 scale-[1.02] z-10 relative' 
                      : 'bg-white border-slate-100 hover:border-slate-200 hover:bg-slate-50 opacity-70'
                  }`}
                >
                  <div className="flex items-center gap-5">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${
                      isActive ? 'bg-[var(--primary)] text-white shadow-md' : 'bg-slate-100 text-slate-500'
                    }`}>
                      {idx + 1}
                    </div>
                    <div>
                      <h3 className={`text-xl font-bold ${isActive ? 'text-slate-900' : 'text-slate-700'}`}>
                        {tab.title}
                      </h3>
                      <p className={`text-sm mt-1.5 ${isActive ? 'text-[var(--primary)] font-medium' : 'text-slate-500'}`}>
                        {tab.subtitle}
                      </p>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Interactive Mockup Display */}
          <div className="lg:col-span-8 h-[400px] lg:h-[500px] rounded-3xl bg-white border border-slate-100 shadow-2xl p-4 lg:p-8">
            <div className="w-full h-full relative">
              {tabs.map((tab, idx) => (
                <div 
                  key={tab.id}
                  className={`absolute inset-0 transition-all duration-500 ease-in-out ${
                    activeTab === idx ? 'opacity-100 translate-y-0 z-10' : 'opacity-0 translate-y-8 z-0 pointer-events-none'
                  }`}
                >
                  {tab.mockup}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
