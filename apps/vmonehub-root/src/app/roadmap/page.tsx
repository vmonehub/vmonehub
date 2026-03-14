import type { Metadata } from 'next';
import {
  domainBase,
  launchLabel,
  productUrl,
  sortByLaunch,
  statusLabel,
  vmProducts,
} from '@/lib/products';

export const metadata: Metadata = {
  title: 'Roadmap',
  description:
    'Track VMOneHub launch roadmap from 2026 to 2027, led by VM BillX with GST invoice generation in 8 seconds.',
};

export default function RoadmapPage() {
  const sortedProducts = sortByLaunch(vmProducts);

  return (
    <>
      <section className="page-intro">
        <p className="hero-eyebrow">Launch Plan</p>
        <h1>VMOneHub Product Roadmap</h1>
        <p style={{ margin: '0.8rem 0 0', color: 'var(--text-muted)', fontSize: 'clamp(0.94rem, 1.5vw, 1.06rem)', lineHeight: 1.7 }}>
          Monthly launch sequence for all current and upcoming apps in the VM ecosystem, beginning with
          VM BillX and its GST invoice-in-8-seconds experience.
        </p>
      </section>

      <section className="section-block">
        <div className="timeline-list">
          {sortedProducts.map((product) => (
            <article className="timeline-item" key={product.key}>
              <p className="timeline-date">{launchLabel(product)}</p>
              <p className="timeline-text">
                <strong>{product.name}</strong> - {product.category} - {statusLabel(product.status)}
              </p>
              <a href={productUrl(product.subdomain)} className="inline-link">
                {product.subdomain}.{domainBase}
              </a>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
