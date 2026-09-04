import React from 'react';

export default function MarketingEmpowerment() {
  return (
    <section className="py-24 bg-slate-900 border-t border-slate-800 text-white relative overflow-hidden">
      {/* Background Glows */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-teal-500/10 blur-[120px] rounded-full pointer-events-none"></div>
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="text-center max-w-3xl mx-auto mb-20">
          <span className="text-teal-400 bg-teal-500/10 border border-teal-500/20 inline-block px-4 py-1.5 text-xs font-bold rounded-full uppercase tracking-wider mb-6">
            Engineered for Indian Scale
          </span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tight leading-tight">
            Built for velocity. <br className="hidden sm:block" />
            Designed for integrity.
          </h2>
          <p className="mt-6 text-lg text-slate-400 leading-relaxed max-w-2xl mx-auto">
            Modern commerce moves fast. VmBillX gives you the infrastructure to scale seamlessly without compromising on tax compliance or financial accuracy.
          </p>
        </div>
        
        <div className="grid gap-8 md:grid-cols-3">
          {/* Pillar 1 */}
          <div className="bg-slate-800/40 backdrop-blur-sm rounded-2xl border border-slate-700/50 p-8 hover:bg-slate-800/60 transition-colors">
            <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-teal-500 to-teal-600 flex items-center justify-center mb-6 shadow-lg shadow-teal-500/20">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6 text-white">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
              </svg>
            </div>
            <h3 className="text-xl font-bold text-white mb-3 tracking-wide">Capital Velocity</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Accelerate cash flow with native UPI and payment gateway links embedded directly into your e-invoices. Reduce Days Sales Outstanding (DSO) automatically.
            </p>
          </div>
          
          {/* Pillar 2 */}
          <div className="bg-slate-800/40 backdrop-blur-sm rounded-2xl border border-slate-700/50 p-8 hover:bg-slate-800/60 transition-colors">
            <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-teal-500 to-teal-600 flex items-center justify-center mb-6 shadow-lg shadow-teal-500/20">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6 text-white">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
              </svg>
            </div>
            <h3 className="text-xl font-bold text-white mb-3 tracking-wide">Zero Mismatch</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Your books and the GST portal stay perfectly synchronized. Automated validations prevent HSN errors, incorrect tax rates, and filing discrepancies.
            </p>
          </div>
          
          {/* Pillar 3 */}
          <div className="bg-slate-800/40 backdrop-blur-sm rounded-2xl border border-slate-700/50 p-8 hover:bg-slate-800/60 transition-colors">
            <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center mb-6 shadow-lg shadow-amber-500/20">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6 text-white">
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18L9 11.25l4.306 4.307a11.95 11.95 0 015.814-5.519l2.74-1.22m0 0l-5.94-2.28m5.94 2.28l-2.28 5.941" />
              </svg>
            </div>
            <h3 className="text-xl font-bold text-white mb-3 tracking-wide">Automated Compliance</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              From E-Way Bills to TDS deductions, compliance is built into the workflow. Generate documents and file returns via direct APIs without leaving the app.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
