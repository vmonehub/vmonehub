import Link from 'next/link';

export function MarketingFooter() {
  return (
    <footer className="py-14 px-6 bg-slate-900 text-slate-400">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-start gap-10 mb-10">
          <div className="max-w-xs">
            <Link href="/" className="flex items-center gap-2.5 mb-4 hover:opacity-90 transition-opacity">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-400 to-emerald-500 flex items-center justify-center text-white text-xs font-black">BX</div>
              <span className="text-white font-black text-lg">VmBillX</span>
            </Link>
            <p className="text-sm leading-relaxed">
              India&apos;s fastest GST billing software. Built for small businesses that want to move fast and stay compliant.
            </p>
            <p className="text-xs mt-4 text-slate-500">
              A product of <a href="https://www.vmonehub.com" className="text-teal-400 hover:text-teal-300">VMOneHub</a>
            </p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-8 text-sm">
            <div>
              <p className="text-white font-bold mb-3">Product</p>
              <ul className="space-y-2">
                <li><Link href="/features" className="hover:text-teal-400 transition-colors">Features</Link></li>
                <li><Link href="/industries" className="hover:text-teal-400 transition-colors">Industries</Link></li>
                <li><Link href="/pricing" className="hover:text-teal-400 transition-colors">Pricing</Link></li>
                <li><Link href="/faq" className="hover:text-teal-400 transition-colors">FAQ</Link></li>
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
              <p className="text-white font-bold mb-3">Company</p>
              <ul className="space-y-2">
                <li><a href="https://www.vmonehub.com" className="hover:text-teal-400 transition-colors">VMOneHub</a></li>
                <li><a href="https://www.vmonehub.com/about" className="hover:text-teal-400 transition-colors">About</a></li>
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
  );
}
