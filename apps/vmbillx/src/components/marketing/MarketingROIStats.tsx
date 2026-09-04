import React from 'react';

export default function MarketingROIStats() {
  return (
    <section className="py-20 bg-slate-900 text-white border-y border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-800">
          
          <div className="py-8 md:py-0 md:pr-12 flex flex-col justify-center text-center md:text-left">
            <p className="text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-teal-200 mb-2">
              15s
            </p>
            <p className="text-sm font-bold text-slate-300 uppercase tracking-widest mb-1">
              Invoice Creation
            </p>
            <p className="text-xs text-slate-500">
              Down from 8 minutes with legacy tools.
            </p>
          </div>

          <div className="py-8 md:py-0 md:px-12 flex flex-col justify-center text-center md:text-left">
            <p className="text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-teal-200 mb-2">
              2.5x
            </p>
            <p className="text-sm font-bold text-slate-300 uppercase tracking-widest mb-1">
              Payment Velocity
            </p>
            <p className="text-xs text-slate-500">
              Faster collection via integrated UPI links.
            </p>
          </div>

          <div className="py-8 md:py-0 md:pl-12 flex flex-col justify-center text-center md:text-left">
            <p className="text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-teal-200 mb-2">
              100%
            </p>
            <p className="text-sm font-bold text-slate-300 uppercase tracking-widest mb-1">
              Data Sync
            </p>
            <p className="text-xs text-slate-500">
              Perfect alignment with GST portal records.
            </p>
          </div>

        </div>
      </div>
    </section>
  );
}
