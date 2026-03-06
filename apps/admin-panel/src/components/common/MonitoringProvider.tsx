'use client';

import React, { useEffect } from 'react';
import { captureClientException, initClientMonitoring } from '@/lib/monitoring/client';

type Props = {
    children: React.ReactNode;
};

class GlobalErrorBoundary extends React.Component<Props, { hasError: boolean }> {
    constructor(props: Props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError(): { hasError: boolean } {
        return { hasError: true };
    }

    componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
        captureClientException(error, {
            tags: { layer: 'react', type: 'error_boundary' },
            extra: { componentStack: errorInfo.componentStack },
        });
    }

    render(): React.ReactNode {
        // Keep existing UX; only report error, do not replace the app UI globally.
        return this.props.children;
    }
}

export function MonitoringProvider({ children }: Props) {
    useEffect(() => {
        void initClientMonitoring();

        const onError = (event: ErrorEvent) => {
            captureClientException(event.error || event.message, {
                tags: { layer: 'window', type: 'error' },
                extra: {
                    filename: event.filename,
                    lineno: event.lineno,
                    colno: event.colno,
                },
            });
        };

        const onUnhandledRejection = (event: PromiseRejectionEvent) => {
            captureClientException(event.reason, {
                tags: { layer: 'window', type: 'unhandledrejection' },
            });
        };

        window.addEventListener('error', onError);
        window.addEventListener('unhandledrejection', onUnhandledRejection);

        return () => {
            window.removeEventListener('error', onError);
            window.removeEventListener('unhandledrejection', onUnhandledRejection);
        };
    }, []);

    return <GlobalErrorBoundary>{children}</GlobalErrorBoundary>;
}

