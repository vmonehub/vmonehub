import { Metadata } from 'next';
import { MarketingNavbar } from '@/components/layout/MarketingNavbar';
import { MarketingFooter } from '@/components/layout/MarketingFooter';
import { industries } from '@/data/marketing';

export const metadata: Metadata = {
  title: 'Industries | VmBillX Billing Software for Every Business',
  description: 'VmBillX is trusted by retail, wholesale, manufacturing, restaurants, and more. See how our GST billing software adapts to your specific industry needs.',
  openGraph: {
    title: 'VmBillX for Your Industry',
    description: 'From pharmacies to freelancers, VmBillX handles inventory and invoicing for any business type.',
  },
};

export default function IndustriesPage() {
  return (
    <div className="theme-light min-h-[100dvh] flex flex-col bg-white text-slate-900">
      <MarketingNavbar />
      
      <main className="flex-1 pt-32 pb-24">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-20 max-w-3xl mx-auto">
            <span className="text-teal-600 font-bold uppercase tracking-widest text-xs mb-3 block">Tailored for You</span>
            <h1 className="text-5xl md:text-6xl font-black tracking-tight text-slate-900 leading-tight">
              Trusted Across<br />Every Industry
            </h1>
            <p className="text-slate-500 mt-6 text-xl leading-relaxed">
              Whether you run a fast-paced retail shop, a multi-warehouse manufacturing unit, or a freelance agency, VmBillX is built to adapt perfectly to your daily workflows.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {industries.map((ind) => (
              <div
                key={ind.name}
                className="bg-slate-50 border border-slate-100 rounded-3xl p-10 flex flex-col items-center text-center gap-6 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300"
              >
                <div className="w-20 h-20 bg-white rounded-2xl shadow-sm flex items-center justify-center text-4xl mb-2">
                  {ind.icon}
                </div>
                <h3 className="text-xl font-bold text-slate-800">{ind.name}</h3>
                <p className="text-slate-500 text-sm">
                  Custom billing formats & stock management tools optimized for the {ind.name.toLowerCase()} sector.
                </p>
              </div>
            ))}
          </div>
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}
