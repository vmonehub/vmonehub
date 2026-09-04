'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';

function AuthLayoutContent({ children }: { children: React.ReactNode }) {
  const searchParams = useSearchParams();
  const isSalesPortal = (searchParams.get('portal') || '').trim().toLowerCase() === 'sales';

  // Dynamic colors based on portal type. We set the CSS variables so both the layout pane and the form buttons (which use var(--primary)) match perfectly.
  const styleOverrides = isSalesPortal ? {
    '--primary': '#4f46e5', // teal-600
    '--primary-hover': '#4338ca', // teal-700
  } as React.CSSProperties : {};

  return (
    <div className="min-h-[100dvh] flex flex-col md:flex-row bg-white" style={styleOverrides}>
      {/* Left Pane - Form Content */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 md:p-12 relative z-10 w-full md:w-1/2">
        <div className="w-full max-w-lg">
          {children}
        </div>
      </div>

      {/* Right Pane - Marketing Panel (Hidden on Mobile) */}
      <div className={`hidden md:flex flex-1 flex-col justify-center p-12 lg:p-20 relative overflow-hidden text-white bg-[var(--primary)] transition-colors duration-500 w-full md:w-1/2`}>
        
        {/* Decorative Background Rings */}
        <div className="absolute inset-0 pointer-events-none opacity-20">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full border border-white/20"></div>
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full border border-white/20"></div>
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] rounded-full border border-white/30"></div>
        </div>

        <div className="relative z-10 max-w-lg">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 border-white/30 border text-xs font-bold uppercase tracking-widest mb-8">
            <span className="w-2 h-2 rounded-full bg-white inline-block"></span>
            Cloud Billing & Accounting
          </div>

          <h1 className="text-4xl lg:text-5xl font-black mb-12 leading-tight">
            Powering India's <br /> Modern Businesses.
          </h1>

          <div className="space-y-8">
            {/* Feature 1 */}
            <div className="flex gap-4">
              <div className="mt-1 shrink-0">
                <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div>
                <h3 className="text-xl font-bold mb-1">Lightning-Fast Invoicing</h3>
                <p className="text-white/80 leading-relaxed text-sm">
                  Generate GST-compliant invoices with embedded payment links in under 8 seconds.
                </p>
              </div>
            </div>

            {/* Feature 2 */}
            <div className="flex gap-4">
              <div className="mt-1 shrink-0">
                <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div>
                <h3 className="text-xl font-bold mb-1">Automated GSTR Filing</h3>
                <p className="text-white/80 leading-relaxed text-sm">
                  Push your sales and purchase data directly to the portal with zero manual entry.
                </p>
              </div>
            </div>

            {/* Feature 3 */}
            <div className="flex gap-4">
              <div className="mt-1 shrink-0">
                <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div>
                <h3 className="text-xl font-bold mb-1">Real-Time Inventory</h3>
                <p className="text-white/80 leading-relaxed text-sm">
                  Track stock, batches, and expiries across multiple warehouses automatically.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-20 pt-8 border-t border-white/20 text-sm font-medium text-white/90">
            Trusted by thousands of SMEs across India for GST-compliant billing.
          </div>
        </div>

      </div>
    </div>
  );
}

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-[100dvh] flex items-center justify-center bg-white">Loading...</div>}>
      <AuthLayoutContent>{children}</AuthLayoutContent>
    </Suspense>
  );
}
