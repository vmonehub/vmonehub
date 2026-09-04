import { AsyncLocalStorage } from 'async_hooks';

/**
 * tenant-context.storage.ts
 *
 * AsyncLocalStorage-based storage for the per-request resolved tenant context.
 * This is the canonical source of truth for the tenantId within a request.
 *
 * The TenantContextGuard populates this store after verifying membership.
 * Downstream services read from it via TenantContextStorage.get().
 *
 * This pattern mirrors the existing SystemContext (system-context.ts) used
 * to bypass the Prisma tenant fail-safe, and is compatible with it.
 */

export interface TenantContext {
  /** The verified, server-authoritative tenant ID for this request. */
  tenantId: string;
  /** The authenticated user's role within this tenant. */
  tenantRole: string;
}

const tenantContextStorage = new AsyncLocalStorage<TenantContext>();

export class TenantContextStorage {
  /**
   * Runs a function within a specific tenant context.
   * Called by TenantContextGuard after membership is verified.
   */
  static run<T>(context: TenantContext, fn: () => T): T {
    return tenantContextStorage.run(context, fn);
  }

  /**
   * Returns the current resolved tenant context, or null if not in a
   * tenant-scoped request.
   */
  static get(): TenantContext | null {
    return tenantContextStorage.getStore() ?? null;
  }

  /**
   * Returns the verified tenantId for the current request, or null.
   */
  static getTenantId(): string | null {
    return tenantContextStorage.getStore()?.tenantId ?? null;
  }
}
