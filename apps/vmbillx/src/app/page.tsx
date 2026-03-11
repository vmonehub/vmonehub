import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { GlassCard } from '@/components/ui/GlassCard';

const features = [
  {
    icon: '🧾',
    color: 'teal',
    title: 'GST Invoice in 8 Seconds',
    body: 'Generate fully GST-compliant invoices in under 8 seconds. Customise your template, add your logo, and share via WhatsApp or email — all from one screen.',
    tags: ['GST Bills', 'Tax Invoice', 'Proforma', 'Delivery Challan'],
  },
  {
    icon: '📦',
    color: 'emerald',
    title: 'Real-Time Inventory',
    body: 'Stock updates automatically on every sale and purchase. Get low-stock alerts, manage multiple warehouses (godowns), and never oversell again.',
    tags: ['Multi-Godown', 'Low Stock Alerts', 'Barcode Support'],
  },
  {
    icon: '💳',
    color: 'blue',
    title: 'Collect 97% Payments on Time',
    body: 'Send automated payment reminders via WhatsApp and SMS. Accept UPI, bank transfers, and record cash payments — all tracked in one ledger.',
    tags: ['UPI Payments', 'WhatsApp Reminders', 'Ledger'],
  },
  {
    icon: '📊',
    color: 'purple',
    title: 'GST Reports & E-Filing Ready',
    body: 'Generate GSTR-1, GSTR-3B, and profit/loss reports with one click. Our e-invoicing integration ensures you stay compliant with zero manual effort.',
    tags: ['GSTR-1', 'GSTR-3B', 'E-Invoicing', 'E-Way Bill'],
  },
  {
    icon: '📱',
    color: 'orange',
    title: 'Mobile App for Owners',
    body: 'Monitor daily sales, outstanding dues, and inventory health from your phone. The VmBillX mobile app gives you full visibility — even when you\'re away from your shop.',
    tags: ['iOS & Android', 'Offline Mode', 'Owner Dashboard'],
  },
  {
    icon: '👥',
    color: 'rose',
    title: 'Multi-User & Role Control',
    body: 'Add your staff, CA, or business partner with specific permissions. Each user sees exactly what they need — nothing more, nothing less.',
    tags: ['Staff Accounts', 'Permission Roles', 'Audit Trail'],
  },
  {
    icon: '🚚',
    color: 'amber',
    title: 'Purchase & Supplier Management',
    body: 'Manage vendor relationships end to end — raise purchase orders, track deliveries, record payments, and maintain supplier ledgers automatically.',
    tags: ['Purchase Orders', 'Vendor Ledger', 'Payment History'],
  },
  {
    icon: '🤖',
    color: 'cyan',
    title: 'Automated Recurring Billing',
    body: 'Set up automatic invoices for subscription or recurring customers. VmBillX generates and sends them on schedule without any manual intervention.',
    tags: ['Recurring Invoices', 'Auto-Send', 'Subscription'],
  },
];

const industries = [
  { name: 'Retail & Wholesale', icon: '🏪' },
  { name: 'Restaurants & Cafes', icon: '🍽️' },
  { name: 'Medical & Pharmacy', icon: '💊' },
  { name: 'Manufacturing', icon: '🏭' },
  { name: 'Freelancers & Agencies', icon: '💼' },
  { name: 'Construction & Contractors', icon: '🏗️' },
  { name: 'Education & Coaching', icon: '📚' },
  { name: 'Logistics & Transport', icon: '🚛' },
];

const faqs = [
  {
    q: 'What is VmBillX?',
    a: 'VmBillX is a comprehensive cloud-based billing and invoicing platform designed for modern businesses. While it offers full GST compliance for the Indian market, its robust feature set—including automated recurring billing, inventory management, and multi-user control—is built to handle business operations worldwide with ease.',
  },
  {
    q: 'Is VmBillX free to start?',
    a: 'Yes! VmBillX offers a free trial with no setup cost and no credit card required. You can explore all features before choosing a plan that suits your business size.',
  },
  {
    q: 'Does VmBillX support GST e-invoicing and e-way bills?',
    a: 'Absolutely. VmBillX is integrated with the GST portal for e-invoicing (for businesses with turnover above ₹5 crore) and supports e-way bill generation for inter-state goods movement.',
  },
  {
    q: 'Can I use VmBillX on my mobile phone?',
    a: 'Yes. VmBillX is available as a mobile app for both iOS and Android. You can create invoices, check inventory, and monitor sales from anywhere with an internet connection.',
  },
  {
    q: 'What is the difference between an invoice and a bill?',
    a: 'A bill is typically issued immediately at the point of sale (like a supermarket receipt). An invoice is issued after delivery and includes a payment due date — commonly used for B2B transactions, services, and businesses that extend credit to customers.',
  },
  {
    q: 'Can multiple staff members use VmBillX?',
    a: 'Yes. You can add staff members with specific roles and permissions. For example, your cashier can only raise invoices while your manager can access reports and inventory. Every action is logged in an audit trail.',
  },
];

