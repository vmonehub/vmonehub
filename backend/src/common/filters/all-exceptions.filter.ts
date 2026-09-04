import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import * as fs from 'fs';
import * as path from 'path';
import { monitoringService } from '../monitoring/monitoring.service';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  constructor(private readonly httpAdapterHost: HttpAdapterHost) {}

  private isDatabaseConnectivityError(exception: unknown): boolean {
    const message = String((exception as any)?.message || '').toLowerCase();
    return (
      message.includes('p1001') ||
      message.includes("can't reach database server") ||
      message.includes("can't reach database server") ||
      message.includes('connection refused') ||
      message.includes('timeout')
    );
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    // In certain situations `httpAdapter` might not be available in the
    // constructor method, thus we should resolve it here.
    const { httpAdapter } = this.httpAdapterHost;

    const ctx = host.switchToHttp();
    const request = ctx.getRequest();
    const isProduction =
      (process.env.NODE_ENV || '').toLowerCase() === 'production';

    let httpStatus =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const isDbConnectivityError =
      !(exception instanceof HttpException) &&
      this.isDatabaseConnectivityError(exception);
    if (isDbConnectivityError) {
      httpStatus = HttpStatus.SERVICE_UNAVAILABLE;
    }

    // Determine the message:
    // - HttpExceptions (400-499): safe to forward their message — they are application-level errors.
    // - 500+ / DB errors: NEVER forward raw message in production (may contain SQL/stack info).
    const rawMessage = (exception as any)?.message || 'Internal server error';
    let clientMessage: string;

    if (exception instanceof HttpException) {
      const res = exception.getResponse();
      clientMessage =
        typeof res === 'string' ? res : (res as any)?.message || rawMessage;
    } else if (isDbConnectivityError) {
      clientMessage =
        'Service temporarily unavailable. Please try again in a moment.';
    } else {
      // 5xx — never expose internal details to the client.
      clientMessage = isProduction
        ? 'An unexpected error occurred. Please contact support if this persists.'
        : rawMessage;
    }

    const responseBody = {
      statusCode: httpStatus,
      timestamp: new Date().toISOString(),
      // Omit `path` from client response in production to prevent URL enumeration.
      ...(isProduction ? {} : { path: httpAdapter.getRequestUrl(request) }),
      message: clientMessage,
    };

    // Full details go to the server log only.
    if (httpStatus >= HttpStatus.INTERNAL_SERVER_ERROR) {
      const logPath = httpAdapter.getRequestUrl(request);
      const logMessage = `\n[${new Date().toISOString()}] ${httpStatus} ERROR at ${logPath}\nMessage: ${rawMessage}\nStack: ${(exception as any).stack}\n`;

      this.logger.error(logMessage);

      try {
        const filePath = path.join(process.cwd(), 'backend-error.log');
        fs.appendFileSync(filePath, logMessage);
      } catch (e) {
        console.error('Failed to write to error log file', e);
      }
    }

    // Forward server-side exceptions to monitoring provider.
    if (httpStatus >= HttpStatus.INTERNAL_SERVER_ERROR) {
      monitoringService.captureException(exception, {
        tags: {
          layer: 'http',
          method: request?.method || 'UNKNOWN',
          statusCode: String(httpStatus),
        },
        extra: {
          path: httpAdapter.getRequestUrl(request),
          message: rawMessage,
          tenantId: request?.user?.tenantId,
          userId: request?.user?.sub || request?.user?.id,
        },
      });
    }

    httpAdapter.reply(ctx.getResponse(), responseBody, httpStatus);
  }
}
