import Link from 'next/link';
import { VmProduct, launchLabel, productUrl, statusClass, statusLabel } from '@/lib/products';

type ProductCardProps = {
  product: VmProduct;
};

export function ProductCard({ product }: ProductCardProps) {
  const planned = product.status === 'PLANNED';

  return (
    <article className="product-card">
      <div className="product-card-head">
        <p className="product-name">{product.name}</p>
        <span className={`status-pill ${statusClass(product.status)}`}>{statusLabel(product.status)}</span>
      </div>

      <p className="product-category">{product.category}</p>
      <p className="product-description">{product.description}</p>

      <div className="product-meta">
        <span>{launchLabel(product)}</span>
        <code>{product.subdomain}</code>
      </div>

      <div className="product-actions">
        {planned ? (
          <Link href={`/contact?product=${product.key}`} className="btn btn-primary" data-event="root_waitlist_cta">
            Notify Me
          </Link>
        ) : (
          <a href={productUrl(product.subdomain)} className="btn btn-primary" data-event="root_open_app_click">
            Open App
          </a>
        )}

        <a
          href={productUrl(product.subdomain)}
          className="btn btn-secondary"
          data-event="root_product_card_click"
        >
          Visit Subdomain
        </a>
      </div>
    </article>
  );
}
