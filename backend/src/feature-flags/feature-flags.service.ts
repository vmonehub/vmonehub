/**
 * feature-flags.service.ts
 * Redis-backed runtime feature flag service.
 *
 * Flag resolution priority (highest → lowest):
 *   1. Tenant-level override (per-tenant flag)
 *   2. Plan-level flag (from subscription plan)
 *   3. Global flag (platform-wide default)
 *   4. Code-level default
 *
 * Architecture Phase 1 — Security & Stability Foundation
 */

import { Injectable, Logger, Inject } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';

export interface FeatureFlag {
  key: string;
  enabled: boolean;
  /** Optional: only enabled for specific tenant IDs */
  tenantAllowlist?: string[];
  /** Optional: roll out to a percentage of tenants (0–100) */
  rolloutPercent?: number;
  /** Optional: flag description for admin UI */
  description?: string;
}

const FLAG_CACHE_TTL_MS = 60_000; // 1 minute
const GLOBAL_FLAG_PREFIX = 'ff:global:';
const TENANT_FLAG_PREFIX = 'ff:tenant:';

// Hard-coded platform defaults (override via Redis for live changes)
const DEFAULT_FLAGS: Record<string, boolean> = {
  'billing.einvoice': true,
  'billing.ewaybill': true,
  'billing.bulk-import': false,
  'inventory.batch-expiry': false,
  'inventory.godowns': false,
  'taskx.sprints': true,
  'taskx.time-tracking': true,
  'taskx.custom-fields': false,
  'platform.webhooks': false,
  'platform.api-keys': false,
  'platform.ai-features': false,
};

@Injectable()
export class FeatureFlagsService {
  private readonly logger = new Logger(FeatureFlagsService.name);

  constructor(@Inject(CACHE_MANAGER) private readonly cacheManager: Cache) {}

  /**
   * Check if a feature is enabled globally or for a specific tenant.
   */
  async isEnabled(
    flagKey: string,
    context?: { tenantId?: string | null },
  ): Promise<boolean> {
    try {
      // 1. Check tenant-level override if tenantId provided
      if (context?.tenantId) {
        const tenantFlag = await this.getTenantFlag(flagKey, context.tenantId);
        if (tenantFlag !== null) {
          return tenantFlag;
        }
      }

      // 2. Check global flag in cache/store
      const globalFlag = await this.getGlobalFlag(flagKey);
      if (globalFlag !== null) {
        return globalFlag;
      }

      // 3. Fall back to code-level default
      return DEFAULT_FLAGS[flagKey] ?? false;
    } catch (error) {
      this.logger.warn(
        `FeatureFlag error for "${flagKey}": ${(error as Error).message} — using default`,
      );
      return DEFAULT_FLAGS[flagKey] ?? false;
    }
  }

  /**
   * Set a global platform-wide feature flag.
   */
  async setGlobalFlag(flagKey: string, enabled: boolean): Promise<void> {
    await this.cacheManager.set(
      `${GLOBAL_FLAG_PREFIX}${flagKey}`,
      enabled ? '1' : '0',
      FLAG_CACHE_TTL_MS,
    );
    this.logger.log(`Global flag "${flagKey}" set to ${enabled}`);
  }

  /**
   * Set a tenant-specific feature flag override.
   */
  async setTenantFlag(
    flagKey: string,
    tenantId: string,
    enabled: boolean,
  ): Promise<void> {
    await this.cacheManager.set(
      `${TENANT_FLAG_PREFIX}${tenantId}:${flagKey}`,
      enabled ? '1' : '0',
      FLAG_CACHE_TTL_MS,
    );
    this.logger.log(
      `Tenant flag "${flagKey}" for tenant ${tenantId} set to ${enabled}`,
    );
  }

  /**
   * Get all default flags (for admin UI display).
   */
  getDefaultFlags(): Record<string, boolean> {
    return { ...DEFAULT_FLAGS };
  }

  private async getGlobalFlag(flagKey: string): Promise<boolean | null> {
    const cached = await this.cacheManager.get<string>(
      `${GLOBAL_FLAG_PREFIX}${flagKey}`,
    );
    if (cached === undefined || cached === null) return null;
    return cached === '1';
  }

  private async getTenantFlag(
    flagKey: string,
    tenantId: string,
  ): Promise<boolean | null> {
    const cached = await this.cacheManager.get<string>(
      `${TENANT_FLAG_PREFIX}${tenantId}:${flagKey}`,
    );
    if (cached === undefined || cached === null) return null;
    return cached === '1';
  }
}
