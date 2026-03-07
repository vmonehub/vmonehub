import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'About VMOneHub',
  description:
    'VMOneHub is a premium Indian SaaS ecosystem built for modern businesses. Learn about our vision, platform architecture, and the products powering thousands of businesses.',
};

const milestones = [
  { year: '2024', title: 'The Vision', body: 'VMOneHub was conceived with a clear goal — build a unified SaaS ecosystem for Indian SMBs that rivals global platforms like Zoho, but stays deeply rooted in local business needs.' },
  { year: '2025', title: 'Architecture Built', body: 'We designed and built our multi-tenant platform infrastructure: single sign-on, subdomain isolation, role-based access, and mobile-first API architecture.' },
  { year: '2026', title: 'VM BillX Goes Live', body: 'Our flagship GST billing product, VM BillX, launched publicly — helping thousands of Indian businesses invoice faster, track inventory, and stay compliant.' },
  { year: 'Next', title: 'Ecosystem Expansion', body: 'Fleet management, task automation, HR payroll, CRM, and more — a complete suite of apps built on the same identity and tenancy backbone.' },
];

const values = [
  {
    icon: '🇮🇳',
    title: 'Built for Bharat',
    body: 'Every product is designed from the ground up for Indian businesses — GST compliance, local language support, and workflows that match how India actually works.',
  },
  {
    icon: '⚡',
    title: 'Speed Obsessed',
    body: 'We believe great software should feel instant. From sub-second invoice generation to real-time inventory updates, speed is a feature, not an afterthought.',
  },
  {
    icon: '🔒',
    title: 'Security First',
    body: 'Enterprise-grade data encryption, role-based permissions, and isolated tenant environments — your business data is always protected and completely yours.',
  },
  {
    icon: '🎯',
    title: 'Simplicity at Core',
    body: 'We strip away complexity. Our interfaces are clean, our APIs are predictable, and our onboarding takes minutes — not days.',
  },
  {
    icon: '📱',
    title: 'Mobile Native',
    body: 'Indian business owners work on the go. Every VM product ships with a mobile companion — same data, same controls, optimised for touch.',
  },
  {
    icon: '🤝',
    title: 'Partner Ecosystem',
    body: 'We partner with CAs, resellers, and business consultants to extend our reach. Your trusted advisor can manage your VMOneHub account on your behalf.',
  },
];

const stats = [
  { value: '14+', label: 'Products in Ecosystem' },
  { value: '1', label: 'Product Live Now' },
  { value: '₹0', label: 'Setup Cost' },
  { value: '100%', label: 'GST Compliant' },
];

