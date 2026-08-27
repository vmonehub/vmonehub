'use client';

import { X, Keyboard } from 'lucide-react';
import { useEffect, useCallback } from 'react';
import { useKeyboardShortcutsContext, getGlobalRegistry } from '@/context/KeyboardShortcutsContext';
import { SHORTCUT_GROUPS, formatShortcut } from '@/config/keyboardShortcuts';
import type { ShortcutDefinition, ShortcutGroup } from '@/config/keyboardShortcuts';

interface KeyboardShortcutsModalProps {
    isOpen: boolean;
    onClose: () => void;
}

function ShortcutRow({ shortcut }: { shortcut: ShortcutDefinition }) {
    return (
        <div className="flex items-center justify-between py-2.5 px-1 transition-colors hover:bg-[var(--bg-secondary)] rounded-lg">
            <span className="text-sm text-[var(--text-primary)]">{shortcut.description}</span>
            <div className="flex items-center gap-1.5 ml-4 flex-shrink-0">
                {formatShortcut(shortcut).split(' ').map((part, index) => (
                    <kbd
                        key={index}
                        className="inline-flex items-center justify-center min-w-[28px] h-7 px-2 text-xs font-medium rounded-md border border-[var(--border-primary)] bg-[var(--bg-secondary)] text-[var(--text-muted)] shadow-sm"
                    >
                        {part}
                    </kbd>
                ))}
            </div>
        </div>
    );
}

function ShortcutGroupSection({ group }: { group: ShortcutGroup }) {
    if (group.shortcuts.length === 0) return null;

    return (
        <div className="mb-6 last:mb-0">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-3 px-1">
                {group.label}
            </h3>
            <div className="space-y-0.5">
                {group.shortcuts.map((shortcut) => (
                    <ShortcutRow key={shortcut.id} shortcut={shortcut} />
                ))}
            </div>
        </div>
    );
}

export function KeyboardShortcutsModal({ isOpen, onClose }: KeyboardShortcutsModalProps) {
    const handleEscape = useCallback((e: KeyboardEvent) => {
        if (e.key === 'Escape' && isOpen) {
            e.preventDefault();
            onClose();
        }
    }, [isOpen, onClose]);

    useEffect(() => {
        if (isOpen) {
            window.addEventListener('keydown', handleEscape);
            document.body.style.overflow = 'hidden';
        }
        return () => {
            window.removeEventListener('keydown', handleEscape);
            document.body.style.overflow = '';
        };
    }, [isOpen, handleEscape]);

    if (!isOpen) return null;

    const registry = getGlobalRegistry();
    const allShortcuts = [...SHORTCUT_GROUPS];

    const registryShortcuts = registry.map(entry => entry.shortcut);
    if (registryShortcuts.length > 0) {
        const existingIds = new Set(allShortcuts.flatMap(g => g.shortcuts.map(s => s.id)));
        const newShortcuts = registryShortcuts.filter(s => !existingIds.has(s.id));
        
        if (newShortcuts.length > 0) {
            allShortcuts.push({
                category: 'actions',
                label: 'Page Actions',
                shortcuts: newShortcuts,
            });
        }
    }

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
            <div
                className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150"
                onClick={onClose}
            />
            <div className="relative w-full max-w-2xl max-h-[80vh] bg-[var(--bg-primary)] rounded-2xl shadow-2xl border border-[var(--border-primary)] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-primary)]">
                    <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-[var(--bg-secondary)]">
                            <Keyboard size={20} className="text-[var(--accent)]" />
                        </div>
                        <div>
                            <h2 className="text-lg font-semibold text-[var(--text-primary)]">Keyboard Shortcuts</h2>
                            <p className="text-xs text-[var(--text-muted)]">Boost your productivity with keyboard shortcuts</p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 rounded-lg hover:bg-[var(--bg-secondary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                        aria-label="Close keyboard shortcuts modal"
                    >
                        <X size={18} />
                    </button>
                </div>

                <div className="overflow-y-auto max-h-[calc(80vh-80px)] p-6">
                    {allShortcuts.map((group) => (
                        <ShortcutGroupSection key={group.category} group={group} />
                    ))}
                </div>

                <div className="px-6 py-3 border-t border-[var(--border-primary)] bg-[var(--bg-secondary)]/50">
                    <div className="flex items-center gap-4 text-xs text-[var(--text-muted)]">
                        <span className="flex items-center gap-1">
                            <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-primary)] border border-[var(--border-primary)]">⌘</kbd>
                            Command key
                        </span>
                        <span className="flex items-center gap-1">
                            <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-primary)] border border-[var(--border-primary)]">⌥</kbd>
                            Option key
                        </span>
                        <span className="flex items-center gap-1">
                            <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-primary)] border border-[var(--border-primary)]">⇧</kbd>
                            Shift key
                        </span>
                        <span className="ml-auto">Shortcuts work when not typing in input fields</span>
                    </div>
                </div>
            </div>
        </div>
    );
}

export function KeyboardShortcutsTrigger() {
    const { openModal } = useKeyboardShortcutsContext();

    return (
        <button
            onClick={openModal}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors"
            title="Keyboard Shortcuts"
        >
            <Keyboard size={14} />
            <span className="hidden sm:inline">Shortcuts</span>
            <kbd className="ml-1 px-1.5 py-0.5 rounded text-[10px] bg-[var(--bg-primary)] border border-[var(--border-primary)]">?</kbd>
        </button>
    );
}
