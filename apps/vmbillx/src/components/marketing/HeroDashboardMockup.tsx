import React from 'react';

export default function HeroDashboardMockup() {
  return (
    <div className="w-full max-w-5xl mx-auto rounded-xl border border-slate-700/50 bg-slate-900/60 backdrop-blur-xl shadow-2xl overflow-hidden translate-y-12 sm:translate-y-16">
      {/* Top Window Bar */}
      <div aria-hidden="true" className="bg-slate-800/80 border-b border-slate-700/50 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="bg-slate-600 w-3 h-3 rounded-full"></div>
          <div className="bg-slate-600 w-3 h-3 rounded-full"></div>
          <div className="bg-slate-600 w-3 h-3 rounded-full"></div>
        </div>
        <div className="bg-slate-900/50 rounded-md px-3 py-1 flex items-center gap-2 border border-slate-700/30">
          <svg className="w-3 h-3 text-teal-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
          <span className="text-slate-400 text-xs font-mono">vmbillx.com / dashboard</span>
        </div>
        <div className="w-10"></div> {/* Spacer for symmetry */}
      </div>

      {/* Main Content Area */}
      <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-4">
        
        {/* Left Sidebar Mock */}
        <div className="hidden md:flex flex-col gap-2 col-span-3 lg:col-span-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className={`h-8 rounded-md ${i === 1 ? 'bg-teal-500/20 border border-teal-500/30' : 'bg-slate-800/50 hover:bg-slate-700/50'}`}></div>
          ))}
          <div className="mt-auto h-8 rounded-md bg-slate-800/50"></div>
        </div>

        {/* Central Dashboard */}
        <div className="col-span-1 md:col-span-9 lg:col-span-10 space-y-4">
          
          {/* Top Metrics Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-slate-800/60 p-4 rounded-lg border border-slate-700/30">
              <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1">Monthly Revenue</p>
              <p className="text-xl font-black text-white">₹24,50,000</p>
              <div className="mt-2 flex items-center gap-1 text-xs text-teal-400">
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
                </svg>
                <span>12.5%</span>
              </div>
            </div>
            
            <div className="bg-slate-800/60 p-4 rounded-lg border border-slate-700/30">
              <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1">GST Liability</p>
              <p className="text-xl font-black text-white">₹3,45,200</p>
              <div className="mt-2 flex items-center gap-1 text-xs text-slate-400">
                <span>GSTR-3B Auto-calc</span>
              </div>
            </div>

            <div className="hidden lg:block bg-slate-800/60 p-4 rounded-lg border border-slate-700/30">
              <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1">Outstanding</p>
              <p className="text-xl font-black text-amber-400">₹1,12,000</p>
              <div className="mt-2 flex items-center gap-1 text-xs text-slate-400">
                <span>4 Invoices</span>
              </div>
            </div>

            <div className="hidden lg:block bg-slate-800/60 p-4 rounded-lg border border-slate-700/30">
              <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1">E-Way Bills</p>
              <p className="text-xl font-black text-white">14 Generated</p>
              <div className="mt-2 flex items-center gap-1 text-xs text-teal-400">
                <span>100% Compliant</span>
              </div>
            </div>
          </div>

          {/* Chart / Main Activity Area */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="col-span-1 lg:col-span-2 bg-slate-800/60 rounded-lg border border-slate-700/30 p-4 min-h-[160px] flex flex-col">
              <div className="flex justify-between items-center mb-4">
                 <p className="text-xs font-semibold text-slate-300">Cash Flow Velocity</p>
                 <div className="h-4 w-16 bg-slate-700/50 rounded-full"></div>
              </div>
              <div className="flex-1 flex items-end gap-2 px-2">
                {[40, 60, 45, 80, 50, 90, 70].map((h, i) => (
                  <div key={i} className="flex-1 bg-gradient-to-t from-teal-500/20 to-teal-400/50 rounded-t-sm" style={{ height: `${h}%` }}></div>
                ))}
              </div>
            </div>
            
            <div className="col-span-1 bg-slate-800/60 rounded-lg border border-slate-700/30 p-4 min-h-[160px]">
               <p className="text-xs font-semibold text-slate-300 mb-4">Recent Activity</p>
               <div className="space-y-3">
                 {[
                   { label: 'E-Invoice IRN Generated', color: 'bg-teal-400' },
                   { label: 'Payment Received (UPI)', color: 'bg-teal-400' },
                   { label: 'GSTR-1 Pushed to Portal', color: 'bg-teal-400' }
                 ].map((item, i) => (
                   <div key={i} className="flex items-center gap-3">
                     <div className={`w-1.5 h-1.5 rounded-full ${item.color}`}></div>
                     <div className="h-3 w-3/4 bg-slate-700/50 rounded-sm"></div>
                   </div>
                 ))}
               </div>
            </div>
          </div>

        </div>
      </div>
      
      {/* Bottom fade out to blend with next section */}
      <div className="absolute bottom-0 left-0 w-full h-24 bg-gradient-to-t from-slate-900 to-transparent"></div>
    </div>
  );
}