export default function AboutPage() {
  return (
    <>
      {/* ── Page Hero ─────────────────────────────────────────────── */}
      <section className="hero-panel">
        <div className="hero-glow-1" aria-hidden="true" />
        <div className="hero-glow-2" aria-hidden="true" />
        <div className="hero-content">
          <div className="hero-badge">
            <span className="hero-badge-dot" aria-hidden="true" />
            Our Story
          </div>
          <h1>
            Built in India.<br />
            <span className="highlight">For Indian Business.</span>
          </h1>
          <p className="hero-summary">
            VMOneHub is a growing SaaS ecosystem designed to give Indian businesses access to
            world-class tools — without world-class complexity or price tags.
            One identity, one platform, infinite possibilities.
          </p>
          <div className="hero-actions">
            <Link href="/contact" className="btn btn-primary" id="about-contact-cta">
              Talk to Us
            </Link>
            <a href="https://billx.vmonehub.com" className="btn btn-secondary" id="about-open-billx">
              Try VM BillX Free
            </a>
          </div>
        </div>
        <div className="hero-stats" aria-label="Key numbers">
          {stats.map((s) => (
            <div className="stat-card" key={s.label}>
              <div className="stat-value">{s.value}</div>
              <div className="stat-label">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Mission ──────────────────────────────────────────────────── */}
      <section className="section-block">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '2.5rem',
            alignItems: 'center',
          }}
        >
          <div>
            <span className="eyebrow-label">Our Mission</span>
            <h2 style={{ margin: '0.5rem 0 1rem', fontSize: 'clamp(1.4rem, 3vw, 2rem)', fontWeight: 900, letterSpacing: '-0.5px', lineHeight: 1.15 }}>
              Making powerful business software accessible to every Indian SMB
            </h2>
            <p style={{ margin: '0 0 1rem', color: 'var(--text-muted)', lineHeight: 1.75, fontSize: '0.95rem' }}>
              Millions of Indian businesses still run on spreadsheets, manual ledgers, and
              disconnected tools. We believe every business — from a street-side shop to a
              multi-city enterprise — deserves the same technology edge.
            </p>
            <p style={{ margin: '0', color: 'var(--text-muted)', lineHeight: 1.75, fontSize: '0.95rem' }}>
              VMOneHub brings together best-in-class billing, fleet tracking, HR, CRM, and
              more — all connected through a single identity and tenant model. No juggling
              multiple vendors or logins. Just tools that work, together.
            </p>
          </div>

          <div
            style={{
              background: 'linear-gradient(135deg, var(--brand-soft) 0%, rgba(20,184,166,0.05) 100%)',
              border: '1px solid var(--surface-border)',
              borderRadius: '1.5rem',
              padding: '2rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.25rem',
            }}
          >
            {[
              { pct: '85%', label: 'Indian SMBs lack integrated business software' },
              { pct: '97%', label: 'On-time payments with automated invoice reminders' },
              { pct: '8s', label: 'Average time to generate a GST invoice in VM BillX' },
              { pct: '2.8×', label: 'Faster stock rotation with real-time inventory' },
            ].map(({ pct, label }) => (
              <div key={label}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 600 }}>{label}</span>
                  <span style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--brand-deep)' }}>{pct}</span>
                </div>
                <div style={{ height: '6px', borderRadius: '999px', background: 'rgba(13,148,136,0.12)', overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      borderRadius: '999px',
                      background: 'linear-gradient(90deg, var(--brand), var(--brand-vivid))',
                      width: typeof pct === 'string' && pct.endsWith('%') ? pct : '80%',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Values ────────────────────────────────────────────────── */}
      <section className="section-block">
        <div className="section-head">
          <div className="section-eyebrow">
            <span className="eyebrow-label">What We Stand For</span>
            <h2>Our Principles</h2>
          </div>
        </div>
        <div className="features-grid">
          {values.map((v) => (
            <article className="feature-card" key={v.title}>
              <div className="feature-icon" aria-hidden="true">{v.icon}</div>
              <h3>{v.title}</h3>
              <p>{v.body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ── Platform Architecture ──────────────────────────────────── */}
      <section className="section-block">
        <div className="section-head">
          <div className="section-eyebrow">
            <span className="eyebrow-label">How It Works</span>
            <h2>One Platform. Many Products.</h2>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem' }}>
          {[
            {
              step: '01',
              title: 'Root Domain Discovery',
              body: 'Visit www.vmonehub.com to explore every product in the ecosystem and understand what each one does for your business.',
              icon: '🌐',
            },
            {
              step: '02',
              title: 'Single Sign-On',
              body: 'Create one VM account. Use it to access every product — VM BillX, VM FleetX, VM HrX — with the same secure login.',
              icon: '🔑',
            },
            {
              step: '03',
              title: 'Subdomain Product Access',
              body: 'Each product lives on its own clean subdomain (e.g. billx.vmonehub.com), giving isolated, fast, purpose-built app experiences.',
              icon: '🚀',
            },
          ].map((item) => (
            <div
              key={item.step}
              style={{
                background: 'var(--surface-strong)',
                border: '1px solid var(--surface-border)',
                borderRadius: '1.1rem',
                padding: '1.5rem',
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  top: '1rem',
                  right: '1.25rem',
                  fontSize: '3rem',
                  fontWeight: 900,
                  color: 'rgba(13,148,136,0.06)',
                  lineHeight: 1,
                  userSelect: 'none',
                }}
              >
                {item.step}
              </div>
              <div className="feature-icon" aria-hidden="true">{item.icon}</div>
              <h3 style={{ margin: '0 0 0.5rem', fontWeight: 800 }}>{item.title}</h3>
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.875rem', lineHeight: 1.65 }}>{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Journey Timeline ───────────────────────────────────────── */}
      <section className="section-block">
        <div className="section-head">
          <div className="section-eyebrow">
            <span className="eyebrow-label">Our Journey</span>
            <h2>Building in the Open</h2>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0', position: 'relative' }}>
          {milestones.map((m, i) => (
            <div
              key={m.year}
              style={{
                display: 'grid',
                gridTemplateColumns: '6rem 1px 1fr',
                gap: '0 1.5rem',
                paddingBottom: i < milestones.length - 1 ? '2rem' : 0,
              }}
            >
              {/* Year */}
              <div style={{ textAlign: 'right', paddingTop: '0.1rem' }}>
                <span
                  style={{
                    display: 'inline-block',
                    padding: '0.3rem 0.65rem',
                    borderRadius: '999px',
                    background: 'var(--brand-soft)',
                    color: 'var(--brand-deep)',
                    fontSize: '0.78rem',
                    fontWeight: 800,
                    letterSpacing: '0.03em',
                    border: '1px solid rgba(13,148,136,0.2)',
                  }}
                >
                  {m.year}
                </span>
              </div>

              {/* Line + dot */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div
                  style={{
                    width: '10px',
                    height: '10px',
                    borderRadius: '50%',
                    background: 'var(--brand)',
                    flexShrink: 0,
                    marginTop: '0.35rem',
                    boxShadow: '0 0 0 3px var(--brand-soft)',
                  }}
                />
                {i < milestones.length - 1 && (
                  <div
                    style={{
                      flex: 1,
                      width: '2px',
                      background: 'linear-gradient(180deg, var(--brand) 0%, var(--surface-border) 100%)',
                      marginTop: '0.4rem',
                    }}
                  />
                )}
              </div>

              {/* Content */}
              <div style={{ paddingBottom: '0.5rem' }}>
                <h3 style={{ margin: '0 0 0.4rem', fontWeight: 800, fontSize: '1rem' }}>{m.title}</h3>
                <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.875rem', lineHeight: 1.65 }}>{m.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── CTA ───────────────────────────────────────────────────── */}
      <section className="cta-section">
        <div className="cta-content">
          <h2>Be part of the VMOneHub ecosystem</h2>
          <p>
            Start with VM BillX today — India's fastest GST billing platform.
            No setup cost. No long-term contract. Cancel anytime.
          </p>
          <div className="cta-actions">
            <a href="https://billx.vmonehub.com" className="btn btn-white" id="about-cta-billx">
              Start Free with BillX
            </a>
            <Link href="/contact" className="btn btn-outline-white" id="about-cta-contact">
              Request a Demo
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
