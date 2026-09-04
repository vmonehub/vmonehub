/**
 * throttle-by-user.guard.ts
 * Per-user rate limiting guard using the authenticated user's ID.
 * Falls back to IP-based throttling for unauthenticated routes.
 *
 * Architecture Phase 1 — Security & Stability Foundation
 */

import { Injectable, ExecutionContext } from '@nestjs/common';
import { ThrottlerGuard, ThrottlerException } from '@nestjs/throttler';

@Injectable()
export class ThrottleByUserGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    // Use authenticated user ID as the throttle key (most accurate)
    const userId = req?.user?.id || req?.user?.userId;
    if (userId) {
      return `user:${String(userId)}`;
    }
    // Fall back to IP for unauthenticated endpoints (login, register)
    return `ip:${req.ip || req.connection?.remoteAddress || 'unknown'}`;
  }

  protected async throwThrottlingException(
    context: ExecutionContext,
    _throttlerLimitDetail: any,
  ): Promise<void> {
    throw new ThrottlerException(
      'Too many requests. Please slow down and try again shortly.',
    );
  }
}
