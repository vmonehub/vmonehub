import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { GlassCard } from '@/components/ui/GlassCard';

export default function Home() {
  return (
    <div className="theme-light min-h-[100dvh] flex flex-col flex-1 bg-gradient-to-br from-indigo-50 via-white to-emerald-50 text-slate-800">

      {/* Navbar Overlay */}
      <nav className="fixed top-0 w-full z-50 px-6 py-4 flex justify-between items-center bg-white border-b border-slate-100 shadow-sm">
        <div className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-indigo-600">
          VM BillX
        </div>
        <div className="flex gap-4">
          <Link href="/auth/login">
            <Button variant="fresh">Login</Button>
          </Link>
        </div>
      </nav>

      <main className="pt-32 pb-20 px-6 flex flex-col items-center text-center max-w-7xl mx-auto">

        {/* Hero Section */}
        <div className="animate-fade-in max-w-4xl">
          <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight mb-8">
            The <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-500">Universal</span> Billing Platform for <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 to-teal-500">India</span>
          </h1>
          <p className="text-xl md:text-2xl text-gray-600 mb-12 leading-relaxed">
            Power your retail business with VM BillX. GST compliant billing, inventory management, and instant insights—all in one beautiful glass-panel interface.
          </p>

          <div className="flex flex-col sm:flex-row gap-6 justify-center mb-20">
            <Link href="/auth/login">
              <Button className="text-lg px-8 py-4 h-auto shadow-xl shadow-indigo-200 ring-2 ring-indigo-500 ring-offset-2 hover:ring-offset-4 transition-all duration-300 font-bold tracking-wide transform hover:-translate-y-0.5" variant="cosmos">
                Start Free Trial
              </Button>
            </Link>
            <Link href="#features">
              <Button className="text-lg px-8 py-4 h-auto" variant="outline">
                Learn More
              </Button>
            </Link>
          </div>
        </div>

        {/* Feature Cards */}
        <div id="features" className="grid grid-cols-1 md:grid-cols-3 gap-8 w-full">
          <GlassCard className="text-left h-full">
            <div className="w-12 h-12 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600 mb-6 text-2xl">
              🚀
            </div>
            <h3 className="text-xl font-bold mb-3">Instant Billing</h3>
            <p className="text-gray-600">Create GST-compliant invoices in seconds. Keyboard-first design for high-speed retail environments.</p>
          </GlassCard>

          <GlassCard className="text-left h-full" variant="fresh">
            <div className="w-12 h-12 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-600 mb-6 text-2xl">
              📊
            </div>
            <h3 className="text-xl font-bold mb-3">Real-time Inventory</h3>
            <p className="text-gray-600">Track stock automatically as you sell. Get low-stock alerts and manage multiple warehouses.</p>
          </GlassCard>

          <GlassCard className="text-left h-full">
            <div className="w-12 h-12 rounded-lg bg-indigo-100 flex items-center justify-center text-indigo-600 mb-6 text-2xl">
              📱
            </div>
            <h3 className="text-xl font-bold mb-3">Mobile Companion</h3>
            <p className="text-gray-600">Monitor your shop sales from anywhere with the VM Connect mobile app for owners.</p>
          </GlassCard>

          <GlassCard className="text-left h-full" variant="fresh">
            <div className="w-12 h-12 rounded-lg bg-orange-100 flex items-center justify-center text-orange-600 mb-6 text-2xl">
              🚚
            </div>
            <h3 className="text-xl font-bold mb-3">Supplier Management</h3>
            <p className="text-gray-600">Manage vendors seamlessly. Track purchase orders, payment history, and supply chain performance.</p>
          </GlassCard>

          <GlassCard className="text-left h-full">
            <div className="w-12 h-12 rounded-lg bg-teal-100 flex items-center justify-center text-teal-600 mb-6 text-2xl">
              📈
            </div>
            <h3 className="text-xl font-bold mb-3">Smart Analytics</h3>
            <p className="text-gray-600">Detailed GST reports, profit/loss analysis, and sales trends to help you make data-driven decisions.</p>
          </GlassCard>

          <GlassCard className="text-left h-full" variant="fresh">
            <div className="w-12 h-12 rounded-lg bg-rose-100 flex items-center justify-center text-rose-600 mb-6 text-2xl">
              👥
            </div>
            <h3 className="text-xl font-bold mb-3">Staff Management</h3>
            <p className="text-gray-600">Control user permissions with granular roles. Track staff performance and secure your business data.</p>
          </GlassCard>
        </div>

      </main>

      <footer className="py-12 px-6 bg-slate-50 border-t border-slate-100">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="text-gray-400 text-sm">
            &copy; {new Date().getFullYear()} VM BillX. Built for Bharat.
          </div>
          <div className="flex gap-8 text-sm">
            <Link href="/sales/login" className="text-gray-500 hover:text-blue-600 font-medium transition-colors">
              Partner Portal
            </Link>
            <Link href="/admin/login" className="text-gray-500 hover:text-indigo-600 font-medium transition-colors">
              Admin Console
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
