import { AsyncLocalStorage } from 'async_hooks';

const systemContextStorage = new AsyncLocalStorage<boolean>();

export class SystemContext {
  /**
   * Runs the provided function in a privileged SYSTEM context.
   * This explicitly bypasses the Prisma Tenant Isolation fail-safe.
   * 
   * WARNING: Only use this for legitimate platform-level background jobs
   * or cross-tenant aggregations. Every bypass should be documented.
   */
  static run<T>(fn: () => Promise<T> | T): Promise<T> | T {
    return systemContextStorage.run(true, fn);
  }

  /**
   * Returns true if the current execution is within a SYSTEM context.
   */
  static isActive(): boolean {
    return systemContextStorage.getStore() === true;
  }
}
