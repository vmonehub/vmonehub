'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { AlertCircle, AlertTriangle, LogOut, X } from 'lucide-react';
import { SystemAlertItem } from '@/hooks/useSystemAlerts';

interface SystemAlertModalProps {
    alert: SystemAlertItem | null;
    onShown: (id: string) => void;
}

export function SystemAlertModal({ alert, onShown }: SystemAlertModalProps) {
    // Keep a local copy of the alert so the modal stays visible even after the
    // parent removes it from `pendingPopup` (which happens right after onShown
    // adds the ID to popupShownIds, causing pendingPopup → null on the same
    // render cycle).
    const [shownAlert, setShownAlert] = useState<SystemAlertItem | null>(null);
    const [visible, setVisible] = useState(false);
    const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
    const handledIdRef = useRef<string | null>(null);

    // Only pick up a new alert when one comes in and we haven't handled it yet.
    useEffect(() => {
        if (!alert) return;
        if (alert.id === handledIdRef.current) return; // already showing this one

        handledIdRef.current = alert.id;
        setShownAlert(alert);
        setVisible(true);
        void onShown(alert.id); // marks it as shown in parent (popupShownIds)

        if (alert.forceLogout && alert.countdownMinutes) {
            setSecondsLeft(alert.countdownMinutes * 60);
        } else {
            setSecondsLeft(null);
        }
    }, [alert?.id]); // eslint-disable-line react-hooks/exhaustive-deps

    const handleForceLogout = useCallback(() => {
        if (typeof window === 'undefined') return;
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        sessionStorage.clear();
        window.location.href = '/auth/login?reason=maintenance';
    }, []);

    // Countdown tick
    useEffect(() => {
        if (secondsLeft === null) return;
        if (secondsLeft <= 0) {
            handleForceLogout();
            return;
        }
        const t = setTimeout(() => setSecondsLeft(s => (s ?? 1) - 1), 1000);
        return () => clearTimeout(t);
    }, [secondsLeft, handleForceLogout]);

    const handleDismiss = () => {
        setVisible(false);
        setShownAlert(null);
        handledIdRef.current = null; // allow same alert to re-show after deactivate+reactivate
    };

    const formatCountdown = (secs: number) => {
        const m = Math.floor(secs / 60).toString().padStart(2, '0');
        const s = (secs % 60).toString().padStart(2, '0');
        return `${m}:${s}`;
    };

    if (!shownAlert || !visible) return null;

    const isCritical = shownAlert.severity === 'critical';
    const hasCountdown = shownAlert.forceLogout && secondsLeft !== null;

    return (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <div
                className={`w-full max-w-md rounded-3xl shadow-2xl border overflow-hidden ${isCritical
                    ? 'bg-[var(--card-bg)] border-red-500/40'
                    : 'bg-[var(--card-bg)] border-amber-500/40'
                    }`}
            >
                {/* Top accent */}
                <div className={`h-1.5 w-full ${isCritical ? 'bg-gradient-to-r from-red-600 to-orange-600' : 'bg-gradient-to-r from-amber-500 to-yellow-500'}`} />

                <div className="p-6">
                    <div className="flex items-start gap-4">
                        <div className={`mt-0.5 p-3 rounded-2xl ${isCritical ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/20 text-amber-400'}`}>
                            {isCritical ? <AlertCircle size={28} /> : <AlertTriangle size={28} />}
                        </div>
                        <div className="flex-1 min-w-0">
                            <h2 className={`text-lg font-black tracking-tight ${isCritical ? 'text-red-400' : 'text-amber-400'}`}>
                                {shownAlert.title}
                            </h2>
                            <p className="text-sm text-[var(--text-secondary)] mt-2 leading-relaxed">
                                {shownAlert.message}
                            </p>
                        </div>
                        {/* Only allow dismiss on non-force-logout alerts */}
                        {!shownAlert.forceLogout && (
                            <button
                                onClick={handleDismiss}
                                className="p-1.5 rounded-xl hover:bg-[var(--glass-bg)] transition-colors shrink-0"
                                aria-label="Dismiss"
                            >
                                <X size={16} className="text-[var(--text-muted)]" />
                            </button>
                        )}
                    </div>

                    {/* Countdown */}
                    {hasCountdown && (
                        <div className="mt-6 p-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-center">
                            <p className="text-xs font-bold text-red-400 uppercase tracking-widest mb-2">
                                Auto-logout in
                            </p>
                            <p className="text-5xl font-black text-red-400 tabular-nums tracking-tight">
                                {formatCountdown(secondsLeft!)}
                            </p>
                            <p className="text-xs text-[var(--text-muted)] mt-2">Please save your work immediately</p>
                        </div>
                    )}

                    {/* For force-logout: show manual logout. For others: dismiss. */}
                    <div className="mt-6 flex gap-3">
                        {shownAlert.forceLogout ? (
                            <button
                                onClick={handleForceLogout}
                                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-700 transition-colors shadow"
                            >
                                <LogOut size={16} />
                                Logout Now
                            </button>
                        ) : (
                            <button
                                onClick={handleDismiss}
                                className="flex-1 py-3 rounded-xl text-sm font-bold text-[var(--text-secondary)] bg-[var(--bg-secondary)] hover:bg-[var(--glass-bg)] transition-colors border border-[var(--card-border)]"
                            >
                                I understand
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
