import Link from 'next/link';
import { Button } from '@/components/ui/Button';

export function MarketingNavbar() {
  return (
    <nav className="fixed top-0 w-full z-50 px-6 py-0 border-b border-slate-100 bg-white/90 backdrop-blur-xl shadow-sm">
      <div className="max-w-7xl mx-auto relative flex justify-between items-center h-16">
        <Link href="/" className="flex items-center gap-2.5 z-10 transition-transform hover:scale-[1.02]">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center text-white text-xs font-black shadow-md shadow-teal-200">
            BX
          </div>
          <span className="text-xl font-black bg-clip-text text-transparent bg-gradient-to-r from-teal-600 to-emerald-600">
            VmBillX
          </span>
        </Link>

        <div className="hidden md:flex absolute inset-0 items-center justify-center gap-6 text-sm font-medium text-slate-500 pointer-events-none">
          <div className="flex items-center gap-6 pointer-events-auto">
            <Link href="/features" className="hover:text-teal-600 transition-colors">Features</Link>
            <Link href="/industries" className="hover:text-teal-600 transition-colors">Industries</Link>
            <Link href="/pricing" className="hover:text-teal-600 transition-colors">Pricing</Link>
            <Link href="/faq" className="hover:text-teal-600 transition-colors">FAQ</Link>
          </div>
        </div>

        <div className="flex items-center gap-3 z-10">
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
  );
}
