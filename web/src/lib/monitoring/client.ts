type MonitoringProvider = 'none' | 'sentry';

type MonitoringContext = {
    tags?: Record<string, string>;
    extra?: Record<string, unknown>;
};

let initialized = false;

export async function initClientMonitoring(): Promise<void> {
    if (initialized) return;
    // Monitoring disabled - Sentry not installed
    initialized = true;
}

export function captureClientException(error: unknown, context?: MonitoringContext): void {
    // No-op - monitoring disabled
    console.error('[Monitoring]', error, context);
}

export function captureClientMessage(message: string, context?: MonitoringContext): void {
    // No-op - monitoring disabled
    console.log('[Monitoring]', message, context);
}
