import type { Metadata } from 'next';
import { ProductCatalog } from '@/components/ProductCatalog';
import { sortByLaunch, vmProducts } from '@/lib/products';

export const metadata: Metadata = {
  title: 'Products',
  description:
    'Browse the complete VMOneHub product suite, starting with VM BillX where GST invoices are generated in 8 seconds.',
};

export default function ProductsPage() {
  return (
    <>
      <section className="page-intro">
        <p className="hero-eyebrow">Product Directory</p>
        <h1>All VM SaaS Apps in One Catalog</h1>
        <p style={{ margin: '0.8rem 0 0', color: 'var(--text-muted)', fontSize: 'clamp(0.94rem, 1.5vw, 1.06rem)', lineHeight: 1.7 }}>
          Filter by status, sort by launch sequence, and open live or upcoming product routes. Start with
          VM BillX to generate GST invoices in 8 seconds.
        </p>
      </section>

      <ProductCatalog products={sortByLaunch(vmProducts)} />
    </>
  );
}
