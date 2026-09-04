/**
 * app-logger.ts
 * Structured Pino-based JSON logger for NestJS.
 * Replaces all console.log calls with properly levelled, structured output.
 *
 * Architecture Phase 1 — Security & Stability Foundation
 */

import { Logger } from 'nestjs-pino';

export { Logger as AppLogger };

/**
 * Pino options for LoggerModule.forRoot()
 */
export const pinoHttpOptions = {
  pinoHttp: {
    level:
      process.env.LOG_LEVEL ||
      (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
    transport:
      process.env.NODE_ENV !== 'production'
        ? {
            target: 'pino-pretty',
            options: {
              colorize: true,
              singleLine: false,
              translateTime: 'SYS:standard',
              ignore: 'pid,hostname',
            },
          }
        : undefined,
    serializers: {
      req(req: any) {
        return {
          id: req.id,
          method: req.method,
          url: req.url,
          // Never log Authorization headers
          headers: {
            'content-type': req.headers['content-type'],
            'x-tenant-id': req.headers['x-tenant-id'],
            'x-request-id': req.headers['x-request-id'],
          },
        };
      },
      res(res: any) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
    // Redact sensitive fields from all log output
    redact: {
      paths: [
        'req.headers.authorization',
        'req.body.password',
        'req.body.currentPassword',
        'req.body.newPassword',
        'req.body.passwordHash',
        '*.passwordHash',
        '*.resetPasswordToken',
        '*.apiKeySecret',
        '*.signingSecret',
      ],
      censor: '[REDACTED]',
    },
    genReqId: (req: any) => {
      return (
        req.headers['x-request-id'] ||
        `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      );
    },
    customLogLevel: (_req: any, res: any, err: any) => {
      if (err || res.statusCode >= 500) return 'error';
      if (res.statusCode >= 400) return 'warn';
      return 'info';
    },
  },
};
