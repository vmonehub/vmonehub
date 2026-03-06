'use client';

import { useMemo, useState } from 'react';
import { ProductCard } from '@/components/ProductCard';
import { VmProduct, sortByLaunch } from '@/lib/products';

type StatusFilter = 'ALL' | 'LIVE' | 'PLANNED';
type SortMode = 'EARLIEST' | 'LATEST' | 'NAME';

type ProductCatalogProps = {
  products: VmProduct[];
};

export function ProductCatalog({ products }: ProductCatalogProps) {
  const [status, setStatus] = useState<StatusFilter>('ALL');
  const [sortMode, setSortMode] = useState<SortMode>('EARLIEST');

  const visibleProducts = useMemo(() => {
    let list = [...products];

    if (status !== 'ALL') {
      list = list.filter((product) => product.status === status);
    }

    if (sortMode === 'NAME') {
      list.sort((a, b) => a.name.localeCompare(b.name));
      return list;
    }

    const sorted = sortByLaunch(list);
    if (sortMode === 'LATEST') {
      sorted.reverse();
    }

    return sorted;
  }, [products, sortMode, status]);

  return (
    <section>
      <div className="catalog-controls" aria-label="Product Filters">
        <div className="control-group">
          <button
            className={`filter-btn ${status === 'ALL' ? 'filter-btn-active' : ''}`}
            type="button"
            onClick={() => setStatus('ALL')}
          >
            All
          </button>
          <button
            className={`filter-btn ${status === 'LIVE' ? 'filter-btn-active' : ''}`}
            type="button"
            onClick={() => setStatus('LIVE')}
          >
            Live
          </button>
          <button
            className={`filter-btn ${status === 'PLANNED' ? 'filter-btn-active' : ''}`}
            type="button"
            onClick={() => setStatus('PLANNED')}
          >
            Planned
          </button>
        </div>

        <label className="sort-label" htmlFor="product-sort">
          Sort
          <select
            id="product-sort"
            className="sort-select"
            value={sortMode}
            onChange={(event) => setSortMode(event.target.value as SortMode)}
          >
            <option value="EARLIEST">Launch: Earliest</option>
            <option value="LATEST">Launch: Latest</option>
            <option value="NAME">Name: A-Z</option>
          </select>
        </label>
      </div>

      <div className="product-grid">
        {visibleProducts.map((product) => (
          <ProductCard key={product.key} product={product} />
        ))}
      </div>
    </section>
  );
}
