'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { Search, X, FileText, Users, Package, ShoppingCart, TrendingUp, Settings, ChevronRight } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface SearchResult {
    id: string;
    type: 'invoice' | 'customer' | 'item' | 'purchase' | 'supplier';
    title: string;
    subtitle: string;
    href: string;
}

interface CommandPaletteProps {
    isOpen: boolean;
    onClose: () => void;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

export function CommandPalette({ isOpen, onClose }: CommandPaletteProps) {
    const router = useRouter();
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<SearchResult[]>([]);
    const [loading, setLoading] = useState(false);
    const [selectedIndex, setSelectedIndex] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);
    const resultsRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (isOpen) {
            setQuery('');
            setResults([]);
            setSelectedIndex(0);
            setTimeout(() => inputRef.current?.focus(), 50);
        }
    }, [isOpen]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (!isOpen) return;
            
            if (e.key === 'Escape') {
                onClose();
            } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex(prev => Math.min(prev + 1, results.length - 1));
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex(prev => Math.max(prev - 1, 0));
            } else if (e.key === 'Enter' && results[selectedIndex]) {
                const result = results[selectedIndex];
                router.push(result.href);
                onClose();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, results, selectedIndex, router, onClose]);

    useEffect(() => {
        const searchEntities = async () => {
            if (!query.trim() || query.length < 2) {
                setResults([]);
                return;
            }

            setLoading(true);
            const token = localStorage.getItem('token');
            if (!token) {
                setLoading(false);
                return;
            }

            try {
                const searchResults: SearchResult[] = [];
                const searchTerm = query.toLowerCase();

                // Search Invoices
                const invoiceRes = await fetch(
                    `${API_URL}/invoices?search=${encodeURIComponent(query)}`,
                    { headers: { 'Authorization': `Bearer ${token}` } }
                );
                if (invoiceRes.ok) {
                    const invoices = await invoiceRes.json();
                    invoices.slice(0, 5).forEach((inv: any) => {
                        searchResults.push({
                            id: inv.id,
                            type: 'invoice',
                            title: inv.number || `Invoice #${inv.id.slice(0, 8)}`,
                            subtitle: `${inv.customer?.name || 'Unknown'} · ₹${Number(inv.grandTotal || 0).toLocaleString('en-IN')}`,
                            href: `/portal/billing/list?id=${inv.id}`
                        });
                    });
                }

                // Search Customers
                const customerRes = await fetch(
                    `${API_URL}/customers?search=${encodeURIComponent(query)}`,
                    { headers: { 'Authorization': `Bearer ${token}` } }
                );
                if (customerRes.ok) {
                    const customers = await customerRes.json();
                    customers.slice(0, 5).forEach((cust: any) => {
                        searchResults.push({
                            id: cust.id,
                            type: 'customer',
                            title: cust.name || `Customer #${cust.id.slice(0, 8)}`,
                            subtitle: cust.phone ? `${cust.phone} · ` : '' + (cust.gstin || 'No GSTIN'),
                            href: `/portal/customers?id=${cust.id}`
                        });
                    });
                }

                // Search Items
                const itemRes = await fetch(
                    `${API_URL}/items?search=${encodeURIComponent(query)}`,
                    { headers: { 'Authorization': `Bearer ${token}` } }
                );
                if (itemRes.ok) {
                    const items = await itemRes.json();
                    items.slice(0, 5).forEach((item: any) => {
                        searchResults.push({
                            id: item.id,
                            type: 'item',
                            title: item.name || `Item #${item.id.slice(0, 8)}`,
                            subtitle: `SKU: ${item.sku || 'N/A'} · Stock: ${item.stock || 0}`,
                            href: `/portal/inventory?id=${item.id}`
                        });
                    });
                }

                // Search Purchases
                const purchaseRes = await fetch(
                    `${API_URL}/purchases?search=${encodeURIComponent(query)}`,
                    { headers: { 'Authorization': `Bearer ${token}` } }
                );
                if (purchaseRes.ok) {
                    const purchases = await purchaseRes.json();
                    purchases.slice(0, 5).forEach((p: any) => {
                        searchResults.push({
                            id: p.id,
                            type: 'purchase',
                            title: p.invoiceNo || `Purchase #${p.id.slice(0, 8)}`,
                            subtitle: `${p.supplier?.name || 'Unknown'} · ₹${Number(p.totalAmount || 0).toLocaleString('en-IN')}`,
                            href: `/portal/purchases/list?id=${p.id}`
                        });
                    });
                }

                // Search Suppliers
                const supplierRes = await fetch(
                    `${API_URL}/suppliers`,
                    { headers: { 'Authorization': `Bearer ${token}` } }
                );
                if (supplierRes.ok) {
                    const allSuppliers = await supplierRes.json();
                    const searchLower = query.toLowerCase();
                    const filtered = allSuppliers
                        .filter((s: any) => {
                            const name = (s.name || '').toLowerCase();
                            const phone = (s.phone || '').toLowerCase();
                            const email = (s.email || '').toLowerCase();
                            const gstin = (s.gstin || '').toLowerCase();
                            return name.includes(searchLower) || 
                                   phone.includes(searchLower) || 
                                   email.includes(searchLower) ||
                                   gstin.includes(searchLower);
                        })
                        .slice(0, 5);
                    filtered.forEach((sup: any) => {
                        searchResults.push({
                            id: sup.id,
                            type: 'supplier',
                            title: sup.name || `Supplier #${sup.id.slice(0, 8)}`,
                            subtitle: [
                                sup.phone && `📞 ${sup.phone}`,
                                sup.email && `✉️ ${sup.email}`,
                                sup.gstin && `GSTIN: ${sup.gstin}`
                            ].filter(Boolean).join(' · ') || 'No contact info',
                            href: `/portal/purchases/ledger?supplierId=${sup.id}`
                        });
                    });
                }

                setResults(searchResults);
            } catch (e) {
                console.error('Search error:', e);
            } finally {
                setLoading(false);
            }
        };

        const debounce = setTimeout(searchEntities, 300);
        return () => clearTimeout(debounce);
    }, [query]);

    useEffect(() => {
        setSelectedIndex(0);
    }, [results]);

    useEffect(() => {
        if (resultsRef.current) {
            const selectedElement = resultsRef.current.children[selectedIndex] as HTMLElement;
            if (selectedElement) {
                selectedElement.scrollIntoView({ block: 'nearest' });
            }
        }
    }, [selectedIndex]);

    if (!isOpen) return null;

    const getIcon = (type: string) => {
        switch (type) {
            case 'invoice': return <FileText size={16} className="text-teal-400" />;
            case 'customer': return <Users size={16} className="text-teal-400" />;
            case 'item': return <Package size={16} className="text-amber-400" />;
            case 'purchase': return <ShoppingCart size={16} className="text-purple-400" />;
            case 'supplier': return <TrendingUp size={16} className="text-orange-400" />;
            default: return <Search size={16} className="text-gray-400" />;
        }
    };

    return (
        <div className="fixed inset-0 z-[9999] flex items-start justify-center pt-[15dvh]">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
            <div className="relative w-full max-w-2xl mx-4 bg-[var(--bg-primary)] rounded-2xl shadow-2xl border border-[var(--border-primary)] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center px-4 py-3 border-b border-[var(--border-primary)]">
                    <Search size={20} className="text-[var(--text-muted)] mr-3" />
                    <input
                        ref={inputRef}
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search invoices, customers, items, purchases, suppliers..."
                        className="flex-1 bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none text-lg"
                    />
                    <button
                        onClick={onClose}
                        className="p-1.5 rounded-lg hover:bg-[var(--bg-secondary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                    >
                        <X size={18} />
                    </button>
                </div>

                <div ref={resultsRef} className="max-h-[400px] overflow-y-auto">
                    {loading && (
                        <div className="px-4 py-8 text-center text-[var(--text-muted)]">
                            Searching...
                        </div>
                    )}

                    {!loading && query.length >= 2 && results.length === 0 && (
                        <div className="px-4 py-8 text-center text-[var(--text-muted)]">
                            No results found for "{query}"
                        </div>
                    )}

                    {!loading && query.length < 2 && (
                        <div className="px-4 py-6 text-center text-[var(--text-muted)] text-sm">
                            Type at least 2 characters to search
                        </div>
                    )}

                    {!loading && results.length > 0 && (
                        <div className="py-2">
                            {results.map((result, index) => (
                                <button
                                    key={`${result.type}-${result.id}`}
                                    onClick={() => {
                                        router.push(result.href);
                                        onClose();
                                    }}
                                    className={`w-full px-4 py-3 flex items-center gap-3 text-left transition-colors ${
                                        index === selectedIndex
                                            ? 'bg-[var(--accent)]/10 text-[var(--accent)]'
                                            : 'hover:bg-[var(--bg-secondary)] text-[var(--text-primary)]'
                                    }`}
                                >
                                    <div className="p-2 rounded-lg bg-[var(--bg-secondary)]">
                                        {getIcon(result.type)}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="font-medium truncate">{result.title}</p>
                                        <p className="text-sm text-[var(--text-muted)] truncate">{result.subtitle}</p>
                                    </div>
                                    <ChevronRight size={16} className="text-[var(--text-muted)]" />
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <div className="px-4 py-2 border-t border-[var(--border-primary)] flex items-center gap-4 text-xs text-[var(--text-muted)]">
                    <span className="flex items-center gap-1">
                        <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-secondary)] border border-[var(--border-primary)]">↑↓</kbd>
                        Navigate
                    </span>
                    <span className="flex items-center gap-1">
                        <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-secondary)] border border-[var(--border-primary)]">Enter</kbd>
                        Open
                    </span>
                    <span className="flex items-center gap-1">
                        <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-secondary)] border border-[var(--border-primary)]">Esc</kbd>
                        Close
                    </span>
                </div>
            </div>
        </div>
    );
}

export function useCommandPalette() {
    const [isOpen, setIsOpen] = useState(false);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
                e.preventDefault();
                setIsOpen(true);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    return { isOpen, setIsOpen };
}