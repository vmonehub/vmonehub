import type { Metadata } from 'next';
import { ProductCatalog } from '@/components/ProductCatalog';
import { sortByLaunch, vmProducts } from '@/lib/products';

export const metadata: Metadata = {
  title: 'Products',
  description:
    'Browse the complete VMOneHub product suite with launch dates, status, and subdomain access.',
};

export default function ProductsPage() {
  return (
    <>
      <section className="page-intro">
        <p className="hero-eyebrow">Product Directory</p>
        <h1>All VM SaaS Apps in One Catalog</h1>
        <p className="hero-summary">
          Filter by status, sort by launch sequence, and open live or upcoming product routes.
        </p>
      </section>

      <ProductCatalog products={sortByLaunch(vmProducts)} />
    </>
  );
}
