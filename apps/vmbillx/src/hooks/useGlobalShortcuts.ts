'use client';

import { useEffect, useCallback, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useKeyboardShortcutsContext } from '@/context/KeyboardShortcutsContext';
import { GLOBAL_SHORTCUTS, NAVIGATION_SHORTCUTS } from '@/config/keyboardShortcuts';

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

export function useGlobalShortcuts() {
    const router = useRouter();
    const { openModal, closeModal, isModalOpen, openCommandPalette, isCommandPaletteOpen, closeCommandPalette, setCommandPaletteOpen } = useKeyboardShortcutsContext();
    const [gPrefixActive, setGPrefixActive] = useState(false);
    const gPrefixTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    const handleKeyDown = useCallback(
        (event: KeyboardEvent) => {
            if (isModalOpen && event.key === 'Escape') {
                event.preventDefault();
                closeModal();
                return;
            }

            if (isCommandPaletteOpen && event.key === 'Escape') {
                event.preventDefault();
                closeCommandPalette();
                return;
            }

            if (isInputEvent(event) && !isModalOpen && !isCommandPaletteOpen) {
                return;
            }

            for (const shortcut of GLOBAL_SHORTCUTS) {
                const metaMatch = shortcut.metaKey || shortcut.ctrlKey
                    ? event.metaKey || event.ctrlKey
                    : !event.metaKey && !event.ctrlKey;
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

                if (metaMatch && shiftMatch && altMatch && keyMatch) {
                    event.preventDefault();

                    if (shortcut.id === 'global.help') {
                        if (isModalOpen) {
                            closeModal();
                        } else {
                            openModal();
                        }
                        return;
                    }

                    if (shortcut.id === 'global.search') {
                        if (isCommandPaletteOpen) {
                            closeCommandPalette();
                        } else {
                            openCommandPalette();
                        }
                        return;
                    }

                    if (shortcut.id === 'global.escape') {
                        if (isModalOpen) closeModal();
                        if (isCommandPaletteOpen) closeCommandPalette();
                        return;
                    }

                    shortcut.callback?.();
                    return;
                }
            }

            if (!isModalOpen && !isCommandPaletteOpen) {
                if (event.key.toLowerCase() === 'g' && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey) {
                    event.preventDefault();
                    setGPrefixActive(true);

                    if (gPrefixTimeoutRef.current) {
                        clearTimeout(gPrefixTimeoutRef.current);
                    }

                    gPrefixTimeoutRef.current = setTimeout(() => {
                        setGPrefixActive(false);
                    }, 1000);
                    return;
                }

                if (gPrefixActive) {
                    const navShortcut = NAVIGATION_SHORTCUTS.find(
                        (s) => s.context?.includes('g-prefix') && s.key.toLowerCase() === event.key.toLowerCase()
                    );

                    if (navShortcut) {
                        event.preventDefault();
                        setGPrefixActive(false);

                        if (gPrefixTimeoutRef.current) {
                            clearTimeout(gPrefixTimeoutRef.current);
                        }

                        const routes: Record<string, string> = {
                            'nav.dashboard': '/portal/dashboard',
                            'nav.inventory': '/portal/inventory',
                            'nav.billing': '/portal/billing',
                            'nav.contacts': '/portal/contacts',
                            'nav.settings': '/portal/settings',
                            'nav.reports': '/portal/reports',
                            'nav.expenses': '/portal/expenses',
                            'nav.purchases': '/portal/purchases',
                        };

                        const route = routes[navShortcut.id];
                        if (route) {
                            router.push(route);
                        }
                        return;
                    }
                }
            }
        },
        [isModalOpen, isCommandPaletteOpen, gPrefixActive, openModal, closeModal, openCommandPalette, closeCommandPalette, router]
    );

    useEffect(() => {
        window.addEventListener('keydown', handleKeyDown);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            if (gPrefixTimeoutRef.current) {
                clearTimeout(gPrefixTimeoutRef.current);
            }
        };
    }, [handleKeyDown]);

    return { gPrefixActive };
}
