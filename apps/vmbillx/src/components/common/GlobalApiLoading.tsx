'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { captureClientException } from '@/lib/monitoring/client';

const SHOW_DELAY_MS = 320;
const HIDE_DELAY_MS = 220;

type LoaderMode = 'all' | 'mutations';
type Connectivity = 'online' | 'offline';

function isNetworkFetchError(error: unknown): boolean {
    if (error instanceof TypeError) return true;
    const message = (error as { message?: string } | undefined)?.message?.toLowerCase() || '';
    // Specifically ignore AbortError messages if they leak through as generic errors
    if (message.includes('aborted') || message.includes('cancelling')) return false;
    return (
        message.includes('failed to fetch') ||
        message.includes('networkerror') ||
        message.includes('load failed')
    );
}

function getHeaderValue(headers: HeadersInit | undefined, key: string): string | null {
    if (!headers) return null;
    if (headers instanceof Headers) return headers.get(key);
    if (Array.isArray(headers)) {
        const match = headers.find(([k]) => k.toLowerCase() === key.toLowerCase());
        return match?.[1] ?? null;
    }
    const obj = headers as Record<string, string>;
    const foundKey = Object.keys(obj).find((k) => k.toLowerCase() === key.toLowerCase());
    return foundKey ? obj[foundKey] : null;
}

function shouldTrackRequest(
    input: RequestInfo | URL,
    init: RequestInit | undefined,
    apiOrigin: string,
    mode: LoaderMode
): boolean {
    const requestUrl =
        typeof input === 'string'
            ? input
            : input instanceof URL
                ? input.toString()
                : input.url;

    const requestMethod =
        (init?.method ||
            (typeof input !== 'string' && !(input instanceof URL) && input.method) ||
            'GET')
            .toUpperCase();

    const forceLoader = getHeaderValue(init?.headers, 'x-global-loader') === 'force';
    const disableLoader = getHeaderValue(init?.headers, 'x-global-loader') === 'off';
    if (disableLoader) return false;

    let isApi = false;
    try {
        const parsed = new URL(requestUrl, window.location.origin);
        if (apiOrigin.startsWith('/')) {
            const normalizedBase = apiOrigin.endsWith('/')
                ? apiOrigin.slice(0, -1)
                : apiOrigin;
            isApi =
                parsed.origin === window.location.origin &&
                (parsed.pathname === normalizedBase ||
                    parsed.pathname.startsWith(`${normalizedBase}/`));
        } else {
            isApi = parsed.origin === apiOrigin;
        }
    } catch {
        isApi = false;
    }

    if (!isApi) return false;
    if (forceLoader) return true;
    if (mode === 'all') return true;
    return !['GET', 'HEAD', 'OPTIONS'].includes(requestMethod);
}

