'use client';
import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import Barcode from 'react-barcode';
import { QrCode, Printer, Search, Check, Layers, AlertCircle, Plus, Minus } from 'lucide-react';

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
            const price = Number(item.sellingPrice || item.price || 0);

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
        <div className="space-y-4">
            {/* Header Banner */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                        <QrCode size={18} />
                    </div>
                    <div>
                        <h2 className="text-[14px] font-semibold text-gray-900">Barcode Labeller & Generator</h2>
                        <p className="text-[12px] text-gray-500">
                            Select catalog items, customize dimensions, and generate print-ready barcode label sheets.
                        </p>
                    </div>
                </div>

                <Button
                    variant="fresh"
                    size="sm"
                    onClick={handlePrint}
                    disabled={totalSelectedLabels === 0}
                    leftIcon={<Printer size={14} />}
                    className="h-9 rounded-md !bg-blue-600 px-4 text-[12px] font-medium text-white hover:!bg-blue-700 shadow-sm disabled:opacity-50"
                >
                    Print {totalSelectedLabels > 0 ? `(${totalSelectedLabels} Labels)` : 'Labels'}
                </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Left: Product Selector */}
                <div className="lg:col-span-2 space-y-3">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search products by name, SKU, or barcode..."
                            className="w-full pl-9 pr-3 h-8 bg-white border border-gray-200 rounded-md text-[12px] text-gray-900 placeholder:text-gray-400 focus:border-blue-500 outline-none shadow-sm"
                        />
                    </div>

                    <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden divide-y divide-gray-100 max-h-[500px] overflow-y-auto">
                        {isLoading ? (
                            <div className="p-8 text-center text-[12px] text-gray-500">Loading products...</div>
                        ) : filteredItems.length === 0 ? (
                            <div className="p-8 text-center text-[12px] text-gray-500">No products found.</div>
                        ) : (
                            filteredItems.map(item => {
                                const isSelected = Boolean(selectedItems[item.id]);
                                const qty = selectedItems[item.id] || 0;
                                const codeVal = item.barcode || item.sku || item.id;
                                const price = Number(item.sellingPrice || item.price || 0);

                                return (
                                    <div
                                        key={item.id}
                                        className={`p-3 flex items-center justify-between gap-3 transition-colors hover:bg-gray-50/80 ${
                                            isSelected ? 'bg-blue-50/40' : ''
                                        }`}
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <input
                                                type="checkbox"
                                                checked={isSelected}
                                                onChange={() => toggleSelection(item)}
                                                className="w-3.5 h-3.5 accent-blue-600 rounded cursor-pointer shrink-0"
                                            />
                                            <div className="truncate">
                                                <p className="font-medium text-[12px] text-gray-900 truncate">{item.name}</p>
                                                <p className="text-[11px] font-mono text-gray-500 mt-0.5">
                                                    SKU: <span className="font-medium text-gray-700">{codeVal}</span> {price > 0 ? `• ₹${price.toFixed(2)}` : ''}
                                                </p>
                                            </div>
                                        </div>

                                        {isSelected && (
                                            <div className="flex items-center gap-1.5 shrink-0 bg-white border border-gray-200 rounded px-1 py-0.5 shadow-sm">
                                                <button
                                                    type="button"
                                                    onClick={() => updateQuantity(item.id, qty - 1)}
                                                    className="p-1 hover:bg-gray-100 rounded text-gray-600"
                                                >
                                                    <Minus size={11} />
                                                </button>
                                                <span className="text-[11px] font-semibold tabular-nums text-gray-800 px-1">{qty}</span>
                                                <button
                                                    type="button"
                                                    onClick={() => updateQuantity(item.id, qty + 1)}
                                                    className="p-1 hover:bg-gray-100 rounded text-gray-600"
                                                >
                                                    <Plus size={11} />
                                                </button>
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
                    <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm space-y-4">
                        <div className="flex items-center gap-2 border-b border-gray-100 pb-2.5">
                            <Layers size={14} className="text-blue-600" />
                            <h3 className="font-semibold text-gray-900 text-[13px]">Label Configuration</h3>
                        </div>

                        <div className="space-y-3 text-[12px]">
                            <div>
                                <label className="block text-[11px] font-medium text-gray-500 mb-1">Barcode Standard</label>
                                <select
                                    value={barcodeFormat}
                                    onChange={(e) => setBarcodeFormat(e.target.value as any)}
                                    className="w-full px-2.5 h-8 text-[12px] rounded border border-gray-200 bg-white text-gray-800 focus:outline-none focus:border-blue-500"
                                >
                                    <option value="CODE128">Code 128 (Standard)</option>
                                    <option value="EAN13">EAN-13 (Retail)</option>
                                    <option value="UPC">UPC (Global)</option>
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-[11px] font-medium text-gray-500 mb-1">Bar Width ({labelWidth}x)</label>
                                    <input
                                        type="range"
                                        min="1"
                                        max="3"
                                        step="0.5"
                                        value={labelWidth}
                                        onChange={(e) => setLabelWidth(parseFloat(e.target.value))}
                                        className="w-full accent-blue-600"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium text-gray-500 mb-1">Height ({labelHeight}px)</label>
                                    <input
                                        type="range"
                                        min="25"
                                        max="80"
                                        step="5"
                                        value={labelHeight}
                                        onChange={(e) => setLabelHeight(parseInt(e.target.value))}
                                        className="w-full accent-blue-600"
                                    />
                                </div>
                            </div>

                            <div className="flex items-center gap-2 pt-1">
                                <input
                                    type="checkbox"
                                    id="includePrice"
                                    checked={includePrice}
                                    onChange={(e) => setIncludePrice(e.target.checked)}
                                    className="w-3.5 h-3.5 rounded border-gray-300 text-blue-600 accent-blue-600 cursor-pointer"
                                />
                                <label htmlFor="includePrice" className="text-[12px] text-gray-700 cursor-pointer font-medium">
                                    Print MRP / Price on label
                                </label>
                            </div>
                        </div>

                        {/* Live Barcode Preview Box */}
                        <div className="pt-2 border-t border-gray-100">
                            <span className="text-[11px] uppercase tracking-wider font-semibold text-gray-400 block mb-2">Live Preview</span>
                            <div className="p-4 rounded-lg border border-dashed border-gray-200 bg-gray-50/50 flex flex-col items-center justify-center min-h-[130px]">
                                {totalSelectedLabels > 0 ? (
                                    (() => {
                                        const firstSelected = availableItems.find(i => selectedItems[i.id]);
                                        if (!firstSelected) return null;
                                        const codeVal = firstSelected.barcode || firstSelected.sku || firstSelected.id;
                                        const price = Number(firstSelected.sellingPrice || firstSelected.price || 0);
                                        return (
                                            <div className="text-center space-y-1">
                                                <p className="text-[12px] font-semibold text-gray-900 truncate max-w-[200px]">{firstSelected.name}</p>
                                                {includePrice && (
                                                    <p className="text-[11px] font-medium text-emerald-600">
                                                        MRP: ₹{price.toFixed(2)}
                                                    </p>
                                                )}
                                                <div className="flex justify-center bg-white p-2 rounded border border-gray-200/80 shadow-xs">
                                                    <Barcode
                                                        value={codeVal}
                                                        width={labelWidth}
                                                        height={labelHeight}
                                                        fontSize={10}
                                                        margin={0}
                                                        displayValue={true}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })()
                                ) : (
                                    <div className="text-center text-gray-400 text-[12px] flex flex-col items-center gap-1">
                                        <AlertCircle size={18} className="opacity-40" />
                                        Select an item to preview label
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
