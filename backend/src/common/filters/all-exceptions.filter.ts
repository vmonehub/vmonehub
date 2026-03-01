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
      message.includes('can\'t reach database server') ||
      message.includes('connection refused') ||
      message.includes('timeout')
    );
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    // In certain situations `httpAdapter` might not be available in the
    // constructor method, thus we should resolve it here.
    const { httpAdapter } = this.httpAdapterHost;

    const ctx = host.switchToHttp();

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

    const message = isDbConnectivityError
      ? 'Internet is not available or database server is unreachable. Please try again.'
      : (exception as any).message || 'Internal server error';

    const responseBody = {
      statusCode: httpStatus,
      timestamp: new Date().toISOString(),
      path: httpAdapter.getRequestUrl(ctx.getRequest()),
      message,
    };

    // Log to file if 500
    if (httpStatus === HttpStatus.INTERNAL_SERVER_ERROR) {
      const logMessage = `\n[${new Date().toISOString()}] 500 ERROR at ${responseBody.path}\nMessage: ${responseBody.message}\nStack: ${(exception as any).stack}\n`;

      // Log to console
      this.logger.error(logMessage);

      // Append to file
      try {
        const logPath = path.join(process.cwd(), 'backend-error.log');
        fs.appendFileSync(logPath, logMessage);
      } catch (e) {
        console.error('Failed to write to error log file', e);
      }
    }

    // Forward server-side exceptions to monitoring provider.
    if (httpStatus >= HttpStatus.INTERNAL_SERVER_ERROR) {
      const request = ctx.getRequest();
      monitoringService.captureException(exception, {
        tags: {
          layer: 'http',
          method: request?.method || 'UNKNOWN',
          statusCode: String(httpStatus),
        },
        extra: {
          path: responseBody.path,
          message: responseBody.message,
          tenantId: request?.user?.tenantId,
          userId: request?.user?.sub || request?.user?.id,
        },
      });
    }

    httpAdapter.reply(ctx.getResponse(), responseBody, httpStatus);
  }
}