export function GlobalApiLoading({ children }: { children: React.ReactNode }) {
    const apiOrigin = useMemo(() => {
        const raw = process.env.NEXT_PUBLIC_API_URL || '/api';
        try {
            return new URL(raw).origin;
        } catch {
            return '/api';
        }
    }, []);
    const loaderMode: LoaderMode =
        (process.env.NEXT_PUBLIC_GLOBAL_LOADER_MODE || 'mutations').toLowerCase() === 'all'
            ? 'all'
            : 'mutations';
    const apiOriginRef = useRef(apiOrigin);
    const loaderModeRef = useRef(loaderMode);
    apiOriginRef.current = apiOrigin;
    loaderModeRef.current = loaderMode;

    const inFlightRef = useRef(0);
    const [activeRequests, setActiveRequests] = useState(0);
    const [visible, setVisible] = useState(false);
    const [connectivity, setConnectivity] = useState<Connectivity>('online');
    const connectivityRef = useRef<Connectivity>('online');
    const showTimerRef = useRef<number | null>(null);
    const hideTimerRef = useRef<number | null>(null);
    const probeTimerRef = useRef<number | null>(null);
    const nativeFetchRef = useRef<typeof window.fetch | null>(null);

    const markOffline = () => {
        connectivityRef.current = 'offline';
        setConnectivity('offline');
        if (typeof window !== 'undefined') {
            window.dispatchEvent(
                new CustomEvent('app:network-offline', {
                    detail: {
                        message:
                            'Internet is not available or server is unreachable. Please check your connection.',
                    },
                })
            );
        }
    };
    const markOnline = () => {
        connectivityRef.current = 'online';
        setConnectivity('online');
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('app:network-online'));
        }
    };

    useEffect(() => {
        if (typeof window === 'undefined') return;

        const originalFetch = window.fetch.bind(window);
        nativeFetchRef.current = originalFetch;
        window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
            const shouldTrack = shouldTrackRequest(
                input,
                init,
                apiOriginRef.current,
                loaderModeRef.current
            );
            if (!shouldTrack) return originalFetch(input, init);

            inFlightRef.current += 1;
            setActiveRequests(inFlightRef.current);

            try {
                const response = await originalFetch(input, init);
                if (connectivityRef.current === 'offline') {
                    markOnline();
                }
                return response;
            } catch (error) {
                // Ignore intentional aborts (e.g. navigation or component unmount)
                if (error instanceof DOMException && error.name === 'AbortError') {
                    throw error;
                }

                if (isNetworkFetchError(error)) {
                    markOffline();
                }
                captureClientException(error, {
                    tags: { layer: 'network', type: 'fetch_error' },
                    extra: {
                        url:
                            typeof input === 'string'
                                ? input
                                : input instanceof URL
                                    ? input.toString()
                                    : input.url,
                        method: init?.method || 'GET',
                    },
                });
                throw error;
            } finally {
                inFlightRef.current = Math.max(0, inFlightRef.current - 1);
                setActiveRequests(inFlightRef.current);
            }
        };

        return () => {
            window.fetch = originalFetch;
            nativeFetchRef.current = null;
        };
    }, []);

    useEffect(() => {
        if (typeof window === 'undefined') return;

        const runProbe = async () => {
            if (!nativeFetchRef.current) return;
            if (document.visibilityState === 'hidden') return;

            const controller = new AbortController();
            const timeoutId = window.setTimeout(() => controller.abort(), 4000);

            try {
                await nativeFetchRef.current(`${apiOriginRef.current}/`, {
                    method: 'GET',
                    cache: 'no-store',
                    signal: controller.signal,
                });
                markOnline();
            } catch (error) {
                // Only mark offline if it's NOT an abort
                if (error instanceof DOMException && error.name === 'AbortError') {
                    return;
                }
                markOffline();
            } finally {
                window.clearTimeout(timeoutId);
            }
        };

        const handleOnline = () => {
            void runProbe();
        };
        const handleOffline = () => markOffline();

        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        probeTimerRef.current = window.setInterval(() => {
            void runProbe();
        }, 20000);

        if (!navigator.onLine) {
            markOffline();
        } else {
            // Initial probe - added small delay to avoid racing with navigation mount
            setTimeout(() => {
                void runProbe();
            }, 500);
        }

        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
            if (probeTimerRef.current) window.clearInterval(probeTimerRef.current);
        };
    }, []);

    useEffect(() => {
        if (activeRequests > 0) {
            if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
            if (!visible && !showTimerRef.current) {
                showTimerRef.current = window.setTimeout(() => {
                    setVisible(true);
                    showTimerRef.current = null;
                }, SHOW_DELAY_MS);
            }
            return;
        }

        if (showTimerRef.current) {
            window.clearTimeout(showTimerRef.current);
            showTimerRef.current = null;
        }
        if (visible && !hideTimerRef.current) {
            hideTimerRef.current = window.setTimeout(() => {
                setVisible(false);
                hideTimerRef.current = null;
            }, HIDE_DELAY_MS);
        }
    }, [activeRequests, visible]);

    useEffect(() => {
        return () => {
            if (showTimerRef.current) window.clearTimeout(showTimerRef.current);
            if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
        };
    }, []);

    return (
        <>
            {children}
            {visible && (
                <div className="pointer-events-none fixed inset-x-0 top-0 z-[100]">
                    <div className="h-1 w-full overflow-hidden bg-transparent">
                        <div className="h-full w-1/3 animate-[api-loading_1.15s_ease-in-out_infinite] rounded-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-blue-500" />
                    </div>
                </div>
            )}
        </>
    );
}
