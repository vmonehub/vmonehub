import type { Metadata } from 'next';
import { ShieldAlert, DownloadCloud, Fingerprint } from 'lucide-react';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Secure Client View',
  description: 'View project deliverables shared securely via VM TaskX.',
  path: '/shared',
  noIndex: true,
});

export default function SharedLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] transition-colors duration-300">
      {/* Sleek top navigation */}
      <header className="h-16 flex items-center justify-between px-6 border-b border-[var(--line)] bg-[var(--sidebar-bg)] backdrop-blur-xl sticky top-0 z-30 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[var(--brand)] to-[var(--brand-strong)] flex items-center justify-center shadow-lg shadow-[var(--brand)]/20">
            <span className="text-white font-bold text-xs">V/</span>
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight">VM TaskX Secure Sharing</h1>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 text-xs font-medium">
            <Fingerprint size={12} />
            Guest Access Valid
          </div>
        </div>
      </header>
      
      {/* Main Content Pane */}
      <main className="max-w-5xl mx-auto p-4 md:p-8">
        <div className="mb-6 flex items-start gap-4 p-4 rounded-xl border border-[var(--line)] bg-[var(--panel-soft)]">
          <div className="p-2 border border-[var(--line)] rounded-lg bg-[var(--panel)]">
            <ShieldAlert size={20} className="text-[var(--brand)]" />
          </div>
          <div>
            <h3 className="text-sm font-semibold max-w-[600px]">Strict Confidentiality Notice</h3>
            <p className="text-xs text-[var(--muted)] mt-1 max-w-[600px]">
              This link constitutes a secure channel for verified external clients (GUEST access level). You are viewing a sandboxed environment showing only explicit project deliverables.
            </p>
          </div>
        </div>
        {children}
      </main>
    </div>
  );
}
