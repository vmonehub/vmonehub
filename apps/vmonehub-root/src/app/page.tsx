import type { Metadata } from 'next';
import Link from 'next/link';
import { vmProducts, productUrl, domainBase } from '@/lib/products';

export const metadata: Metadata = {
  title: 'VMOneHub | Premium SaaS Ecosystem',
  description:
    'VMOneHub is your gateway to powerful SaaS solutions built for modern businesses. Start with VM BillX — GST billing made effortless.',
};

const liveProduct = vmProducts.find((p) => p.status === 'LIVE')!;

const features = [
  {
    icon: '⚡',
    title: 'Lightning Fast',
    description: 'Purpose-built apps that load instantly and scale with your business without compromise.',
  },
  {
    icon: '🔐',
    title: 'Unified Identity',
    description: 'One secure login works across every VM product — web, mobile, and beyond.',
  },
  {
    icon: '🏢',
    title: 'Multi-Tenant Ready',
    description: 'Enterprise-grade multi-tenant architecture with role-based access and product-level control.',
  },
  {
    icon: '📱',
    title: 'Mobile First',
    description: 'Native mobile apps alongside web, giving your team flexibility wherever they work.',
  },
  {
    icon: '🌐',
    title: 'Subdomain Access',
    description: 'Each product lives on its own dedicated subdomain for clean isolation and fast performance.',
  },
  {
    icon: '🛡️',
    title: 'Built for India',
    description: 'GST-ready, compliance-aware, and designed for the way Indian businesses actually operate.',
  },
];

