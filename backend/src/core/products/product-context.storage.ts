import { AsyncLocalStorage } from 'async_hooks';

/**
 * product-context.storage.ts
 *
 * AsyncLocalStorage-based storage for the per-request resolved product context.
 * This is the canonical source of truth for the productCode/productId within a request.
 *
 * The ProductContextGuard populates this store after verifying product entitlement.
 * Downstream services can read from it via ProductContextStorage.get().
 *
 * This pattern mirrors TenantContextStorage (Phase 7B-2), maintaining a consistent
 * per-request context propagation model across all authorization layers.
 */

export interface ProductContext {
  /** Normalized uppercase product code (e.g. "VMBILLX"). */
  productCode: string;
  /** DB Product.id — the stable UUID for use in Prisma queries. */
  productId: string;
  /** Whether the product is active on the platform. */
  isActive: boolean;
}

const productContextStorage = new AsyncLocalStorage<ProductContext>();

export class ProductContextStorage {
  /**
   * Runs a function within a specific product context.
   * Called by ProductContextGuard after entitlement is verified.
   */
  static run<T>(context: ProductContext, fn: () => T): T {
    return productContextStorage.run(context, fn);
  }

  /**
   * Returns the current resolved product context, or null if not in a
   * product-scoped request.
   */
  static get(): ProductContext | null {
    return productContextStorage.getStore() ?? null;
  }

  /**
   * Returns the verified productCode for the current request, or null.
   */
  static getProductCode(): string | null {
    return productContextStorage.getStore()?.productCode ?? null;
  }

  /**
   * Returns the verified productId for the current request, or null.
   */
  static getProductId(): string | null {
    return productContextStorage.getStore()?.productId ?? null;
  }
}
