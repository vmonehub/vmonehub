import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'About',
  description:
    'Learn about VMOneHub platform vision: modular SaaS, global identity, and tenant-first architecture.',
};

export default function AboutPage() {
  return (
    <>
      <section className="page-intro">
        <p className="hero-eyebrow">About VMOneHub</p>
        <h1>Platform Strategy for Multi-App SaaS Growth</h1>
        <p className="hero-summary">
          VMOneHub is designed as a modular SaaS platform where each product can scale independently
          while sharing global auth, billing, and tenant controls.
        </p>
      </section>

      <section className="section-block about-grid">
        <article className="why-card">
          <h3>Root + Subdomain Model</h3>
          <p>
            Root domain (`www.vmonehub.com`) handles discovery, while product subdomains handle app
            experiences and product-specific workflows.
          </p>
        </article>

        <article className="why-card">
          <h3>Global Sign-In</h3>
          <p>
            One identity model supports web and mobile so users can move across products with unified
            session context.
          </p>
        </article>

        <article className="why-card">
          <h3>Tenant-Level Governance</h3>
          <p>
            Tenant admins can manage memberships, roles, and app access across multiple tenant entities
            under one account.
          </p>
        </article>
      </section>
    </>
  );
}
