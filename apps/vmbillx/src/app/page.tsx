import Link from 'next/link';
import Image from 'next/image';
import { Button } from '@/components/ui/Button';
import { GlassCard } from '@/components/ui/GlassCard';
import { MarketingNavbar } from '@/components/layout/MarketingNavbar';
import { MarketingFooter } from '@/components/layout/MarketingFooter';
import { features, industries, faqs, colorMap, textColorMap } from '@/data/marketing';

export default function Home() {
  return (
    <div className="theme-light min-h-[100dvh] flex flex-col bg-gradient-to-br from-teal-50 via-white to-emerald-50 text-slate-900">
      <MarketingNavbar />



      {/* ── Hero ──────────────────────────────────────────────────── */}
      <main className="flex-1">
        <section className="pt-32 pb-20 px-6">
          <div className="max-w-7xl mx-auto">
            <div className="text-center max-w-4xl mx-auto animate-fade-in">
              {/* Badge */}
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-teal-50 border border-teal-200 text-teal-700 text-xs font-bold uppercase tracking-widest mb-8">
                <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse inline-block" />
                Now Live · GST Billing for Indian Businesses
              </div>

              <h1 className="text-5xl md:text-7xl font-black tracking-tight mb-6 leading-[1.05]">
                Advanced Cloud Invoicing &<br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-600 to-emerald-500">
                  GST Billing Software.
                </span>
              </h1>

              <p className="text-xl md:text-2xl text-slate-500 mb-4 leading-relaxed max-w-3xl mx-auto">
                VmBillX is the fastest cloud-based billing platform built for modern businesses.
                Scale globally with automated invoices, inventory, and GST compliance.
              </p>

              <p className="text-sm text-slate-400 mb-10">
                ✓ No setup cost &nbsp;·&nbsp; ✓ GST compliant &nbsp;·&nbsp; ✓ Works on mobile &nbsp;·&nbsp; ✓ Free to start
              </p>

              <div className="flex flex-col sm:flex-row gap-4 justify-center mb-16">
                <Link href="/auth/login">
                  <Button
                    className="text-lg px-10 py-4 h-auto shadow-xl shadow-teal-200/60 font-bold tracking-wide"
                    variant="cosmos"
                  >
                    Start for Free — No Credit Card
                  </Button>
                </Link>
                <a href="#features">
                  <Button className="text-lg px-8 py-4 h-auto font-semibold" variant="outline">
                    Explore Features ↓
                  </Button>
                </a>
              </div>

              {/* Stat Row */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-3xl mx-auto">
                {[
                  { value: '8s', label: 'Invoice Generated' },
                  { value: '97%', label: 'Payment Collection Rate' },
                  { value: '2.8×', label: 'Faster Stock Rotation' },
                  { value: '₹0', label: 'Setup Cost' },
                ].map(({ value, label }) => (
                  <div
                    key={label}
                    className="bg-white/80 backdrop-blur rounded-2xl border border-slate-100 shadow-sm p-5 text-center"
                  >
                    <div className="text-3xl font-black text-teal-600">{value}</div>
                    <div className="text-xs text-slate-400 font-semibold mt-1 uppercase tracking-wide">{label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ── Premium Visual Showcase ─────────────────────────────── */}
        <section className="py-16 px-6 bg-slate-900 border-y border-slate-800 relative overflow-hidden">
          <div className="absolute inset-0 pointer-events-none opacity-20">
            <div className="absolute top-0 right-1/4 w-96 h-96 rounded-full bg-teal-500 blur-[100px]" />
            <div className="absolute bottom-0 left-1/4 w-96 h-96 rounded-full bg-indigo-500 blur-[100px]" />
          </div>
          <div className="max-w-7xl mx-auto relative z-10">
            <div className="text-center mb-12">
              <span className="text-teal-400 font-bold uppercase tracking-widest text-xs mb-3 block">Premium Experience</span>
              <h2 className="text-3xl md:text-4xl font-black tracking-tight text-white mb-4">
                Designed to Impress Your Customers
              </h2>
              <p className="text-slate-400 text-lg max-w-2xl mx-auto">
                Beautiful, intuitive, and professional interfaces that elevate your brand image.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Image 1: GST Dashboard */}
              <div className="group rounded-2xl overflow-hidden border border-slate-700 bg-slate-800/50 p-2 shadow-2xl transition-all duration-300 hover:border-teal-500/50 hover:shadow-teal-500/20">
                <div className="relative rounded-xl overflow-hidden aspect-video">
                  <Image 
                    src="/assets/gst_compliance_dashboard_1773650420528.png" 
                    alt="GST Compliance Dashboard" 
                    fill 
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-900 via-slate-900/60 to-transparent p-6 pt-12">
                    <h3 className="text-xl font-bold text-white mb-2">E-Invoice Ready GST Dashboard</h3>
                    <p className="text-slate-300 text-sm">Monitor input tax credit, GSTR-1, GSTR-3B filings, and E-way bills in one unified view.</p>
                  </div>
                </div>
              </div>

              {/* Image 2: VMonehub Brand */}
              <div className="group rounded-2xl overflow-hidden border border-slate-700 bg-slate-800/50 p-2 shadow-2xl transition-all duration-300 hover:border-indigo-500/50 hover:shadow-indigo-500/20">
                <div className="relative rounded-xl overflow-hidden aspect-video">
                  <Image 
                    src="/assets/vmonehub_brand_premium_1773650893362.png" 
                    alt="VMonehub Premium Websites" 
                    fill 
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-900 via-slate-900/60 to-transparent p-6 pt-12">
                    <h3 className="text-xl font-bold text-white mb-2">Premium VMonehub Showcase</h3>
                    <p className="text-slate-300 text-sm">Build stunning websites for your business natively integrated with your billing backend.</p>
                  </div>
                </div>
              </div>

              {/* Image 3: GST Invoice Gen */}
              <div className="group rounded-2xl overflow-hidden border border-slate-700 bg-slate-800/50 p-2 shadow-2xl transition-all duration-300 hover:border-emerald-500/50 hover:shadow-emerald-500/20">
                <div className="relative rounded-xl overflow-hidden aspect-video">
                  <Image 
                    src="/assets/gst_invoice_generator_1773650919660.png" 
                    alt="Rapid GST Invoicing" 
                    fill 
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-900 via-slate-900/60 to-transparent p-6 pt-12">
                    <h3 className="text-xl font-bold text-white mb-2">Rapid 8-Second GST Invoicing</h3>
                    <p className="text-slate-300 text-sm">Generate fully compliant tax invoices instantly with auto-calculated HSN codes and taxes.</p>
                  </div>
                </div>
              </div>

              {/* Image 4: Analytics */}
              <div className="group rounded-2xl overflow-hidden border border-slate-700 bg-slate-800/50 p-2 shadow-2xl transition-all duration-300 hover:border-purple-500/50 hover:shadow-purple-500/20">
                <div className="relative rounded-xl overflow-hidden aspect-video">
                  <Image 
                    src="/assets/gst_analytics_report_1773650943721.png" 
                    alt="GST Analytics Report" 
                    fill 
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-900 via-slate-900/60 to-transparent p-6 pt-12">
                    <h3 className="text-xl font-bold text-white mb-2">Advanced GST Analytics</h3>
                    <p className="text-slate-300 text-sm">Visualize your growth with detailed transaction reports, sales trends, and tax utilization.</p>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="text-center mt-12">
               <Link href="/auth/login">
                  <Button className="text-base px-8 py-3 h-auto font-semibold" variant="fresh">
                    Experience it yourself →
                  </Button>
                </Link>
            </div>
          </div>
        </section>

        {/* ── Features ────────────────────────────────────────────── */}
        <section id="features" className="py-24 px-6 bg-white">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-16">
              <span className="text-teal-600 font-bold uppercase tracking-widest text-xs mb-3 block">Everything You Need</span>
              <h2 className="text-4xl md:text-5xl font-black tracking-tight text-slate-900">
                Professional Features for<br />Global Business Growth.
              </h2>
              <p className="text-slate-500 mt-4 text-lg max-w-2xl mx-auto">
                VmBillX handles the heavy lifting so you can focus on running your business.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {features.map((f) => (
                <div
                  key={f.title}
                  className="bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 p-6 flex flex-col gap-4 group"
                >
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl shrink-0"
                    style={{ background: colorMap[f.color] }}
                  >
                    {f.icon}
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 mb-2 text-base leading-tight">{f.title}</h3>
                    <p className="text-slate-500 text-sm leading-relaxed">{f.body}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-auto">
                    {f.tags.map((t) => (
                      <span
                        key={t}
                        className="text-xs font-semibold px-2 py-0.5 rounded-full"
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
        </section>

        {/* ── How It Works ────────────────────────────────────────── */}
        <section className="py-24 px-6 bg-gradient-to-br from-teal-600 to-emerald-700 text-white relative overflow-hidden">
          <div className="absolute inset-0 pointer-events-none opacity-10">
            <div className="absolute top-0 left-1/4 w-96 h-96 rounded-full bg-white blur-3xl" />
            <div className="absolute bottom-0 right-1/4 w-64 h-64 rounded-full bg-white blur-2xl" />
          </div>
          <div className="max-w-7xl mx-auto relative z-10">
            <div className="text-center mb-16">
              <h2 className="text-4xl md:text-5xl font-black tracking-tight">Get started in 3 steps</h2>
              <p className="text-teal-100 mt-4 text-lg">
                From sign-up to your first GST invoice — in under 5 minutes.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {[
                { step: '01', title: 'Create Your Account', body: 'Sign up free with your mobile number. Add your business name, GSTIN, and logo. You\'re ready to bill.', icon: '📝' },
                { step: '02', title: 'Add Products & Prices', body: 'Import your product catalogue or add items manually. Set GST rates, HSN codes, and stock quantities.', icon: '📦' },
                { step: '03', title: 'Send Your First Invoice', body: 'Select a customer, add items, and hit Send. Your customer receives a professional PDF via WhatsApp or email instantly.', icon: '🚀' },
              ].map((s) => (
                <div
                  key={s.step}
                  className="bg-white/10 backdrop-blur border border-white/20 rounded-2xl p-8 relative"
                >
                  <div className="absolute top-6 right-6 text-6xl font-black text-white/10 select-none leading-none">{s.step}</div>
                  <div className="text-4xl mb-5">{s.icon}</div>
                  <h3 className="text-xl font-black mb-3">{s.title}</h3>
                  <p className="text-teal-100 text-sm leading-relaxed">{s.body}</p>
                </div>
              ))}
            </div>
            <div className="text-center mt-12">
              <Link href="/auth/login">
                <button className="cta-white-btn">
                  Create Free Account →
                </button>
              </Link>
            </div>
          </div>
        </section>

        {/* ── Industries ──────────────────────────────────────────── */}
        <section id="industries" className="py-24 px-6 bg-slate-50">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-14">
              <span className="text-teal-600 font-bold uppercase tracking-widest text-xs mb-3 block">Works for Every Business</span>
              <h2 className="text-4xl font-black tracking-tight text-slate-900">Trusted Across Industries</h2>
              <p className="text-slate-500 mt-4 text-base max-w-xl mx-auto">
                Whether you run a retail shop, a restaurant, or a logistics company — VmBillX adapts to your workflow.
              </p>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {industries.map((ind) => (
                <div
                  key={ind.name}
                  className="bg-white border border-slate-100 rounded-2xl p-6 flex flex-col items-center text-center gap-3 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200"
                >
                  <span className="text-3xl">{ind.icon}</span>
                  <span className="text-sm font-bold text-slate-700">{ind.name}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Comparison ──────────────────────────────────────────── */}
        <section className="py-24 px-6 bg-white">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-14">
              <span className="text-teal-600 font-bold uppercase tracking-widest text-xs mb-3 block">Why Switch to VmBillX?</span>
              <h2 className="text-4xl font-black tracking-tight text-slate-900">Old way vs. VmBillX</h2>
            </div>
            <div className="grid grid-cols-2 gap-6">
              <div className="bg-red-50 border border-red-100 rounded-2xl p-8">
                <h3 className="font-black text-red-700 mb-4 text-lg">❌ Without VmBillX</h3>
                <ul className="space-y-3 text-sm text-slate-600">
                  {[
                    'Manual invoices in Excel / Word',
                    'Hours spent on GST returns',
                    'Calling customers to collect payment',
                    'Stock counted manually once a month',
                    'No idea of daily profit / loss',
                    'Separate tools for billing, inventory & HR',
                  ].map((i) => <li key={i} className="flex gap-2"><span className="text-red-400 shrink-0">✗</span>{i}</li>)}
                </ul>
              </div>
              <div className="bg-teal-50 border border-teal-200 rounded-2xl p-8">
                <h3 className="font-black text-teal-700 mb-4 text-lg">✅ With VmBillX</h3>
                <ul className="space-y-3 text-sm text-slate-600">
                  {[
                    'GST invoice in 8 seconds',
                    'One-click GSTR reports',
                    'Automated WhatsApp payment reminders',
                    'Real-time inventory on every sale',
                    'Live dashboard with P&L insights',
                    'All-in-one platform from VMOneHub',
                  ].map((i) => <li key={i} className="flex gap-2"><span className="text-teal-500 shrink-0">✓</span>{i}</li>)}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* ── FAQ ─────────────────────────────────────────────────── */}
        <section id="faq" className="py-24 px-6 bg-slate-50">
          <div className="max-w-3xl mx-auto">
            <div className="text-center mb-14">
              <span className="text-teal-600 font-bold uppercase tracking-widest text-xs mb-3 block">Got Questions?</span>
              <h2 className="text-4xl font-black tracking-tight text-slate-900">Frequently Asked Questions</h2>
              <p className="text-slate-500 mt-3 text-base">
                Quick answers about GST billing, invoicing, and VmBillX.
              </p>
            </div>
            <div className="space-y-4">
              {faqs.map(({ q, a }) => (
                <div
                  key={q}
                  className="bg-white border border-slate-100 rounded-2xl px-7 py-6 shadow-sm"
                >
                  <h3 className="font-bold text-slate-900 mb-2 text-base">{q}</h3>
                  <p className="text-slate-500 text-sm leading-relaxed">{a}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Final CTA ───────────────────────────────────────────── */}
        <section className="py-24 px-6 bg-white">
          <div className="max-w-3xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-teal-50 border border-teal-200 text-teal-700 text-xs font-bold uppercase tracking-widest mb-8">
              <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse inline-block" />
              Free to Start · No Credit Card Required
            </div>
            <h2 className="text-4xl md:text-5xl font-black tracking-tight text-slate-900 mb-5">
              Ready to simplify<br />your billing?
            </h2>
            <p className="text-slate-500 text-lg mb-10 leading-relaxed">
              Join thousands of Indian businesses using VmBillX.
              Start today — no setup cost, no complexity, no long-term contract.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/auth/login">
                <Button className="text-lg px-10 py-4 h-auto font-bold shadow-xl shadow-teal-200/50" variant="cosmos">
                  Get Started Free
                </Button>
              </Link>
              <a href="https://www.vmonehub.com">
                <Button className="text-lg px-8 py-4 h-auto font-semibold" variant="outline">
                  Explore VMOneHub
                </Button>
              </a>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />

    </div>
  );
}
