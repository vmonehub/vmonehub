type MonitoringProvider = 'none' | 'sentry';

type MonitoringContext = {
  tags?: Record<string, string>;
  extra?: Record<string, unknown>;
};

class MonitoringService {
  private provider: MonitoringProvider = 'none';
  private sentry: any = null;
  private initialized = false;

  private async dynamicImport(moduleName: string): Promise<any> {
    return import(moduleName);
  }

  async init(): Promise<void> {
    if (this.initialized) return;

    const provider =
      (process.env.MONITORING_PROVIDER || 'none').toLowerCase() === 'sentry'
        ? 'sentry'
        : 'none';
    this.provider = provider;

    if (this.provider === 'sentry') {
      try {
        const sentryModule = await this.dynamicImport('@sentry/node');
        const dsn = process.env.SENTRY_DSN;
        sentryModule.init({
          dsn,
          enabled: Boolean(dsn),
          environment: process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV,
          release: process.env.SENTRY_RELEASE,
          tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE || 0),
        });
        this.sentry = sentryModule;
      } catch (error) {
        this.provider = 'none';

        console.warn(
          '[Monitoring] Sentry init skipped (package missing or init failed).',
          error,
        );
      }
    }

    this.initialized = true;
  }

  captureException(error: unknown, context?: MonitoringContext): void {
    if (this.provider !== 'sentry' || !this.sentry) return;
    try {
      this.sentry.withScope((scope: any) => {
        if (context?.tags) {
          Object.entries(context.tags).forEach(([key, value]) =>
            scope.setTag(key, value),
          );
        }
        if (context?.extra) {
          Object.entries(context.extra).forEach(([key, value]) =>
            scope.setExtra(key, value),
          );
        }
        this.sentry.captureException(error);
      });
    } catch {
      // no-op
    }
  }

  captureMessage(message: string, context?: MonitoringContext): void {
    if (this.provider !== 'sentry' || !this.sentry) return;
    try {
      this.sentry.withScope((scope: any) => {
        if (context?.tags) {
          Object.entries(context.tags).forEach(([key, value]) =>
            scope.setTag(key, value),
          );
        }
        if (context?.extra) {
          Object.entries(context.extra).forEach(([key, value]) =>
            scope.setExtra(key, value),
          );
        }
        this.sentry.captureMessage(message);
      });
    } catch {
      // no-op
    }
  }

  async close(): Promise<void> {
    if (this.provider !== 'sentry' || !this.sentry) return;
    try {
      await this.sentry.close(2000);
    } catch {
      // no-op
    }
  }
}

export const monitoringService = new MonitoringService();
