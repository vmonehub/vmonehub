export type ShortcutCategory = 'navigation' | 'actions' | 'list' | 'global' | 'billing' | 'general';

export interface ShortcutDefinition {
    id: string;
    key: string;
    ctrlKey?: boolean;
    shiftKey?: boolean;
    altKey?: boolean;
    metaKey?: boolean;
    callback?: () => void;
    description: string;
    category: ShortcutCategory;
    enabled?: boolean;
    ignoreInput?: boolean;
    context?: string[];
}

export interface ShortcutGroup {
    category: ShortcutCategory;
    label: string;
    shortcuts: ShortcutDefinition[];
}

export const GLOBAL_SHORTCUTS: ShortcutDefinition[] = [
    {
        id: 'global.search',
        key: 'k',
        metaKey: true,
        callback: () => {},
        description: 'Open Command Palette',
        category: 'global',
        ignoreInput: true,
    },
    {
        id: 'global.help',
        key: '?',
        shiftKey: true,
        callback: () => {},
        description: 'Show Keyboard Shortcuts',
        category: 'global',
        ignoreInput: true,
    },
    {
        id: 'global.escape',
        key: 'Escape',
        callback: () => {},
        description: 'Close Modal/Dialog',
        category: 'global',
        ignoreInput: false,
    },
];

export const NAVIGATION_SHORTCUTS: ShortcutDefinition[] = [
    {
        id: 'nav.g',
        key: 'g',
        callback: () => {},
        description: 'Go to... (prefix)',
        category: 'navigation',
        ignoreInput: true,
    },
    {
        id: 'nav.dashboard',
        key: 'd',
        callback: () => {},
        description: 'Go to Dashboard',
        category: 'navigation',
        ignoreInput: true,
        context: ['g-prefix'],
    },
    {
        id: 'nav.inventory',
        key: 'i',
        callback: () => {},
        description: 'Go to Inventory',
        category: 'navigation',
        ignoreInput: true,
        context: ['g-prefix'],
    },
    {
        id: 'nav.billing',
        key: 'b',
        callback: () => {},
        description: 'Go to Billing',
        category: 'navigation',
        ignoreInput: true,
        context: ['g-prefix'],
    },
    {
        id: 'nav.contacts',
        key: 'c',
        callback: () => {},
        description: 'Go to Contacts',
        category: 'navigation',
        ignoreInput: true,
        context: ['g-prefix'],
    },
    {
        id: 'nav.settings',
        key: 's',
        callback: () => {},
        description: 'Go to Settings',
        category: 'navigation',
        ignoreInput: true,
        context: ['g-prefix'],
    },
    {
        id: 'nav.reports',
        key: 'r',
        callback: () => {},
        description: 'Go to Reports',
        category: 'navigation',
        ignoreInput: true,
        context: ['g-prefix'],
    },
    {
        id: 'nav.expenses',
        key: 'e',
        callback: () => {},
        description: 'Go to Expenses',
        category: 'navigation',
        ignoreInput: true,
        context: ['g-prefix'],
    },
    {
        id: 'nav.purchases',
        key: 'p',
        callback: () => {},
        description: 'Go to Purchases',
        category: 'navigation',
        ignoreInput: true,
        context: ['g-prefix'],
    },
];

export const BILLING_SHORTCUTS: ShortcutDefinition[] = [
    {
        id: 'billing.save',
        key: 's',
        metaKey: true,
        callback: () => {},
        description: 'Save Invoice',
        category: 'billing',
        ignoreInput: true,
    },
    {
        id: 'billing.print',
        key: 'p',
        metaKey: true,
        callback: () => {},
        description: 'Print Invoice',
        category: 'billing',
        ignoreInput: true,
    },
    {
        id: 'billing.new',
        key: 'n',
        metaKey: true,
        callback: () => {},
        description: 'New Invoice',
        category: 'billing',
        ignoreInput: true,
    },
    {
        id: 'billing.duplicate',
        key: 'd',
        metaKey: true,
        callback: () => {},
        description: 'Duplicate Invoice',
        category: 'billing',
        ignoreInput: true,
    },
    {
        id: 'billing.delete',
        key: 'Backspace',
        altKey: true,
        callback: () => {},
        description: 'Delete Invoice',
        category: 'billing',
        ignoreInput: true,
    },
    {
        id: 'billing.escape',
        key: 'Escape',
        callback: () => {},
        description: 'Cancel/Close',
        category: 'billing',
        ignoreInput: false,
    },
];

export const LIST_SHORTCUTS: ShortcutDefinition[] = [
    {
        id: 'list.down',
        key: 'j',
        callback: () => {},
        description: 'Next Item',
        category: 'list',
        ignoreInput: true,
    },
    {
        id: 'list.up',
        key: 'k',
        callback: () => {},
        description: 'Previous Item',
        category: 'list',
        ignoreInput: true,
    },
    {
        id: 'list.search',
        key: '/',
        callback: () => {},
        description: 'Focus Search',
        category: 'list',
        ignoreInput: true,
    },
    {
        id: 'list.select',
        key: 'Enter',
        callback: () => {},
        description: 'Open Selected Item',
        category: 'list',
        ignoreInput: true,
    },
    {
        id: 'list.new',
        key: 'n',
        callback: () => {},
        description: 'Create New',
        category: 'list',
        ignoreInput: true,
    },
];

export const SHORTCUT_GROUPS: ShortcutGroup[] = [
    {
        category: 'global',
        label: 'Global',
        shortcuts: GLOBAL_SHORTCUTS,
    },
    {
        category: 'navigation',
        label: 'Navigation',
        shortcuts: NAVIGATION_SHORTCUTS.filter(s => !s.context),
    },
    {
        category: 'billing',
        label: 'Billing',
        shortcuts: BILLING_SHORTCUTS,
    },
    {
        category: 'list',
        label: 'List Pages',
        shortcuts: LIST_SHORTCUTS,
    },
];

export function formatShortcut(shortcut: ShortcutDefinition): string {
    const parts: string[] = [];
    
    if (shortcut.metaKey || shortcut.ctrlKey) {
        parts.push('⌘');
    }
    if (shortcut.altKey) {
        parts.push('⌥');
    }
    if (shortcut.shiftKey) {
        parts.push('⇧');
    }
    
    const key = shortcut.key.toUpperCase();
    if (key === 'ESCAPE') {
        parts.push('ESC');
    } else if (key === 'BACKSPACE') {
        parts.push('⌫');
    } else if (key === 'ENTER') {
        parts.push('↵');
    } else if (key === ' ') {
        parts.push('Space');
    } else {
        parts.push(shortcut.key.length === 1 ? shortcut.key.toUpperCase() : key);
    }
    
    return parts.join(' ');
}
