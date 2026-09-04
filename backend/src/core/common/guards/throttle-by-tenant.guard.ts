/**
 * throttle-by-tenant.guard.ts
 * Per-tenant rate limiting guard — for tenant-context endpoints.
 * Prevents one tenant from impacting others even when sharing the same user.
 *
 * Architecture Phase 1 — Security & Stability Foundation
 */

import { Injectable, ExecutionContext } from '@nestjs/common';
import { ThrottlerGuard, ThrottlerException } from '@nestjs/throttler';

@Injectable()
export class ThrottleByTenantGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    // Use tenantId from authenticated JWT context
    const tenantId = req?.user?.tenantId;
    if (tenantId) {
      return `tenant:${String(tenantId)}`;
    }
    // Fall back to user-level
    const userId = req?.user?.id || req?.user?.userId;
    if (userId) {
      return `user:${String(userId)}`;
    }
    return `ip:${req.ip || 'unknown'}`;
  }

  protected async throwThrottlingException(
    context: ExecutionContext,
    _throttlerLimitDetail: any,
  ): Promise<void> {
    throw new ThrottlerException(
      'Your organisation has exceeded the API rate limit. Please try again in a moment.',
    );
  }
}
