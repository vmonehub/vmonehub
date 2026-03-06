import type { Metadata } from 'next';
import Link from 'next/link';
import { ProductCard } from '@/components/ProductCard';
import { domainBase, launchLabel, productUrl, sortByLaunch, vmProducts } from '@/lib/products';

export const metadata: Metadata = {
  title: 'Home',
  description:
    'Root entry point for VMOneHub. Explore VM products and move to each product app by subdomain.',
};

export default function HomePage() {
  const sortedProducts = sortByLaunch(vmProducts);
  const spotlight = sortedProducts.slice(0, 6);

  return (
    <>
      <section className="hero-panel">
        <p className="hero-eyebrow">Premium Product Ecosystem</p>
        <h1>One Root Website. Every VM App. Separate Subdomain Access.</h1>
        <p className="hero-summary">
          Start at <strong>www.{domainBase}</strong> and open each product using dedicated
          subdomains like <strong>billx.{domainBase}</strong>.
        </p>
        <div className="hero-actions">
          <a href={productUrl('billx')} className="btn btn-primary">
            Open VM BillX
          </a>
          <Link href="/products" className="btn btn-secondary">
            View All Products
          </Link>
          <Link href="/contact" className="btn btn-secondary">
            Join Waitlist
          </Link>
        </div>
      </section>

      <section className="section-block">
        <div className="section-head">
          <h2>Product Suite Spotlight</h2>
          <Link href="/products" className="inline-link">
            View full directory
          </Link>
        </div>

        <div className="product-grid">
          {spotlight.map((product) => (
            <ProductCard key={product.key} product={product} />
          ))}
        </div>
      </section>

      <section className="section-block">
        <div className="section-head">
          <h2>Launch Timeline</h2>
          <Link href="/roadmap" className="inline-link">
            Open roadmap
          </Link>
        </div>

        <div className="timeline-list">
          {sortedProducts.map((product) => (
            <article className="timeline-item" key={`${product.key}-timeline`}>
              <p className="timeline-date">{launchLabel(product)}</p>
              <p className="timeline-text">
                <strong>{product.name}</strong> - {product.category} - {product.subdomain}.{domainBase}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="section-block why-grid">
        <article className="why-card">
          <h3>Unified Entry</h3>
          <p>One domain for discovery and separate domains for each SaaS product experience.</p>
        </article>

        <article className="why-card">
          <h3>Global Identity</h3>
          <p>Single login model across web and mobile apps through central identity service.</p>
        </article>

        <article className="why-card">
          <h3>Tenant Ready</h3>
          <p>Multi-tenant architecture with role-driven access and product-level enablement.</p>
        </article>
      </section>
    </>
  );
}
