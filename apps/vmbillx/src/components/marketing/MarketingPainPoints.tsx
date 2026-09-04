import React from 'react';

export default function MarketingPainPoints() {
  return (
    <section className="py-20 bg-slate-50 border-t border-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="text-red-600 bg-red-50 border border-red-100 inline-block px-4 py-1.5 text-xs font-bold rounded-full uppercase tracking-wider mb-4">
            The Real Cost of Manual Accounting
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Indian SMBs are losing hours — and money — to outdated tools
          </h2>
          <p className="mt-4 text-lg text-slate-600 leading-relaxed max-w-2xl mx-auto">
            GSTR-1, GSTR-3B, e-invoicing, E-Way Bills, TDS — the compliance burden is heavy. 
            The tools most businesses use were built before any of this existed.
          </p>
        </div>
        
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {/* Card 1 */}
          <div className="bg-white rounded-2xl border border-slate-200 p-7 shadow-sm hover:shadow-md hover:border-teal-200 transition-all group">
            <div className="bg-red-50 w-14 h-14 rounded-xl flex items-center justify-center mb-5 group-hover:bg-red-100 transition-colors">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6 text-red-500">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
              </svg>
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-3">Manual billing wastes time</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Businesses spend hours creating invoices, copying HSN codes, and calculating tax manually. That is time your team could spend growing revenue.
            </p>
          </div>
          
          {/* Card 2 */}
          <div className="bg-white rounded-2xl border border-slate-200 p-7 shadow-sm hover:shadow-md hover:border-teal-200 transition-all group">
            <div className="bg-amber-50 w-14 h-14 rounded-xl flex items-center justify-center mb-5 group-hover:bg-amber-100 transition-colors">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6 text-amber-500">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
              </svg>
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-3">GST errors trigger notices</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              A wrong HSN code, a mismatched GSTR-1, or an incorrect tax rate creates a paper trail with the portal. These costly mistakes are preventable.
            </p>
          </div>
          
          {/* Card 3 */}
          <div className="bg-white rounded-2xl border border-slate-200 p-7 shadow-sm hover:shadow-md hover:border-teal-200 transition-all group">
            <div className="bg-teal-50 w-14 h-14 rounded-xl flex items-center justify-center mb-5 group-hover:bg-teal-100 transition-colors">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6 text-teal-500">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
              </svg>
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-3">Payment delays kill cash flow</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              When invoices go out as PDF attachments with no payment link, collections take weeks longer. This working capital sits idle instead of growing your business.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
