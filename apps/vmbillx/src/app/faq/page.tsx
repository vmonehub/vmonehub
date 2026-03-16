import { Metadata } from 'next';
import { MarketingNavbar } from '@/components/layout/MarketingNavbar';
import { MarketingFooter } from '@/components/layout/MarketingFooter';
import { faqs } from '@/data/marketing';

export const metadata: Metadata = {
  title: 'FAQ | VmBillX - India\'s Fastest GST Billing Platform',
  description: 'Got questions? Find answers about VmBillX GST billing, e-invoicing, supported devices, and multi-user configurations.',
  openGraph: {
    title: 'VmBillX Frequently Asked Questions',
    description: 'Learn everything you need to know about setting up and using VmBillX for your business.',
  },
};

export default function FAQPage() {
  return (
    <div className="theme-light min-h-[100dvh] flex flex-col bg-slate-50 text-slate-900">
      <MarketingNavbar />
      
      <main className="flex-1 pt-32 pb-24">
        <div className="max-w-4xl mx-auto px-6">
          <div className="text-center mb-16">
            <span className="text-teal-600 font-bold uppercase tracking-widest text-xs mb-3 block">Help Center</span>
            <h1 className="text-4xl md:text-5xl font-black tracking-tight text-slate-900">
              Frequently Asked Questions
            </h1>
            <p className="text-slate-500 mt-4 text-lg">
              Everything you need to know about VmBillX and GST compliance.
            </p>
          </div>

          <div className="space-y-6">
            {faqs.map(({ q, a }) => (
              <div
                key={q}
                className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm hover:shadow-md transition-shadow"
              >
                <h3 className="text-xl font-bold text-slate-900 mb-4">{q}</h3>
                <p className="text-slate-600 leading-relaxed text-base">{a}</p>
              </div>
            ))}
          </div>
          
          <div className="mt-16 bg-gradient-to-br from-teal-600 to-emerald-700 rounded-3xl p-10 text-center text-white border border-teal-500/30 shadow-2xl shadow-teal-900/20">
             <h2 className="text-3xl font-black mb-4">Still have questions?</h2>
             <p className="text-teal-100 text-lg mb-8 max-w-xl mx-auto">We're here to help you get your business up and running smoothly.</p>
             <a href="https://www.vmonehub.com/contact" className="inline-block bg-white text-teal-800 font-bold rounded-xl px-10 py-4 shadow-xl hover:scale-105 transition-transform">
               Contact Support
             </a>
          </div>
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}