export default function HomePage() {
  return (
    <>
      {/* ── Hero ─────────────────────────────────────────────────── */}
      <section className="hero-panel">
        <div className="hero-glow-1" aria-hidden="true" />
        <div className="hero-glow-2" aria-hidden="true" />

        <div className="hero-content">
          <div className="hero-badge">
            <span className="hero-badge-dot" aria-hidden="true" />
            Now Live · VM BillX
          </div>

          <h1>
            One Platform.<br />
            <span className="highlight">Every Business Tool.</span>
          </h1>

          <p className="hero-summary">
            VMOneHub is a premium SaaS ecosystem powering modern businesses across billing,
            fleet, HR, CRM, and beyond — all under one unified identity.
          </p>

          <div className="hero-actions">
            <a href={productUrl('billx')} className="btn btn-primary" id="hero-open-billx">
              Open VM BillX
            </a>
            <Link href="/contact" className="btn btn-secondary" id="hero-contact">
              Get in Touch
            </Link>
          </div>
        </div>

        <div className="hero-stats" aria-label="Quick stats">
          <div className="stat-card">
            <div className="stat-value">14+</div>
            <div className="stat-label">Products Planned</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">1</div>
            <div className="stat-label">Live Now</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">∞</div>
            <div className="stat-label">Possibilities</div>
          </div>
        </div>
      </section>

      {/* ── Live Product Spotlight ────────────────────────────────── */}
      <section className="section-block">
        <div className="section-head">
          <div className="section-eyebrow">
            <span className="eyebrow-label">🚀 Available Now</span>
            <h2>Start with VM BillX</h2>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '1.5rem',
            alignItems: 'center',
          }}
        >
          <div>
            <p style={{ margin: '0 0 1rem', color: 'var(--text-muted)', lineHeight: 1.7, fontSize: '0.95rem' }}>
              VM BillX is our flagship GST billing and invoicing platform built specifically for growing
              Indian businesses. Generate professional invoices, manage GST returns, and get paid faster —
              all from your browser or mobile.
            </p>
            <ul
              style={{
                margin: '0 0 1.5rem',
                paddingLeft: '1.2rem',
                color: 'var(--text-muted)',
                fontSize: '0.9rem',
                lineHeight: 2,
              }}
            >
              <li>GST-compliant invoicing in seconds</li>
              <li>Multi-tenant business management</li>
              <li>Mobile-ready on iOS &amp; Android</li>
              <li>Instant PDF generation &amp; sharing</li>
            </ul>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <a
                href={productUrl('billx')}
                className="btn btn-primary"
                id="billx-open-app"
              >
                Open BillX App ↗
              </a>
              <Link href="/contact" className="btn btn-secondary" id="billx-learn-more">
                Learn More
              </Link>
            </div>
          </div>

          <div
            style={{
              background: 'linear-gradient(135deg, var(--brand-soft) 0%, rgba(20, 184, 166, 0.06) 100%)',
              border: '1px solid var(--surface-border)',
              borderRadius: '1.25rem',
              padding: '2rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div
                style={{
                  width: '3rem',
                  height: '3rem',
                  borderRadius: '0.85rem',
                  background: 'linear-gradient(135deg, var(--brand) 0%, var(--brand-vivid) 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.4rem',
                  flexShrink: 0,
                  boxShadow: '0 8px 24px var(--brand-glow)',
                }}
              >
                🧾
              </div>
              <div>
                <p style={{ margin: 0, fontWeight: 800, fontSize: '1.1rem' }}>VM BillX</p>
                <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--brand)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>GST Billing Platform</p>
              </div>
              <span className="status-pill status-live" style={{ marginLeft: 'auto' }}>● Live</span>
            </div>
            {[
              { label: 'Domain', value: `billx.${domainBase}` },
              { label: 'Platform', value: 'Web + Mobile' },
              { label: 'Compliance', value: 'GST Ready' },
            ].map((row) => (
              <div
                key={row.label}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '0.6rem 0',
                  borderBottom: '1px solid var(--surface-border)',
                  fontSize: '0.85rem',
                }}
              >
                <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>{row.label}</span>
                <code style={{ background: 'rgba(13,148,136,0.08)', border: '1px solid var(--surface-border)', borderRadius: '0.4rem', padding: '0.15rem 0.4rem', fontSize: '0.8rem', color: 'var(--brand-deep)' }}>
                  {row.value}
                </code>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Features ─────────────────────────────────────────────── */}
      <section className="section-block">
        <div className="section-head">
          <div className="section-eyebrow">
            <span className="eyebrow-label">Built Different</span>
            <h2>Why VMOneHub?</h2>
          </div>
        </div>

        <div className="features-grid">
          {features.map((f) => (
            <article className="feature-card" key={f.title}>
              <div className="feature-icon" aria-hidden="true">{f.icon}</div>
              <h3>{f.title}</h3>
              <p>{f.description}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ── Trust Bar ────────────────────────────────────────────── */}
      <div className="trust-bar">
        <span className="trust-bar-label">Trusted by businesses across India</span>
        <div className="trust-items">
          <div className="trust-item">
            <span className="trust-item-value">GST</span>
            <span className="trust-item-label">Compliant</span>
          </div>
          <div className="trust-item">
            <span className="trust-item-value">100%</span>
            <span className="trust-item-label">Uptime SLA</span>
          </div>
          <div className="trust-item">
            <span className="trust-item-value">5★</span>
            <span className="trust-item-label">User Rating</span>
          </div>
          <div className="trust-item">
            <span className="trust-item-value">₹0</span>
            <span className="trust-item-label">Setup Cost</span>
          </div>
        </div>
      </div>

      {/* ── CTA ──────────────────────────────────────────────────── */}
      <section className="cta-section">
        <div className="cta-content">
          <h2>Ready to simplify your business?</h2>
          <p>
            Start with VM BillX today — no setup fee, no complexity.
            Just powerful GST billing that gets out of your way.
          </p>
          <div className="cta-actions">
            <a href={productUrl('billx')} className="btn btn-white" id="cta-open-billx">
              Get Started Free
            </a>
            <Link href="/contact" className="btn btn-outline-white" id="cta-contact">
              Contact Us
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
