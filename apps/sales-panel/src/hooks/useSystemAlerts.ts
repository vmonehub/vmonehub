'use client';

import { useState, useEffect, useCallback, useRef } from 'react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
const POLL_INTERVAL_MS = 30_000;

export type AlertSeverity = 'info' | 'warning' | 'critical';
export type AlertDisplayType = 'banner' | 'popup' | 'both';

export interface SystemAlertItem {
    id: string;
    title: string;
    message: string;
    severity: AlertSeverity;
    displayType: AlertDisplayType;
    forceLogout: boolean;
    countdownMinutes: number | null;
    endTime: string | null;
    hasBeenShown: boolean;
}

export function useSystemAlerts(product = 'vmbillx') {
    const [alerts, setAlerts] = useState<SystemAlertItem[]>([]);
    const [dismissedBanners, setDismissedBanners] = useState<Set<string>>(new Set());
    const [popupShownIds, setPopupShownIds] = useState<Set<string>>(new Set());
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const getToken = () =>
        typeof window !== 'undefined' ? localStorage.getItem('token') || '' : '';

    const fetchAlerts = useCallback(async () => {
        const token = getToken();
        if (!token) return;
        try {
            const res = await fetch(`${API_URL}/system-alerts/active?product=${product}`, {
                headers: { Authorization: `Bearer ${token}` },
                cache: 'no-store',
            });
            if (!res.ok) return;
            const data: SystemAlertItem[] = await res.json();
            if (Array.isArray(data)) setAlerts(data);
        } catch {
            // silent fail
        }
    }, [product]);

    useEffect(() => {
        void fetchAlerts();
        timerRef.current = setInterval(() => void fetchAlerts(), POLL_INTERVAL_MS);
        return () => {
            if (timerRef.current) clearInterval(timerRef.current);
        };
    }, [fetchAlerts]);

    const dismissBanner = (id: string) => {
        setDismissedBanners(prev => new Set([...prev, id]));
    };

    const markPopupShown = async (id: string) => {
        setPopupShownIds(prev => new Set([...prev, id]));
        const token = getToken();
        if (token) {
            await fetch(`${API_URL}/system-alerts/${id}/read`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}` },
            }).catch(() => null);
        }
    };

    // Banner alerts: banner or both, NOT dismissed
    const bannerAlerts = alerts.filter(
        a => (a.displayType === 'banner' || a.displayType === 'both') && !dismissedBanners.has(a.id),
    );

    // Popup alert: first unshown popup for warning/critical
    // Force-logout alerts ALWAYS show (ignore hasBeenShown) so tenants can't miss them.
    const pendingPopup = alerts.find(
        a =>
            (a.displayType === 'popup' || a.displayType === 'both') &&
            (a.severity === 'warning' || a.severity === 'critical') &&
            !popupShownIds.has(a.id) &&
            (a.forceLogout || !a.hasBeenShown), // forceLogout bypasses hasBeenShown
    ) || null;

    return { bannerAlerts, pendingPopup, dismissBanner, markPopupShown };
}
