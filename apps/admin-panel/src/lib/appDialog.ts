export type AppDialogIntent = 'default' | 'danger';
export type AppToastType = 'success' | 'error' | 'info' | 'warning';

export interface AppConfirmOptions {
    title?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    intent?: AppDialogIntent;
}

export interface AppPromptOptions {
    title?: string;
    placeholder?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    required?: boolean;
    intent?: AppDialogIntent;
    options?: Array<{ label: string; value: string } | string>;
}

export interface AppAlertOptions {
    type?: AppToastType;
}

interface AppDialogBridge {
    alert: (message: string, options?: AppAlertOptions) => Promise<void>;
    confirm: (message: string, options?: AppConfirmOptions) => Promise<boolean>;
    prompt: (
        message: string,
        defaultValue?: string,
        options?: AppPromptOptions,
    ) => Promise<string | null>;
    notify: (message: string, type?: AppToastType) => void;
}

let bridge: AppDialogBridge | null = null;

export const registerAppDialogBridge = (nextBridge: AppDialogBridge | null) => {
    bridge = nextBridge;
};

export async function appAlert(message: string, options?: AppAlertOptions): Promise<void> {
    if (bridge) {
        await bridge.alert(message, options);
        return;
    }
    if (typeof window !== 'undefined') {
        window.alert(message);
    }
}

export async function appConfirm(
    message: string,
    options?: AppConfirmOptions,
): Promise<boolean> {
    if (bridge) {
        return bridge.confirm(message, options);
    }
    if (typeof window !== 'undefined') {
        return window.confirm(message);
    }
    return false;
}

export async function appPrompt(
    message: string,
    defaultValue = '',
    options?: AppPromptOptions,
): Promise<string | null> {
    if (bridge) {
        return bridge.prompt(message, defaultValue, options);
    }
    if (typeof window !== 'undefined') {
        return window.prompt(message, defaultValue);
    }
    return null;
}

export function appNotify(message: string, type: AppToastType = 'info'): void {
    if (bridge) {
        bridge.notify(message, type);
        return;
    }
    if (typeof window !== 'undefined') {
        window.alert(message);
    }
}
