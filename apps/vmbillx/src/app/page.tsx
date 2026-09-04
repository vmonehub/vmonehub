'use client';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { MarketingNavbar } from '@/components/layout/MarketingNavbar';
import { MarketingFooter } from '@/components/layout/MarketingFooter';

// New Marketing Components
import HeroDashboardMockup from '@/components/marketing/HeroDashboardMockup';
import MarketingEmpowerment from '@/components/marketing/MarketingEmpowerment';
import MarketingTabbedWorkflow from '@/components/marketing/MarketingTabbedWorkflow';
import MarketingFeatureGrid from '@/components/marketing/MarketingFeatureGrid';
import MarketingROIStats from '@/components/marketing/MarketingROIStats';

export default function Home() {
  return (
    <div className="theme-light min-h-[100dvh] flex flex-col bg-white text-slate-900">
      <MarketingNavbar />

      <main className="flex-1">
        {/* ── Cinematic Hero ────────────────────────────────────────── */}
        <section className="relative overflow-hidden bg-slate-900 pt-32 pb-0 sm:pt-40">
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(20,184,166,0.15),transparent_50%)]"></div>
          </div>
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="animate-fade-in z-10 relative text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--primary)]/10 border border-[var(--primary)]/20 text-[var(--primary)] text-xs font-bold uppercase tracking-widest mb-6">
                <span className="w-2 h-2 rounded-full bg-teal-400 animate-pulse inline-block" />
                VmBillX is Now Live
              </div>
              
              <h1 className="text-4xl sm:text-5xl lg:text-7xl font-black text-white leading-[1.1] tracking-tight mb-6">
                The modern engine for <br className="hidden lg:block" />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[var(--primary)] to-[var(--accent)]">
                  Indian business growth
                </span>
              </h1>
              
              <p className="text-lg sm:text-xl text-slate-300 leading-relaxed max-w-2xl mx-auto mb-10">
                A unified cloud platform integrating ultra-fast GST invoicing, real-time inventory, and automated compliance. Built to scale with you.
              </p>

              <div className="flex flex-col sm:flex-row gap-4 justify-center mb-6">
                <Link href="/auth/register">
                  <Button
                    variant="primary"
                    className="text-base px-8 py-4 h-auto font-bold shadow-xl shadow-[var(--primary)]/25 transition-all"
                  >
                    Start Free Trial
                  </Button>
                </Link>
                <Link href="/features">
                  <Button 
                    variant="outline"
                    className="text-base px-8 py-4 h-auto font-semibold bg-white/5 border-white/10 text-white hover:bg-white/10 hover:text-white transition-all"
                  >
                    Explore Features →
                  </Button>
                </Link>
              </div>
            </div>

            {/* Cinematic Hero Mockup */}
            <div className="relative z-20 animate-slide-up" style={{ animationDelay: '0.15s' }}>
              <HeroDashboardMockup />
            </div>
          </div>
        </section>

        {/* ── Built for Scale (Empowerment) ───────────────────────── */}
        <MarketingEmpowerment />

        {/* ── Interactive Tabbed Workflow ─────────────────────────── */}
        <MarketingTabbedWorkflow />

        {/* ── Bento Feature Grid ──────────────────────────────────── */}
        <div id="features">
          <MarketingFeatureGrid />
        </div>

        {/* ── Minimalist ROI Stats Strip ──────────────────────────── */}
        <MarketingROIStats />

        {/* ── Final CTA ───────────────────────────────────────────── */}
        <section className="py-24 px-6 bg-slate-900 relative overflow-hidden">
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute top-0 right-1/4 w-96 h-96 rounded-full bg-[var(--primary)]/20 blur-[100px]" />
          </div>
          <div className="max-w-3xl mx-auto text-center relative z-10">
            <h2 className="text-4xl md:text-5xl font-black tracking-tight text-white mb-5">
              Ready to accelerate<br />your business?
            </h2>
            <p className="text-slate-400 text-lg mb-10 leading-relaxed max-w-xl mx-auto">
              Join thousands of Indian businesses using VmBillX.
              Start today — no setup cost, no complexity.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/auth/register">
                <Button variant="primary" className="text-lg px-10 py-4 h-auto font-bold shadow-xl shadow-[var(--primary)]/25">
                  Get Started Free
                </Button>
              </Link>
              <a href="https://www.vmonehub.com">
                <Button className="text-lg px-8 py-4 h-auto font-semibold bg-white/5 border-white/10 text-white hover:bg-white/10 hover:text-white">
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