const colorMap: Record<string, string> = {
  teal: 'rgba(13,148,136,0.1)',
  emerald: 'rgba(16,185,129,0.1)',
  blue: 'rgba(59,130,246,0.1)',
  purple: 'rgba(139,92,246,0.1)',
  orange: 'rgba(249,115,22,0.1)',
  rose: 'rgba(244,63,94,0.1)',
  amber: 'rgba(245,158,11,0.1)',
  cyan: 'rgba(6,182,212,0.1)',
};

const textColorMap: Record<string, string> = {
  teal: '#0F766E',
  emerald: '#047857',
  blue: '#1D4ED8',
  purple: '#6D28D9',
  orange: '#C2410C',
  rose: '#BE123C',
  amber: '#92400E',
  cyan: '#0E7490',
};

export default function Home() {
  return (
    <div className="theme-light min-h-[100dvh] flex flex-col bg-gradient-to-br from-teal-50 via-white to-emerald-50 text-slate-900">

      {/* ── Navbar ────────────────────────────────────────────────── */}
      <nav className="fixed top-0 w-full z-50 px-6 py-0 border-b border-slate-100 bg-white/90 backdrop-blur-xl shadow-sm">
        <div className="max-w-7xl mx-auto flex justify-between items-center h-16">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center text-white text-xs font-black shadow-md shadow-teal-200">
              BX
            </div>
            <span className="text-xl font-black bg-clip-text text-transparent bg-gradient-to-r from-teal-600 to-emerald-600">
              VmBillX
            </span>
          </div>
          <div className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-500">
            <a href="#features" className="hover:text-teal-600 transition-colors">Features</a>
            <a href="#industries" className="hover:text-teal-600 transition-colors">Industries</a>
            <a href="#faq" className="hover:text-teal-600 transition-colors">FAQ</a>
            <a href="https://www.vmonehub.com" className="hover:text-teal-600 transition-colors">VMOneHub</a>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/auth/login">
              <Button variant="fresh" className="text-sm font-semibold">
                Login
              </Button>
            </Link>
            <Link href="/auth/login">
              <Button variant="cosmos" className="text-sm font-semibold px-5">
                Start Free Trial
              </Button>
            </Link>
          </div>
        </div>
      </nav>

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

      {/* ── Footer ──────────────────────────────────────────────── */}
      <footer className="py-14 px-6 bg-slate-900 text-slate-400">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-start gap-10 mb-10">
            <div className="max-w-xs">
              <div className="flex items-center gap-2.5 mb-4">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-400 to-emerald-500 flex items-center justify-center text-white text-xs font-black">BX</div>
                <span className="text-white font-black text-lg">VmBillX</span>
              </div>
              <p className="text-sm leading-relaxed">
                India&apos;s fastest GST billing software. Built for small businesses that want to move fast and stay compliant.
              </p>
              <p className="text-xs mt-4 text-slate-500">A product of <a href="https://www.vmonehub.com" className="text-teal-400 hover:text-teal-300">VMOneHub</a></p>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-8 text-sm">
              <div>
                <p className="text-white font-bold mb-3">Product</p>
                <ul className="space-y-2">
                  <li><a href="#features" className="hover:text-teal-400 transition-colors">Features</a></li>
                  <li><a href="#industries" className="hover:text-teal-400 transition-colors">Industries</a></li>
                  <li><a href="#faq" className="hover:text-teal-400 transition-colors">FAQ</a></li>
                </ul>
              </div>
              <div>
                <p className="text-white font-bold mb-3">Account</p>
                <ul className="space-y-2">
                  <li><Link href="/auth/login" className="hover:text-teal-400 transition-colors">Login</Link></li>
                  <li><Link href="/auth/login" className="hover:text-teal-400 transition-colors">Free Trial</Link></li>
                </ul>
              </div>
              <div>
                <p className="text-white font-bold mb-3">Platform</p>
                <ul className="space-y-2">
                  <li><a href="https://www.vmonehub.com" className="hover:text-teal-400 transition-colors">VMOneHub</a></li>
                  <a href="https://www.vmonehub.com/about" className="hover:text-teal-400 transition-colors">About</a>
                  <li><a href="https://www.vmonehub.com/contact" className="hover:text-teal-400 transition-colors">Contact</a></li>
                </ul>
              </div>
            </div>
          </div>
          <div className="border-t border-slate-800 pt-6 flex flex-col md:flex-row justify-between items-center gap-4 text-xs">
            <p>© {new Date().getFullYear()} VmBillX · VMOneHub. All rights reserved.</p>
            <p>Built for Bharat 🇮🇳</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
