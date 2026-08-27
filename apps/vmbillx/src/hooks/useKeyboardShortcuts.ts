'use client';

import { useEffect, useCallback, useRef, useId } from 'react';
import { useKeyboardShortcutsContext } from '@/context/KeyboardShortcutsContext';
import type { ShortcutDefinition } from '@/config/keyboardShortcuts';

type KeyboardShortcut = {
    key: string;
    ctrlKey?: boolean;
    shiftKey?: boolean;
    altKey?: boolean;
    metaKey?: boolean;
    callback: () => void;
    description: string;
    ignoreInput?: boolean;
};

function isInputEvent(event: KeyboardEvent): boolean {
    const target = event.target as HTMLElement;
    const tagName = target.tagName.toLowerCase();
    return (
        tagName === 'input' ||
        tagName === 'textarea' ||
        tagName === 'select' ||
        target.isContentEditable ||
        target.getAttribute('role') === 'textbox'
    );
}

export function useKeyboardShortcuts(shortcuts: KeyboardShortcut[], enabled: boolean = true) {
    const componentId = useId();
    const { registerShortcut, unregisterShortcut } = useKeyboardShortcutsContext();
    const shortcutsRef = useRef(shortcuts);
    shortcutsRef.current = shortcuts;

    useEffect(() => {
        if (!enabled) return;

        for (const shortcut of shortcuts) {
            registerShortcut(shortcut.key + (shortcut.ctrlKey ? '-ctrl' : '') + (shortcut.metaKey ? '-meta' : '') + (shortcut.shiftKey ? '-shift' : ''), {
                id: shortcut.key,
                key: shortcut.key,
                ctrlKey: shortcut.ctrlKey,
                metaKey: shortcut.metaKey,
                shiftKey: shortcut.shiftKey,
                altKey: shortcut.altKey,
                callback: shortcut.callback,
                description: shortcut.description,
                category: 'actions',
                ignoreInput: shortcut.ignoreInput,
            }, componentId);
        }

        return () => {
            for (const shortcut of shortcuts) {
                unregisterShortcut(shortcut.key + (shortcut.ctrlKey ? '-ctrl' : '') + (shortcut.metaKey ? '-meta' : '') + (shortcut.shiftKey ? '-shift' : ''), componentId);
            }
        };
    }, [enabled, componentId, registerShortcut, unregisterShortcut]);

    const handleKeyDown = useCallback(
        (event: KeyboardEvent) => {
            if (!enabled) return;

            for (const shortcut of shortcutsRef.current) {
                if (shortcut.ignoreInput && isInputEvent(event)) {
                    continue;
                }

                const ctrlMatch = shortcut.ctrlKey
                    ? event.ctrlKey || event.metaKey
                    : shortcut.ctrlKey === false
                    ? !event.ctrlKey && !event.metaKey
                    : true;
                const metaMatch = shortcut.metaKey
                    ? event.metaKey
                    : shortcut.metaKey === false
                    ? !event.metaKey
                    : true;
                const shiftMatch = shortcut.shiftKey
                    ? event.shiftKey
                    : shortcut.shiftKey === false
                    ? !event.shiftKey
                    : true;
                const altMatch = shortcut.altKey
                    ? event.altKey
                    : shortcut.altKey === false
                    ? !event.altKey
                    : true;
                const keyMatch = event.key.toLowerCase() === shortcut.key.toLowerCase();

                if (ctrlMatch && metaMatch && shiftMatch && altMatch && keyMatch) {
                    event.preventDefault();
                    shortcut.callback();
                    return;
                }
            }
        },
        [enabled]
    );

    useEffect(() => {
        if (!enabled) return;
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [handleKeyDown, enabled]);
}

export const BILLING_SHORTCUTS: KeyboardShortcut[] = [
    {
        key: 's',
        metaKey: true,
        callback: () => {},
        description: 'Save Invoice (⌘S)',
        ignoreInput: true,
    },
    {
        key: 'p',
        metaKey: true,
        callback: () => {},
        description: 'Print Invoice (⌘P)',
        ignoreInput: true,
    },
    {
        key: 'n',
        metaKey: true,
        callback: () => {},
        description: 'New Invoice (⌘N)',
        ignoreInput: true,
    },
    {
        key: 'Escape',
        callback: () => {},
        description: 'Cancel/Close (Esc)',
    },
];

export const LIST_SHORTCUTS: KeyboardShortcut[] = [
    {
        key: 'j',
        callback: () => {},
        description: 'Next Item (j)',
        ignoreInput: true,
    },
    {
        key: 'k',
        callback: () => {},
        description: 'Previous Item (k)',
        ignoreInput: true,
    },
    {
        key: '/',
        callback: () => {},
        description: 'Focus Search (/)',
        ignoreInput: true,
    },
    {
        key: 'Enter',
        callback: () => {},
        description: 'Open Selected (Enter)',
        ignoreInput: true,
    },
];

export const NAVIGATION_SHORTCUTS: KeyboardShortcut[] = [
    {
        key: 'g',
        callback: () => {},
        description: 'Go to... (prefix)',
        ignoreInput: true,
    },
];
