'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PortalModal } from '@/components/ui/PortalModal';
import { Button } from '@/components/ui/Button';
import {
    appNotify,
    AppAlertOptions,
    AppConfirmOptions,
    AppDialogIntent,
    AppPromptOptions,
    AppToastType,
    registerAppDialogBridge,
} from '@/lib/appDialog';

type DialogRequest =
    | {
        id: number;
        kind: 'confirm';
        message: string;
        options?: AppConfirmOptions;
        resolve: (value: boolean) => void;
    }
    | {
        id: number;
        kind: 'prompt';
        message: string;
        defaultValue: string;
        options?: AppPromptOptions;
        resolve: (value: string | null) => void;
    };

type ToastItem = {
    id: number;
    message: string;
    type: AppToastType;
};

const TOAST_DURATION_MS = 2600;

export function AppDialogProvider({ children }: { children: React.ReactNode }) {
    const dialogIdRef = useRef(1);
    const toastIdRef = useRef(1);
    const dialogQueueRef = useRef<DialogRequest[]>([]);
    const [dialogQueue, setDialogQueue] = useState<DialogRequest[]>([]);
    const [promptValue, setPromptValue] = useState('');
    const [toasts, setToasts] = useState<ToastItem[]>([]);

    const activeDialog = dialogQueue.length > 0 ? dialogQueue[0] : null;

    useEffect(() => {
        dialogQueueRef.current = dialogQueue;
    }, [dialogQueue]);

    const removeToast = useCallback((id: number) => {
        setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, []);

    const notify = useCallback(
        (message: string, type: AppToastType = 'info') => {
            if (!message) return;
            const toastId = toastIdRef.current++;
            setToasts((prev) => [...prev, { id: toastId, message, type }]);
            window.setTimeout(() => removeToast(toastId), TOAST_DURATION_MS);
        },
        [removeToast],
    );

    const queueDialog = useCallback((request: DialogRequest) => {
        setDialogQueue((prev) => [...prev, request]);
    }, []);

    const confirm = useCallback(
        (message: string, options?: AppConfirmOptions) =>
            new Promise<boolean>((resolve) => {
                const id = dialogIdRef.current++;
                queueDialog({ id, kind: 'confirm', message, options, resolve });
            }),
        [queueDialog],
    );

    const prompt = useCallback(
        (message: string, defaultValue = '', options?: AppPromptOptions) =>
            new Promise<string | null>((resolve) => {
                const id = dialogIdRef.current++;
                queueDialog({ id, kind: 'prompt', message, defaultValue, options, resolve });
            }),
        [queueDialog],
    );

    const alert = useCallback(
        async (message: string, options?: AppAlertOptions) => {
            notify(message, options?.type || 'info');
        },
        [notify],
    );

    const settleActiveDialog = useCallback(
        (value: boolean | string | null) => {
            setDialogQueue((prev) => {
                if (prev.length === 0) return prev;
                const [current, ...rest] = prev;
                if (current.kind === 'confirm') {
                    current.resolve(Boolean(value));
                } else {
                    current.resolve(typeof value === 'string' ? value : null);
                }
                return rest;
            });
        },
        [],
    );

    const closeActiveDialog = useCallback(() => {
        settleActiveDialog(activeDialog?.kind === 'confirm' ? false : null);
    }, [activeDialog?.kind, settleActiveDialog]);

    useEffect(() => {
        if (activeDialog?.kind === 'prompt') {
            setPromptValue(activeDialog.defaultValue || '');
        }
    }, [activeDialog]);

    useEffect(() => {
        const originalAlert = window.alert.bind(window);
        window.alert = ((message?: unknown) => {
            const normalized = String(message ?? '').trim();
            if (!normalized) return;
            notify(normalized, 'info');
        }) as typeof window.alert;

        return () => {
            window.alert = originalAlert;
        };
    }, [notify]);

    useEffect(() => {
        registerAppDialogBridge({
            alert,
            confirm,
            prompt,
            notify,
        });

        return () => {
            registerAppDialogBridge(null);
        };
    }, [alert, confirm, prompt, notify]);

    useEffect(() => {
        return () => {
            dialogQueueRef.current.forEach((request) => {
                if (request.kind === 'confirm') {
                    request.resolve(false);
                } else {
                    request.resolve(null);
                }
            });
        };
    }, []);

    const dialogTitle =
        activeDialog?.kind === 'confirm'
            ? activeDialog.options?.title || 'Please Confirm'
            : activeDialog?.kind === 'prompt'
                ? activeDialog.options?.title || 'Input Required'
                : '';

    const dialogIntent: AppDialogIntent =
        activeDialog?.kind === 'confirm'
            ? activeDialog.options?.intent || 'default'
            : activeDialog?.kind === 'prompt'
                ? activeDialog.options?.intent || 'default'
                : 'default';

    const confirmLabel =
        activeDialog?.kind === 'confirm'
            ? activeDialog.options?.confirmLabel || 'Confirm'
            : activeDialog?.kind === 'prompt'
                ? activeDialog.options?.confirmLabel || 'Submit'
                : 'Confirm';

    const cancelLabel =
        activeDialog?.kind === 'confirm'
            ? activeDialog.options?.cancelLabel || 'Cancel'
            : activeDialog?.kind === 'prompt'
                ? activeDialog.options?.cancelLabel || 'Cancel'
                : 'Cancel';

    const promptRequired = activeDialog?.kind === 'prompt' ? Boolean(activeDialog.options?.required) : false;
    const promptCanSubmit = !promptRequired || promptValue.trim().length > 0;

    const toastClassByType: Record<AppToastType, string> = useMemo(
        () => ({
            success: 'bg-emerald-50 border-emerald-200 text-emerald-700',
            error: 'bg-red-50 border-red-200 text-red-700',
            info: 'bg-blue-50 border-blue-200 text-blue-700',
        }),
        [],
    );

    return (
        <>
            {children}

            <PortalModal isOpen={!!activeDialog} onClose={closeActiveDialog}>
                <div className="p-6 md:p-7">
                    <h3 className="text-lg font-bold text-[var(--text-primary)]">{dialogTitle}</h3>
                    <p className="mt-2 text-sm whitespace-pre-wrap text-[var(--text-secondary)]">
                        {activeDialog?.message || ''}
                    </p>

                    {activeDialog?.kind === 'prompt' && (
                        <>
                            {activeDialog.options?.options ? (
                                <select
                                    value={promptValue}
                                    onChange={(event) => setPromptValue(event.target.value)}
                                    className="mt-4 w-full px-3 py-2 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-lg text-sm text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--primary)]"
                                    autoFocus
                                >
                                    {activeDialog.options.options.map((option, index) => {
                                        const label = typeof option === 'string' ? option : option.label;
                                        const value = typeof option === 'string' ? option : option.value;
                                        return (
                                            <option key={index} value={value}>
                                                {label}
                                            </option>
                                        );
                                    })}
                                </select>
                            ) : (
                                <input
                                    type="text"
                                    value={promptValue}
                                    onChange={(event) => setPromptValue(event.target.value)}
                                    placeholder={activeDialog.options?.placeholder || 'Enter value'}
                                    onKeyDown={(event) => {
                                        if (event.key === 'Enter' && promptCanSubmit) {
                                            settleActiveDialog(promptValue);
                                        }
                                    }}
                                    className="mt-4 w-full px-3 py-2 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-lg text-sm text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--primary)]"
                                    autoFocus
                                />
                            )}
                        </>
                    )}

                    <div className="mt-6 flex justify-end gap-2">
                        <Button variant="ghost" onClick={closeActiveDialog}>
                            {cancelLabel}
                        </Button>
                        <Button
                            variant={dialogIntent === 'danger' ? 'danger' : 'cosmos'}
                            onClick={() => {
                                if (activeDialog?.kind === 'prompt') {
                                    settleActiveDialog(promptValue);
                                    return;
                                }
                                settleActiveDialog(true);
                            }}
                            disabled={activeDialog?.kind === 'prompt' ? !promptCanSubmit : false}
                        >
                            {confirmLabel}
                        </Button>
                    </div>
                </div>
            </PortalModal>

            <div className="fixed top-20 right-4 z-[11000] flex flex-col gap-2">
                {toasts.map((toast) => (
                    <div
                        key={toast.id}
                        className={`min-w-[280px] max-w-[420px] rounded-lg border px-4 py-3 text-sm shadow-xl ${toastClassByType[toast.type]}`}
                        role="status"
                        aria-live="polite"
                    >
                        <div className="flex items-start gap-3">
                            <p className="flex-1 whitespace-pre-wrap">{toast.message}</p>
                            <button
                                type="button"
                                onClick={() => removeToast(toast.id)}
                                className="text-xs font-semibold opacity-70 hover:opacity-100"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </>
    );
}

export function useAppNotify() {
    return useCallback((message: string, type: AppToastType = 'info') => {
        appNotify(message, type);
    }, []);
}
