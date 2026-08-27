'use client';
import React, { useState, useEffect } from 'react';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import Barcode from 'react-barcode';
import { QrCode, Printer, Search, Check, Layers, AlertCircle } from 'lucide-react';

interface ProductItem {
    id: string;
    name: string;
    sku?: string;
    barcode?: string;
    price?: number;
    sellingPrice?: number;
    category?: string;
    stock?: number;
    currentStock?: number;
}

export default function BarcodesTab() {
    const [search, setSearch] = useState('');
    const [availableItems, setAvailableItems] = useState<ProductItem[]>([]);
    const [selectedItems, setSelectedItems] = useState<{ [id: string]: number }>({});
    const [isLoading, setIsLoading] = useState(true);
    const [barcodeFormat, setBarcodeFormat] = useState<'CODE128' | 'EAN13' | 'UPC'>('CODE128');
    const [labelWidth, setLabelWidth] = useState(1.5);
    const [labelHeight, setLabelHeight] = useState(40);
    const [includePrice, setIncludePrice] = useState(true);

    useEffect(() => {
        const fetchItems = async () => {
            const token = localStorage.getItem('vmbillx_token') || localStorage.getItem('token');
            if (!token) return;

            try {
                const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/items`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (res.ok) {
                    const data = await res.json();
                    const list = Array.isArray(data) ? data : (data.items || data.data || []);
                    setAvailableItems(list);
                }
            } catch (err) {
                console.error('Failed to load items for barcodes:', err);
            } finally {
                setIsLoading(false);
            }
        };

        fetchItems();
    }, []);

    const toggleSelection = (item: ProductItem) => {
        setSelectedItems(prev => {
            const next = { ...prev };
            if (next[item.id]) {
                delete next[item.id];
            } else {
                next[item.id] = 1;
            }
            return next;
        });
    };

    const updateQuantity = (id: string, qty: number) => {
        if (qty <= 0) {
            setSelectedItems(prev => {
                const next = { ...prev };
                delete next[id];
                return next;
            });
        } else {
            setSelectedItems(prev => ({ ...prev, [id]: qty }));
        }
    };

    const handlePrint = () => {
        const printWindow = window.open('', '_blank');
        if (!printWindow) {
            alert('Please allow popups to print barcodes');
            return;
        }

        const itemsToPrint = availableItems.filter(item => selectedItems[item.id] > 0);

        let labelsHtml = '';
        itemsToPrint.forEach(item => {
            const qty = selectedItems[item.id] || 1;
            const codeVal = item.barcode || item.sku || item.id;
            const price = item.sellingPrice || item.price || 0;

            for (let i = 0; i < qty; i++) {
                labelsHtml += `
                    <div class="barcode-card">
                        <div class="item-name">${item.name}</div>
                        ${includePrice && price > 0 ? `<div class="item-price">MRP: ₹${price.toFixed(2)}</div>` : ''}
                        <svg class="barcode" data-value="${codeVal}"></svg>
                    </div>
                `;
            }
        });

        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Print Barcodes</title>
                <style>
                    body {
                        font-family: system-ui, -apple-system, sans-serif;
                        padding: 10px;
                        margin: 0;
                    }
                    .labels-grid {
                        display: grid;
                        grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
                        gap: 12px;
                    }
                    .barcode-card {
                        border: 1px dashed #ccc;
                        padding: 8px;
                        text-align: center;
                        border-radius: 6px;
                        page-break-inside: avoid;
                    }
                    .item-name {
                        font-size: 11px;
                        font-weight: 700;
                        margin-bottom: 2px;
                        white-space: nowrap;
                        overflow: hidden;
                        text-overflow: ellipsis;
                    }
                    .item-price {
                        font-size: 10px;
                        font-weight: 600;
                        color: #10b981;
                        margin-bottom: 4px;
                    }
                    svg.barcode {
                        max-width: 100%;
                        height: auto;
                    }
                    @media print {
                        body { padding: 0; }
                        .barcode-card { border: 1px dotted #888; }
                    }
                </style>
                <script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.0/dist/JsBarcode.all.min.js"></script>
            </head>
            <body>
                <div class="labels-grid">
                    ${labelsHtml}
                </div>
                <script>
                    window.onload = function() {
                        document.querySelectorAll('.barcode').forEach(svg => {
                            const val = svg.getAttribute('data-value');
                            if (val) {
                                JsBarcode(svg, val, {
                                    format: "CODE128",
                                    width: ${labelWidth},
                                    height: ${labelHeight},
                                    displayValue: true,
                                    fontSize: 10,
                                    margin: 0
                                });
                            }
                        });
                        setTimeout(() => { window.print(); }, 400);
                    };
                </script>
            </body>
            </html>
        `);
        printWindow.document.close();
    };

    const filteredItems = availableItems.filter(item =>
        item.name?.toLowerCase().includes(search.toLowerCase()) ||
        item.sku?.toLowerCase().includes(search.toLowerCase()) ||
        item.barcode?.toLowerCase().includes(search.toLowerCase())
    );

    const totalSelectedLabels = Object.values(selectedItems).reduce((a, b) => a + b, 0);

    return (
        <div className="space-y-6">
            {/* Header / Actions */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-surface p-4 rounded-2xl border border-border">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-500">
                        <QrCode size={20} />
                    </div>
                    <div>
                        <h3 className="font-bold text-foreground flex items-center gap-2">
                            Barcode Labeller & Generator
                        </h3>
                        <p className="text-xs text-muted">
                            Generate, preview, and print industry-standard barcodes for your product inventory.
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <Button
                        variant="fresh"
                        onClick={handlePrint}
                        disabled={totalSelectedLabels === 0}
                        leftIcon={<Printer size={16} />}
                        className="shadow-lg shadow-emerald-500/20"
                    >
                        Print {totalSelectedLabels > 0 ? `(${totalSelectedLabels} Labels)` : 'Labels'}
                    </Button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left: Product Selector */}
                <div className="lg:col-span-2 space-y-4">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={16} />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search products by name, SKU, or barcode..."
                            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                        />
                    </div>

                    <div className="rounded-2xl border border-border bg-surface overflow-hidden divide-y divide-border/50 max-h-[550px] overflow-y-auto custom-scrollbar">
                        {isLoading ? (
                            <div className="p-8 text-center text-muted text-sm">Loading products...</div>
                        ) : filteredItems.length === 0 ? (
                            <div className="p-8 text-center text-muted text-sm">No products found.</div>
                        ) : (
                            filteredItems.map(item => {
                                const isSelected = Boolean(selectedItems[item.id]);
                                const qty = selectedItems[item.id] || 0;
                                const codeVal = item.barcode || item.sku || item.id;
                                const price = item.sellingPrice || item.price || 0;

                                return (
                                    <div
                                        key={item.id}
                                        className={`p-4 flex items-center justify-between gap-4 transition-colors hover:bg-background/40 ${isSelected ? 'bg-primary/5' : ''}`}
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <button
                                                type="button"
                                                onClick={() => toggleSelection(item)}
                                                className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${isSelected ? 'bg-primary border-primary text-white' : 'border-border hover:border-primary'}`}
                                            >
                                                {isSelected && <Check size={12} />}
                                            </button>
                                            <div className="truncate">
                                                <p className="font-bold text-sm text-foreground truncate">{item.name}</p>
                                                <p className="text-caption font-mono text-muted mt-0.5">
                                                    SKU/Barcode: <span className="font-bold text-foreground/80">{codeVal}</span> {price > 0 ? `• ₹${price.toFixed(2)}` : ''}
                                                </p>
                                            </div>
                                        </div>

                                        {isSelected && (
                                            <div className="flex items-center gap-2 shrink-0">
                                                <span className="text-xs text-muted">Qty:</span>
                                                <input
                                                    type="number"
                                                    min="1"
                                                    max="500"
                                                    value={qty}
                                                    onChange={(e) => updateQuantity(item.id, parseInt(e.target.value) || 1)}
                                                    className="w-16 px-2 py-1 text-xs rounded border border-border bg-background text-foreground text-center focus:outline-none focus:ring-1 focus:ring-primary"
                                                />
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

                {/* Right: Print Settings & Live Preview */}
                <div className="space-y-4">
                    <GlassCard className="p-5 space-y-4">
                        <h4 className="font-bold text-foreground text-sm flex items-center gap-2 border-b border-border/50 pb-2">
                            <Layers size={16} className="text-primary" />
                            Print Configuration
                        </h4>

                        <div className="space-y-3">
                            <div>
                                <label className="block text-xs font-semibold text-muted mb-1">Barcode Type</label>
                                <select
                                    value={barcodeFormat}
                                    onChange={(e) => setBarcodeFormat(e.target.value as any)}
                                    className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-background text-foreground focus:outline-none"
                                >
                                    <option value="CODE128">Code 128 (Standard)</option>
                                    <option value="EAN13">EAN-13 (Retail)</option>
                                    <option value="UPC">UPC (Global)</option>
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-xs font-semibold text-muted mb-1">Bar Width ({labelWidth}x)</label>
                                    <input
                                        type="range"
                                        min="1"
                                        max="3"
                                        step="0.5"
                                        value={labelWidth}
                                        onChange={(e) => setLabelWidth(parseFloat(e.target.value))}
                                        className="w-full accent-primary"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-muted mb-1">Height ({labelHeight}px)</label>
                                    <input
                                        type="range"
                                        min="25"
                                        max="80"
                                        step="5"
                                        value={labelHeight}
                                        onChange={(e) => setLabelHeight(parseInt(e.target.value))}
                                        className="w-full accent-primary"
                                    />
                                </div>
                            </div>

                            <div className="flex items-center gap-2 pt-2">
                                <input
                                    type="checkbox"
                                    id="includePrice"
                                    checked={includePrice}
                                    onChange={(e) => setIncludePrice(e.target.checked)}
                                    className="rounded border-border text-primary focus:ring-primary"
                                />
                                <label htmlFor="includePrice" className="text-xs text-foreground font-medium cursor-pointer">
                                    Print MRP / Selling Price on Label
                                </label>
                            </div>
                        </div>

                        {/* Live Barcode Preview Box */}
                        <div className="pt-3 border-t border-border/50">
                            <p className="text-caption uppercase tracking-wider font-bold text-muted mb-2">Live Preview</p>
                            <div className="p-4 rounded-xl border border-dashed border-border bg-background flex flex-col items-center justify-center min-h-[140px]">
                                {totalSelectedLabels > 0 ? (
                                    (() => {
                                        const firstSelected = availableItems.find(i => selectedItems[i.id]);
                                        if (!firstSelected) return null;
                                        const codeVal = firstSelected.barcode || firstSelected.sku || firstSelected.id;
                                        return (
                                            <div className="text-center space-y-1">
                                                <p className="text-xs font-bold text-foreground truncate max-w-[200px]">{firstSelected.name}</p>
                                                {includePrice && (
                                                    <p className="text-[11px] font-semibold text-emerald-600">
                                                        MRP: ₹{(firstSelected.sellingPrice || firstSelected.price || 0).toFixed(2)}
                                                    </p>
                                                )}
                                                <div className="flex justify-center bg-white p-2 rounded">
                                                    <Barcode
                                                        value={codeVal}
                                                        width={labelWidth}
                                                        height={labelHeight}
                                                        fontSize={11}
                                                        margin={0}
                                                        displayValue={true}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })()
                                ) : (
                                    <div className="text-center text-muted text-xs flex flex-col items-center gap-1">
                                        <AlertCircle size={20} className="opacity-40" />
                                        Select at least one product to preview
                                    </div>
                                )}
                            </div>
                        </div>
                    </GlassCard>
                </div>
            </div>
        </div>
    );
}
