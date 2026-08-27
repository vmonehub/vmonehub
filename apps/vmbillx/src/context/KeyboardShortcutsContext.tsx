'use client';

import { createContext, useContext, useState, useCallback, useRef, useEffect, type ReactNode } from 'react';
import type { ShortcutDefinition, ShortcutCategory } from '@/config/keyboardShortcuts';

interface ShortcutRegistryEntry {
    id: string;
    shortcut: ShortcutDefinition;
    componentId: string;
}

interface KeyboardShortcutsContextType {
    registerShortcut: (id: string, shortcut: ShortcutDefinition, componentId: string) => void;
    unregisterShortcut: (id: string, componentId: string) => void;
    isModalOpen: boolean;
    openModal: () => void;
    closeModal: () => void;
    isCommandPaletteOpen: boolean;
    openCommandPalette: () => void;
    closeCommandPalette: () => void;
    setCommandPaletteOpen: (open: boolean) => void;
}

const KeyboardShortcutsContext = createContext<KeyboardShortcutsContextType | null>(null);

export function useKeyboardShortcutsContext() {
    const context = useContext(KeyboardShortcutsContext);
    if (!context) {
        throw new Error('useKeyboardShortcutsContext must be used within KeyboardShortcutsProvider');
    }
    return context;
}

let globalRegistry: ShortcutRegistryEntry[] = [];
let modalOpenCallback: (() => void) | null = null;
let commandPaletteOpenCallback: (() => void) | null = null;

export function getGlobalRegistry() {
    return [...globalRegistry];
}

export function setModalOpenCallback(callback: (() => void) | null) {
    modalOpenCallback = callback;
}

export function setCommandPaletteOpenCallback(callback: (() => void) | null) {
    commandPaletteOpenCallback = callback;
}

export function KeyboardShortcutsProvider({ children }: { children: ReactNode }) {
    const [registry, setRegistry] = useState<ShortcutRegistryEntry[]>([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
    const registryRef = useRef(registry);
    registryRef.current = registry;

    useEffect(() => {
        globalRegistry = registry;
    }, [registry]);

    useEffect(() => {
        modalOpenCallback = openModal;
        return () => {
            modalOpenCallback = null;
        };
    }, []);

    useEffect(() => {
        commandPaletteOpenCallback = openCommandPalette;
        return () => {
            commandPaletteOpenCallback = null;
        };
    }, []);

    const registerShortcut = useCallback((id: string, shortcut: ShortcutDefinition, componentId: string) => {
        setRegistry(prev => {
            const exists = prev.some(entry => entry.id === id && entry.componentId === componentId);
            if (exists) return prev;
            return [...prev, { id, shortcut, componentId }];
        });
    }, []);

    const unregisterShortcut = useCallback((id: string, componentId: string) => {
        setRegistry(prev => prev.filter(entry => !(entry.id === id && entry.componentId === componentId)));
    }, []);

    const openModal = useCallback(() => {
        setIsModalOpen(true);
    }, []);

    const closeModal = useCallback(() => {
        setIsModalOpen(false);
    }, []);

    const openCommandPalette = useCallback(() => {
        setIsCommandPaletteOpen(true);
    }, []);

    const closeCommandPalette = useCallback(() => {
        setIsCommandPaletteOpen(false);
    }, []);

    const setCommandPaletteOpen = useCallback((open: boolean) => {
        setIsCommandPaletteOpen(open);
    }, []);

    return (
        <KeyboardShortcutsContext.Provider
            value={{
                registerShortcut,
                unregisterShortcut,
                isModalOpen,
                openModal,
                closeModal,
                isCommandPaletteOpen,
                openCommandPalette,
                closeCommandPalette,
                setCommandPaletteOpen,
            }}
        >
            {children}
        </KeyboardShortcutsContext.Provider>
    );
}
