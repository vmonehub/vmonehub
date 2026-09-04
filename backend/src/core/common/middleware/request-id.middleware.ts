/**
 * request-id.middleware.ts
 * Attaches a unique X-Request-ID to every inbound request.
 * Propagates it in the response so clients can correlate requests.
 *
 * Architecture Phase 1 — Security & Stability Foundation
 */

import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const existing = req.headers['x-request-id'];
    const requestId =
      typeof existing === 'string' && existing.trim()
        ? existing.trim()
        : randomUUID();

    // Attach to request for downstream use
    (req as any).requestId = requestId;
    req.headers['x-request-id'] = requestId;

    // Echo back in response for client-side correlation
    res.setHeader('X-Request-ID', requestId);

    next();
  }
}
