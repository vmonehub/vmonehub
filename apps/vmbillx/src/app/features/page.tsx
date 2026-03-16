import { Metadata } from 'next';
import { MarketingNavbar } from '@/components/layout/MarketingNavbar';
import { MarketingFooter } from '@/components/layout/MarketingFooter';
import { features, colorMap, textColorMap } from '@/data/marketing';

export const metadata: Metadata = {
  title: 'Features | VmBillX - Advanced GST Billing Software',
  description: 'Explore the powerful features of VmBillX: 8-second GST invoices, real-time inventory, payment reminders, and automated GSTR reports.',
  openGraph: {
    title: 'VmBillX Features - Complete Billing & Inventory',
    description: 'Discover how VmBillX helps Indian businesses stay compliant and grow with complete billing, inventory, and GST compliance tools.',
  },
};

export default function FeaturesPage() {
  return (
    <div className="theme-light min-h-[100dvh] flex flex-col bg-slate-50 text-slate-900">
      <MarketingNavbar />
      
      <main className="flex-1 pt-32 pb-24">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-20 max-w-3xl mx-auto">
            <span className="text-teal-600 font-bold uppercase tracking-widest text-xs mb-3 block">Everything You Need</span>
            <h1 className="text-5xl md:text-6xl font-black tracking-tight text-slate-900 leading-tight">
              Powerful Features for<br />Modern Businesses
            </h1>
            <p className="text-slate-500 mt-6 text-xl leading-relaxed">
              VmBillX provides all the tools you need to manage your billing, inventory, payments, and GST compliance in one single unified platform.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((f) => (
              <div
                key={f.title}
                className="bg-white rounded-3xl border border-slate-200 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 p-8 flex flex-col gap-6 group"
              >
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl shrink-0"
                  style={{ background: colorMap[f.color] }}
                >
                  {f.icon}
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-900 mb-3 leading-tight">{f.title}</h3>
                  <p className="text-slate-500 text-base leading-relaxed">{f.body}</p>
                </div>
                <div className="flex flex-wrap gap-2 mt-auto pt-4 border-t border-slate-100">
                  {f.tags.map((t) => (
                    <span
                      key={t}
                      className="text-xs font-bold px-3 py-1 rounded-full"
                      style={{ background: colorMap[f.color], color: textColorMap[f.color] }}
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}
