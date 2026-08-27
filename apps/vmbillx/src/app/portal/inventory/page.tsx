'use client';
import { Button } from '@/components/ui/Button';
import { GlassTable } from '@/components/ui/GlassTable';
import React, { useState, useEffect, useRef, Suspense } from 'react';
import { PortalModal } from '@/components/ui/PortalModal';
import { useShop } from '@/context/ShopContext';
import { Plus, Upload, Download, Search, Trash2, Edit, Package, Box, CheckCircle, X, ChevronDown, FileText, History, Lock, ChevronLeft, ChevronRight, Layers, Warehouse, QrCode, Database } from 'lucide-react';
import * as XLSX from 'xlsx';
import { useSystemState } from '@/context/SystemStateContext';
import { ErrorState } from '@/components/system-states/ErrorState';
import { EmptyState } from '@/components/system-states/EmptyState';
import { ModuleLockedState } from '@/components/system-states/ModuleLockedState';
import StockAdjustmentsTab from '@/components/portal/inventory/StockAdjustmentsTab';
import InventoryFlowTab from '@/components/portal/inventory/InventoryFlowTab';

import GodownsTab from '@/components/portal/inventory/GodownsTab';

import { useSearchParams } from 'next/navigation';
import { useTenantCapabilities } from '@/context/TenantCapabilitiesContext';
import {
    buildGstRateOptions,
    normalizeGstRate,
    normalizeGstRates,
    resolveDefaultGstRate
} from '@/utils/gstRates';
import { appConfirm } from '@/lib/appDialog';
import { useTaxMode } from '@/hooks/useTaxMode';

function InventoryPageContent() {
    const searchParams = useSearchParams();
    const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'products');
    const [showAdd, setShowAdd] = useState(false);
    const [showImport, setShowImport] = useState(false);
    const [importType, setImportType] = useState<'csv' | 'xml'>('csv');
    const [importMode, setImportMode] = useState<'create' | 'update'>('create'); // New or Update
    const [showImportMenu, setShowImportMenu] = useState(false);
    const [showExportMenu, setShowExportMenu] = useState(false);
    const [previewData, setPreviewData] = useState<any[] | null>(null);
    const [isImporting, setIsImporting] = useState(false);
    const importExportMenuRef = useRef<HTMLDivElement>(null);
    const { shopDetails } = useShop();
    const { isGstMode } = useTaxMode();
    const gstRates = normalizeGstRates(shopDetails.gstRates);
    const defaultGstRate = resolveDefaultGstRate(gstRates, shopDetails.defaultGstRate);
    const { hasCapability, loadingCapabilities, getCapabilitySource } = useTenantCapabilities();
    const canUseInventory = hasCapability('inventory_basic');
    const canBulkImport = hasCapability('inventory_bulk_import');
    const { state, showServerError, resetState } = useSystemState();
    const [search, setSearch] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);
    const sanitizeDecimalInput = (raw: string) => {
        const cleaned = raw.replace(/[^\d.]/g, '');
        const firstDot = cleaned.indexOf('.');
        const normalized = firstDot === -1
            ? cleaned
            : `${cleaned.slice(0, firstDot + 1)}${cleaned.slice(firstDot + 1).replace(/\./g, '')}`;
        const [intPart, decPart] = normalized.split('.');

        if (decPart !== undefined) {
            // Allow up to 6 decimal places for high precision items (e.g. 0.0011)
            return `${intPart}.${decPart.slice(0, 6)}`;
        }
        return intPart;
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');

        reader.onload = (evt) => {
            const data = evt.target?.result;
            let rows: any[] = [];

            if (file.name.endsWith('.xml')) {
                // Parse Tally XML
                const content = data as string;
                const parser = new DOMParser();
                const xmlDoc = parser.parseFromString(content, "text/xml");
                const stockItems = xmlDoc.getElementsByTagName("STOCKITEM");
                const parsedData = Array.from(stockItems).map((item, index) => {
                    const name = item.getAttribute("NAME") || `Item ${index}`;
                    const openingRateStr = item.getElementsByTagName("OPENINGRATE")[0]?.textContent || "0";
                    const openingBalStr = item.getElementsByTagName("OPENINGBALANCE")[0]?.textContent || "0";
                    const price = parseFloat(openingRateStr.split('/')[0]) || 0;
                    const stock = parseFloat(openingBalStr.split(' ')[0]) || 0;
                    return {
                        name,
                        price: Math.abs(price),
                        stock: Math.abs(stock),
                        unit: item.getElementsByTagName("BASEUNITS")[0]?.textContent || "PCS"
                    };
                });
                setPreviewData(parsedData);
                return;
            } else if (isExcel) {
                const workbook = XLSX.read(data, { type: 'binary' });
                const firstSheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[firstSheetName];
                rows = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
            } else {
                // Parse CSV
                rows = parseCSV(data as string);
            }

            const normalizeHeader = (value: any) =>
                String(value || '')
                    .toLowerCase()
                    .trim()
                    .replace(/[^a-z0-9]/g, '');

            const headerRowsToCheck = Math.min(rows.length, 8);
            let headerRowIndex = -1;
            for (let r = 0; r < headerRowsToCheck; r++) {
                const candidateHeaders = (rows[r] || []).map((h: any) =>
                    normalizeHeader(h),
                );
                const hasName = candidateHeaders.some(
                    (h: string) =>
                        h.includes('name') || h.includes('item') || h.includes('product'),
                );
                const hasPrice = candidateHeaders.some(
                    (h: string) =>
                        h.includes('price') || h.includes('rate') || h.includes('selling'),
                );
                if (hasName && hasPrice) {
                    headerRowIndex = r;
                    break;
                }
            }

            const headersRaw =
                headerRowIndex !== -1 ? rows[headerRowIndex] || [] : rows[0] || [];
            const headers = headersRaw.map((h: any) => normalizeHeader(h));

            const findHeaderIndex = (matcher: (h: string) => boolean) =>
                headers.findIndex((h: string) => matcher(h));

            const nameIdx = findHeaderIndex(
                (h) =>
                    (h.includes('name') || h.includes('item') || h.includes('product')) &&
                    !h.includes('code') && !h.includes('sku') && !h.includes('id') && !h.includes('num'),
            );
            const skuIdx = findHeaderIndex(
                (h) =>
                    !h.includes('hsn') &&
                    !h.includes('sac') &&
                    !h.includes('name') &&
                    (h === 'sku' ||
                        h.includes('material') ||
                        h.includes('itemcode') ||
                        h.includes('productcode') ||
                        h.includes('skucode') ||
                        h.includes('skuno') ||
                        h.includes('skunumber') ||
                        h === 'code'),
            );
            const hsnIdx = findHeaderIndex(
                (h) =>
                    h.includes('hsn') ||
                    h.includes('sac') ||
                    h.includes('hsncode') ||
                    h.includes('hsnsac') ||
                    h.includes('hsnno') ||
                    h.includes('saccode'),
            );
            const priceIdx = findHeaderIndex(
                (h) =>
                    h.includes('price') ||
                    h.includes('rate') ||
                    h.includes('selling') ||
                    h.includes('mrp'),
            );
            const stockIdx = findHeaderIndex(
                (h) =>
                    h.includes('stock') ||
                    h.includes('qty') ||
                    h.includes('quantity') ||
                    h.includes('balance'),
            );
            const unitIdx = findHeaderIndex(
                (h) => h.includes('unit') || h.includes('uom') || h.includes('measure'),
            );
            const purchasePriceIdx = findHeaderIndex(
                (h) =>
                    h.includes('purchase') ||
                    h.includes('buy') ||
                    h.includes('cost') ||
                    h.includes('buying') ||
                    h.includes('standard'),
            );

            const isHeaderMissing = headerRowIndex === -1 || nameIdx === -1 || priceIdx === -1;
            const startIdx = isHeaderMissing ? 0 : headerRowIndex + 1;

            const parsedData = rows.slice(startIdx).map((row: any) => {
                const hasSixColumnsLayout = isHeaderMissing && row.length >= 6;
                const name = nameIdx !== -1 ? row[nameIdx] : row[0];
                const sku = skuIdx !== -1 ? row[skuIdx] : (hasSixColumnsLayout ? row[1] : '');
                const hsn = hsnIdx !== -1 ? row[hsnIdx] : (hasSixColumnsLayout ? row[2] : '');
                const priceRaw =
                    priceIdx !== -1
                        ? row[priceIdx]
                        : hasSixColumnsLayout
                            ? row[3]
                            : row[2];
                const stockRaw =
                    stockIdx !== -1
                        ? row[stockIdx]
                        : hasSixColumnsLayout
                            ? row[4]
                            : row[3];
                const unit =
                    unitIdx !== -1
                        ? row[unitIdx]
                        : hasSixColumnsLayout
                            ? row[5]
                            : row[4] || 'PCS';

                let cleanName = name ? name.toString().trim() : '';

                // Clean price string (remove currency symbols, commas etc)
                let cleanPrice = priceRaw;
                if (typeof priceRaw === 'string') {
                    cleanPrice = priceRaw.replace(/[^0-9.-]/g, '');
                }
                const price = parseFloat(cleanPrice);
                const stock = parseFloat(stockRaw) || 0;

                // FIX: If product name is merged with stock (e.g., "Apple 100")
                if (cleanName && stockRaw && stockRaw.toString().length > 0) {
                    const stockStr = stockRaw.toString().trim();
                    // If it ends with the exact stock string, remove it
                    if (cleanName.endsWith(stockStr) && cleanName.length > stockStr.length) {
                        cleanName = cleanName.slice(0, -stockStr.length).trim();
                    }
                }

                if (!cleanName || isNaN(price)) return null;

                // Purchase Price Parsing
                let cleanPurchasePrice = purchasePriceIdx !== -1 ? row[purchasePriceIdx] : '0';
                if (typeof cleanPurchasePrice === 'string') {
                    cleanPurchasePrice = cleanPurchasePrice.replace(/[^0-9.-]/g, '');
                }
                const purchasePrice = parseFloat(cleanPurchasePrice) || 0;

                return {
                    name: cleanName,
                    sku: sku ? sku.toString().trim() : '',
                    hsn: hsn || '',
                    price: price,
                    purchasePrice: purchasePrice,
                    stock: stock,
                    unit: unit || 'PCS',
                    status: stock <= 10 ? 'Low Stock' : 'In Stock'
                };
            }).filter((item: any) => item !== null);

            if (parsedData.length === 0) {
                alert("No valid items found. Please ensure Name and Price columns are present.");
                setPreviewData(null);
            } else {
                setPreviewData(parsedData);
            }
        };

        reader.onerror = (err) => {
            console.error("FileReader error:", err);
            alert("Failed to read file");
        };

        if (isExcel) {
            reader.readAsBinaryString(file);
        } else {
            reader.readAsText(file);
        }
    };

    // Helper: Parse CSV with Quote Handling
    const parseCSV = (text: string) => {
        const rows = [];
        let currentRow = [];
        let currentField = '';
        let insideQuotes = false;

        for (let i = 0; i < text.length; i++) {
            const char = text[i];
            const nextChar = text[i + 1];

            if (char === '"') {
                if (insideQuotes && nextChar === '"') {
                    currentField += '"';
                    i++; // Skip escaped quote
                } else {
                    insideQuotes = !insideQuotes;
                }
            } else if (char === ',' && !insideQuotes) {
                currentRow.push(currentField);
                currentField = '';
            } else if ((char === '\n' || char === '\r') && !insideQuotes) {
                if (currentField || currentRow.length > 0) {
                    currentRow.push(currentField);
                    rows.push(currentRow);
                }
                currentRow = [];
                currentField = '';
                if (char === '\r' && nextChar === '\n') i++; // Handle \r\n
            } else {
                currentField += char;
            }
        }
        if (currentField || currentRow.length > 0) {
            currentRow.push(currentField);
            rows.push(currentRow);
        }
        return rows;
    };

    // Data State
    const [products, setProducts] = useState<any[]>([]);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [valuation, setValuation] = useState<any>(null);
    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
    const didInitialFetchRef = useRef(false);

    const getToken = () => localStorage.getItem('token');

    const fetchItems = async () => {
        const token = getToken();
        if (!token) return;
        try {
            const res = await fetch(`${API_URL}/items`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                const globalThreshold = parseFloat(shopDetails.lowStockThreshold) || 0;

                const processedItems = data.map((item: any) => {
                    const threshold = item.lowStockThreshold !== null ? parseFloat(item.lowStockThreshold) : globalThreshold;
                    return {
                        ...item,
                        hsn: item.hsnCode,
                        status: parseFloat(item.stock) <= threshold ? 'Low Stock' : 'In Stock',
                        isLowStock: parseFloat(item.stock) <= threshold
                    };
                });

                // Sort: Low Stock Items first, then by createdAt desc
                processedItems.sort((a: any, b: any) => {
                    if (a.isLowStock && !b.isLowStock) return -1;
                    if (!a.isLowStock && b.isLowStock) return 1;
                    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
                });

                setProducts(processedItems);
            }
        } catch (e) {
            console.error("Failed to fetch items", e);
            showServerError();
        } finally {
            setLoading(false);
        }
    };

    const fetchValuation = async () => {
        const token = getToken();
        if (!token) return;
        try {
            const res = await fetch(`${API_URL}/items/valuation`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                setValuation(await res.json());
            }
        } catch (e) {
            console.error("Failed to fetch valuation", e);
        }
    };

    useEffect(() => {
        // Prevent duplicate initial API calls in React StrictMode dev double-mount.
        if (didInitialFetchRef.current) return;
        didInitialFetchRef.current = true;
        fetchItems();
        fetchValuation();
        fetchUQC();
    }, []);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (!importExportMenuRef.current) return;
            if (!importExportMenuRef.current.contains(event.target as Node)) {
                setShowImportMenu(false);
                setShowExportMenu(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const fetchUQC = async () => {
        const token = getToken();
        // Fallback data
        const fallbackUQC = [
            { code: 'PCS', description: 'Pieces' },
            { code: 'KGS', description: 'Kilograms' },
            { code: 'NOS', description: 'Numbers' },
            { code: 'BOX', description: 'Boxes' },
            { code: 'LTR', description: 'Litres' },
            { code: 'MTR', description: 'Meters' }
        ];

        try {
            console.log("Fetching UQC from", `${API_URL}/master/uqc`);
            const res = await fetch(`${API_URL}/master/uqc`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (res.ok) {
                const data = await res.json();
                console.log("UQC Data:", data);
                if (Array.isArray(data) && data.length > 0) {
                    setUqcList(data);
                } else {
                    console.warn("UQC List empty, using fallback");
                    setUqcList(fallbackUQC);
                }
            } else {
                console.error("UQC Fetch Failed", res.status);
                // Use fallback on 401 or other errors
                setUqcList(fallbackUQC);
            }
        } catch (e) {
            console.error("Failed to fetch UQC", e);
            setUqcList(fallbackUQC);
        }
    };

    const handleDelete = async (id: string) => {
        const confirmed = await appConfirm('Delete this item?', {
            title: 'Delete Item',
            confirmLabel: 'Delete',
            intent: 'danger',
        });
        if (!confirmed) return;

        const token = getToken();
        try {
            const res = await fetch(`${API_URL}/items/${id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                setProducts(prev => prev.filter(p => p.id !== id));
            } else {
                showServerError("Failed to delete item.");
            }
        } catch (e) {
            console.error(e);
            showServerError();
        }
    };


    // ... imports
    const [hsnSuggestions, setHsnSuggestions] = useState<any[]>([]);
    const [showHsnDropdown, setShowHsnDropdown] = useState(false);
    const [uqcList, setUqcList] = useState<any[]>([]);
    const [editingId, setEditingId] = useState<string | null>(null);

    // Add Item Inputs State
    const [newItem, setNewItem] = useState({
        name: '',
        sku: '', // Material Code
        hsnCode: '',
        unit: '', // Sales/Base Unit
        purchaseUnit: '',
        conversionFactor: '1',
        price: '',
        purchasePrice: '', // Added Purchase Price (standardCost)
        stock: '',
        taxRate: isGstMode ? String(defaultGstRate) : '0',
        defaultDiscountType: 'NONE' as 'NONE' | 'PERCENT' | 'AMOUNT',
        defaultDiscountValue: '',
        lowStockThreshold: '', // Item specific threshold
        itemType: 'GOOD' as 'GOOD' | 'SERVICE',
        trackingType: 'NONE' as 'NONE' | 'BATCH' | 'SERIAL',
        isActive: true
    });

    // Helper: Fetch HSN/SAC
    const handleHsnSearch = async (val: string) => {
        if (!isGstMode) {
            return;
        }
        setNewItem(prev => ({ ...prev, hsnCode: val }));
        if (val.length < 2) {
            setHsnSuggestions([]);
            setShowHsnDropdown(false);
            return;
        }

        const token = getToken();
        try {
            // Pass type param (GOOD or SERVICE)
            const res = await fetch(`${API_URL}/master/hsn?q=${val}&type=${newItem.itemType}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setHsnSuggestions(data);
                setShowHsnDropdown(true);
            }
        } catch (e) {
            console.error("HSN/SAC fetch error", e);
        }
    };

    const selectHSN = (hsn: any) => {
        if (!isGstMode) return;
        const parsedRate = normalizeGstRate(hsn?.gstRate);
        setNewItem(prev => ({
            ...prev,
            hsnCode: hsn.code,
            taxRate: String(parsedRate ?? defaultGstRate), // Auto-fill GST
        }));
        setShowHsnDropdown(false);
    };

    const handleSaveItem = async () => {
        if (!newItem.name || !newItem.price || !newItem.purchasePrice) {
            alert("Name, Sales Price, and Purchase Price are required");
            return;
        }

        const parsedPrice = parseFloat(newItem.price);
        const parsedPurchasePrice = parseFloat(newItem.purchasePrice);
        const parsedStock = newItem.stock ? parseFloat(newItem.stock) : 0;
        const parsedThreshold = newItem.lowStockThreshold ? parseFloat(newItem.lowStockThreshold) : null;
        const normalizedDefaultDiscountType = String(newItem.defaultDiscountType || 'NONE').toUpperCase() as 'NONE' | 'PERCENT' | 'AMOUNT';
        const parsedDefaultDiscountValue = newItem.defaultDiscountValue ? parseFloat(newItem.defaultDiscountValue) : 0;

        if (isNaN(parsedPrice) || parsedPrice < 0) {
            alert("Sales price cannot be negative");
            return;
        }
        if (isNaN(parsedPurchasePrice) || parsedPurchasePrice < 0) {
            alert("Purchase price cannot be negative");
            return;
        }
        if (isNaN(parsedStock) || parsedStock < 0) {
            alert("Opening stock cannot be negative");
            return;
        }
        if (parsedThreshold !== null && (isNaN(parsedThreshold) || parsedThreshold < 0)) {
            alert("Low stock threshold cannot be negative");
            return;
        }
        if (isNaN(parsedDefaultDiscountValue) || parsedDefaultDiscountValue < 0) {
            alert("Default discount cannot be negative");
            return;
        }
        if (normalizedDefaultDiscountType === 'PERCENT' && parsedDefaultDiscountValue > 100) {
            alert("Default discount percentage cannot exceed 100");
            return;
        }

        const token = getToken();
        try {
            const url = editingId ? `${API_URL}/items/${editingId}` : `${API_URL}/items`;
            const method = editingId ? 'PUT' : 'POST';

            const res = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    name: newItem.name,
                    sku: newItem.sku,
                    hsnCode: isGstMode ? newItem.hsnCode : null,
                    unit: newItem.unit || 'PCS',
                    purchaseUnit: newItem.purchaseUnit || newItem.unit || 'PCS',
                    conversionFactor: parseFloat(newItem.conversionFactor) || 1,
                    price: parsedPrice,
                    standardCost: parsedPurchasePrice,
                    taxRate: isGstMode ? (parseFloat(newItem.taxRate) || 0) : 0,
                    stock: parsedStock,
                    defaultDiscountType: parsedDefaultDiscountValue > 0 ? normalizedDefaultDiscountType : 'NONE',
                    defaultDiscountValue: parsedDefaultDiscountValue > 0 ? parsedDefaultDiscountValue : 0,
                    lowStockThreshold: parsedThreshold,
                    trackingType: newItem.trackingType,
                    isActive: newItem.isActive
                })
            });

            if (res.ok) {
                setShowAdd(false);
                setEditingId(null);
                setNewItem({
                    name: '',
                    sku: '',
                    hsnCode: '',
                    unit: '',
                    purchaseUnit: '',
                    conversionFactor: '1',
                    price: '',
                    purchasePrice: '',
                    stock: '',
                    taxRate: isGstMode ? String(defaultGstRate) : '0',
                    defaultDiscountType: 'NONE',
                    defaultDiscountValue: '',
                    lowStockThreshold: '',
                    itemType: 'GOOD',
                    trackingType: 'NONE',
                    isActive: true
                });
                fetchItems(); // Refresh list
            } else {
                alert("Failed to save item");
            }
        } catch (e) {
            console.error(e);
            alert("Error saving item");
        }
    };


    const handleBulkImport = async () => {
        if (!previewData || previewData.length === 0) return;

        const token = getToken();
        if (!token) return;
        setIsImporting(true);
        try {
            const hsnRateMap = new Map<string, number>();
            const uniqueHsnCodes = isGstMode
                ? Array.from(
                    new Set(
                        previewData
                            .map((item) => (item.hsn ? String(item.hsn).trim() : ''))
                            .filter(Boolean),
                    ),
                )
                : [];
            if (isGstMode && uniqueHsnCodes.length > 0) {
                await Promise.all(
                    uniqueHsnCodes.map(async (hsnCode) => {
                        try {
                            const hsnRes = await fetch(`${API_URL}/master/hsn/${hsnCode}?type=GOOD`, {
                                headers: { 'Authorization': `Bearer ${token}` }
                            });
                            if (!hsnRes.ok) return;
                            const hsnData = await hsnRes.json();
                            const rate = Number.parseFloat(String(hsnData?.gstRate ?? 0));
                            if (Number.isFinite(rate)) {
                                hsnRateMap.set(hsnCode, rate);
                            }
                        } catch (err) {
                            console.warn(`Failed to fetch GST rate for HSN ${hsnCode}:`, err);
                        }
                    }),
                );
            }

            const itemsToImport = previewData.map((item) => {
                const hsnCode = item.hsn ? String(item.hsn).trim() : '';
                const taxRate = isGstMode
                    ? (hsnCode
                        ? Number(hsnRateMap.get(hsnCode) || defaultGstRate)
                        : defaultGstRate)
                    : 0;

                return {
                    name: item.name,
                    sku: item.sku ? String(item.sku) : null,
                    hsnCode: isGstMode ? (hsnCode || null) : null,
                    price: parseFloat(item.price),
                    standardCost: parseFloat(item.purchasePrice) || 0,
                    stock: parseFloat(item.stock),
                    unit: item.unit || 'PCS',
                    taxRate // Auto-filled from HSN master
                };
            });

            // Use different endpoint based on import mode
            const endpoint = importMode === 'update' ? `${API_URL}/items/bulk-update` : `${API_URL}/items/bulk`;

            const res = await fetch(endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(itemsToImport)
            });

            if (res.ok) {
                const itemsWithGst = itemsToImport.filter(i => i.taxRate > 0).length;
                const result = await res.json();

                if (importMode === 'update') {
                    alert(`✅ Update Complete!\n\n` +
                        `Updated: ${result.updated} items\n` +
                        `Not Found: ${result.notFound} items\n` +
                        `${isGstMode ? `GST Rates Auto-filled: ${itemsWithGst} items` : 'Tax Mode: Non-GST (rates set to 0)'}`);
                } else {
                    alert(`✅ Import Complete!\n\n` +
                        `Imported: ${itemsToImport.length} items\n` +
                        `${isGstMode ? `GST Rates Auto-filled: ${itemsWithGst} items` : 'Tax Mode: Non-GST (rates set to 0)'}`);
                }

                setShowImport(false);
                setPreviewData(null);
                fetchItems();
            } else {
                let errorMsg = "Failed to import items";
                try {
                    const errorData = await res.json();
                    errorMsg = errorData.message || errorMsg;
                } catch (err) {
                    errorMsg = `Server Error: ${res.status} ${res.statusText}`;
                }
                alert(errorMsg);
            }
        } catch (e) {
            console.error(e);
            alert("Error importing items");
        } finally {
            setIsImporting(false);
        }
    };

    const handleBulkDelete = async () => {
        if (selectedIds.length === 0) return;
        const confirmed = await appConfirm(
            `Are you sure you want to delete ${selectedIds.length} items?`,
            {
                title: 'Bulk Delete Items',
                confirmLabel: 'Delete',
                intent: 'danger',
            },
        );
        if (!confirmed) return;

        const token = getToken();
        if (!token) return;

        try {
            const res = await fetch(`${API_URL}/items/bulk-delete`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ ids: selectedIds })
            });

            if (res.ok) {
                alert(`Successfully deleted ${selectedIds.length} items`);
                setSelectedIds([]);
                fetchItems();
            } else {
                alert("Failed to delete items");
            }
        } catch (e) {
            console.error(e);
            alert("An error occurred during bulk delete");
        }
    };

    const handleBulkExport = () => {
        if (selectedIds.length === 0) return;
        const selectedProducts = products.filter(p => selectedIds.includes(p.id));
        handleExport(selectedProducts);
    };

    const handleExport = (dataset = products) => {
        const headers = [
            "Name",
            "Material Code",
            ...(isGstMode ? ["HSN"] : []),
            "Price",
            "Stock",
            "Unit",
            "Default Discount Type",
            "Default Discount Value",
            "Status",
        ];

        // Helper to escape CSV fields
        const escapeCsv = (str: any) => {
            if (!str) return '';
            const val = String(str);
            if (val.includes(',') || val.includes('"') || val.includes('\n')) {
                return `"${val.replace(/"/g, '""')}"`;
            }
            return val;
        };

        const rows = dataset.map(p => [
            escapeCsv(p.name),
            escapeCsv(p.sku || ''),
            ...(isGstMode ? [escapeCsv(p.hsn || p.hsnCode || '')] : []),
            p.price,
            p.stock,
            escapeCsv(p.unit),
            escapeCsv(p.defaultDiscountType || 'NONE'),
            Number(p.defaultDiscountValue || 0),
            p.isActive === false ? "Inactive" : "Active"
        ]);
        const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", dataset.length === products.length ? "inventory.csv" : "selected_inventory.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleExportTally = () => {
        let xmlContent = `<ENVELOPE>\n <HEADER>\n  <TALLYREQUEST>Import Data</TALLYREQUEST>\n </HEADER>\n <BODY>\n  <IMPORTDATA>\n   <REQUESTDESC>\n    <REPORTNAME>All Masters</REPORTNAME>\n   </REQUESTDESC>\n   <REQUESTDATA>\n    <TALLYMESSAGE xmlns:UDF="TallyUDF">\n`;

        products.forEach(p => {
            xmlContent += `     <STOCKITEM NAME="${p.name}" RESERVEDNAME="">
      <NAME>${p.name}</NAME>
      <PARENT>Primary</PARENT>
      <CATEGORY></CATEGORY>
      <TAXCLASSIFICATIONNAME></TAXCLASSIFICATIONNAME>
      <COSTINGMETHOD>Avg. Cost</COSTINGMETHOD>
      <VALUATIONMETHOD>Avg. Price</VALUATIONMETHOD>
      <BASEUNITS>${p.unit}</BASEUNITS>
      <ADDITIONALUNITS></ADDITIONALUNITS>
      <OPENINGBALANCE>${p.stock} ${p.unit}</OPENINGBALANCE>
      <OPENINGVALUE>-${p.stock * p.price}</OPENINGVALUE>
      <OPENINGRATE>${p.price}/${p.unit}</OPENINGRATE>
     </STOCKITEM>\n`;
        });

        xmlContent += `    </TALLYMESSAGE>\n   </REQUESTDATA>\n  </IMPORTDATA>\n </BODY>\n</ENVELOPE>`;

        const blob = new Blob([xmlContent], { type: 'text/xml' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = "tally_inventory_master.xml";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
    };


    if (state === 'ERROR') {
        return (
            <div className="flex items-center justify-center h-full min-h-[400px]">
                <ErrorState onRetry={() => { resetState(); fetchItems(); }} />
            </div>
        );
    }

    if (!loadingCapabilities && !canUseInventory) {
        return (
            <ModuleLockedState
                moduleName="Inventory"
                reason="Your current plan does not include inventory access. Upgrade to continue."
            />
        );
    }

    const normalizeCodeSearch = (value: unknown) =>
        String(value ?? '')
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '');
    const lowerSearch = search.trim().toLowerCase();
    const normalizedSearch = normalizeCodeSearch(lowerSearch);
    const matchesProductSearch = (p: any) => {
        const name = String(p?.name || '').toLowerCase();
        const sku = String(p?.sku || '').toLowerCase();
        const hsn = String(p?.hsn || p?.hsnCode || '')
            .trim()
            .toLowerCase();
        const normalizedHsn = normalizeCodeSearch(hsn);
        return (
            name.includes(lowerSearch) ||
            sku.includes(lowerSearch) ||
            (isGstMode &&
                (hsn.includes(lowerSearch) ||
                    (normalizedSearch ? normalizedHsn.includes(normalizedSearch) : false)))
        );
    };
    const filteredProducts = products.filter(matchesProductSearch);

    const totalPages = Math.ceil(filteredProducts.length / pageSize);
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const paginatedProducts = filteredProducts.slice(startIndex, endIndex);

    useEffect(() => {
        setCurrentPage(1);
    }, [search]);

    const columns = [
        {
            header: (
                <input
                    type="checkbox"
                    checked={filteredProducts.length > 0 && selectedIds.length === filteredProducts.length}
                    onChange={(e) => {
                        if (e.target.checked) {
                            setSelectedIds(filteredProducts.map(p => p.id));
                        } else {
                            setSelectedIds([]);
                        }
                    }}
                    className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                />
            ),
            accessorKey: "id" as const,
            className: "w-10",
            render: (row: any) => (
                <input
                    type="checkbox"
                    checked={selectedIds.includes(row.id)}
                    onChange={(e) => {
                        if (e.target.checked) {
                            setSelectedIds(prev => [...prev, row.id]);
                        } else {
                            setSelectedIds(prev => prev.filter(id => id !== row.id));
                        }
                    }}
                    className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                />
            )
        },
        { header: "Item Name", accessorKey: "name" as const, render: (row: any) => <div className="font-bold text-foreground">{row.name}</div> },
        { header: "Material Code", accessorKey: "sku" as const, render: (row: any) => <span className="text-xs font-mono text-muted">{row.sku || '-'}</span> },
        ...(isGstMode
            ? [{
                header: "HSN Code",
                accessorKey: "hsn" as const,
                render: (row: any) => <span className="font-mono text-xs px-2 py-1 rounded bg-[var(--glass-border)] text-muted">{row.hsn || '-'}</span>
            }]
            : []),
        { header: "Sales Price", accessorKey: "price" as const, render: (row: any) => `₹ ${row.price}` },
        { header: "Last Price", accessorKey: "standardCost" as const, render: (row: any) => <span className="font-semibold text-muted">₹ {row.standardCost || '0.00'}</span> },
        { header: "Avg. Cost", accessorKey: "averageCost" as const, render: (row: any) => <span className="font-bold text-success">₹ {row.averageCost || row.standardCost || '0.00'}</span> },
        {
            header: "Default Discount",
            render: (row: any) => {
                const type = String(row.defaultDiscountType || 'NONE').toUpperCase();
                const value = Number(row.defaultDiscountValue || 0);
                if (!value || type === 'NONE') return '-';
                return type === 'PERCENT'
                    ? `${value.toFixed(2)}%`
                    : `₹ ${value.toFixed(2)}`;
            }
        },
        { header: "Current Stock", accessorKey: "stock" as const, render: (row: any) => <span>{row.stock} <span className="text-[11px] font-bold text-[var(--text-muted)] ml-1 uppercase">{row.unit || 'PCS'}</span></span> },
        {
            header: "Status",
            render: (row: any) => (
                <div className="flex flex-col gap-1">
                    <span className="px-2 py-0.5 rounded text-[11px] font-bold uppercase w-fit"
                        style={{
                            backgroundColor: row.isActive === false ? 'var(--hover-overlay)' : 'rgba(16, 185, 129, 0.1)',
                            color: row.isActive === false ? 'var(--text-muted)' : '#10B981'
                        }}>
                        {row.isActive === false ? 'Inactive' : 'Active'}
                    </span>
                    {row.isLowStock && (
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold uppercase bg-amber-500/10 text-amber-600 w-fit">
                            Low Stock
                        </span>
                    )}
                </div>
            )
        },
        {
            header: "Action",
            render: (row: any) => (
                <div className="flex gap-2">
                    <button
                        onClick={() => {
                            setEditingId(row.id);
                            setNewItem({
                                name: row.name,
                                sku: row.sku || '',
                                hsnCode: isGstMode ? (row.hsnCode || row.hsn || '') : '',
                                unit: row.unit,
                                purchaseUnit: row.purchaseUnit || '',
                                conversionFactor: String(row.conversionFactor || 1),
                                price: sanitizeDecimalInput(String(row.price || 0)),
                                purchasePrice: sanitizeDecimalInput(String(row.standardCost || 0)),
                                stock: sanitizeDecimalInput(String(row.stock || 0)),
                                taxRate: isGstMode
                                    ? String(row.taxRate || row.gstRate || defaultGstRate)
                                    : '0',
                                defaultDiscountType: String(row.defaultDiscountType || 'NONE').toUpperCase() as 'NONE' | 'PERCENT' | 'AMOUNT',
                                defaultDiscountValue: sanitizeDecimalInput(String(row.defaultDiscountValue || 0)),
                                lowStockThreshold: row.lowStockThreshold !== null
                                    ? sanitizeDecimalInput(String(row.lowStockThreshold || 0))
                                    : '',
                                itemType: row.hsnCode ? 'GOOD' : 'SERVICE', // Heuristic
                                trackingType: row.trackingType || 'NONE',
                                isActive: row.isActive ?? true
                            });
                            setShowAdd(true);
                        }}
                        className="p-1.5 hover:bg-gray-100 rounded text-primary transition-colors"
                        title="Edit Item"
                    >
                        <Edit size={16} />
                    </button>
                    <button
                        onClick={() => handleDelete(row.id)}
                        className="p-1.5 hover:bg-danger/10 rounded text-danger transition-colors"
                        title="Delete Item"
                    >
                        <Trash2 size={16} />
                    </button>
                </div>
            )
        }
    ];
    const lowStockCount = products.filter((p) => p.isLowStock).length;
    const inventoryBulkImportSource = getCapabilitySource('inventory_bulk_import');
    const inventoryImportBlockedReason = loadingCapabilities
        ? 'Checking your plan permissions for import...'
        : inventoryBulkImportSource === 'override'
            ? 'Inventory import is blocked by admin override for your tenant.'
            : hasCapability('inventory_advanced')
                ? 'Inventory import is blocked because your plan has advanced inventory but not bulk-import entitlement.'
                : 'Inventory import requires Inventory Pro Pack or a plan that includes Inventory Bulk Import.';

    return (
        <div className="relative">
            {/* Bulk Import Modal handled by PortalModal */}
            <PortalModal isOpen={showImport} onClose={() => { if (!isImporting) { setShowImport(false); setPreviewData(null); } }}>
                <div className="relative w-full md:w-screen md:max-w-lg my-auto">
                    <div className="shadow-2xl border-none overflow-auto flex flex-col max-h-[90vh] bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl shadow-sm">
                        <div className="px-6 py-4 border-b border-border flex justify-between items-center bg-surface">
                            <h2 className="font-bold text-lg text-foreground">
                                Import {importType === 'csv' ? 'Excel / CSV' : 'Tally XML'}
                            </h2>
                            <button
                                disabled={isImporting}
                                onClick={() => { if (!isImporting) { setShowImport(false); setPreviewData(null); } }}
                                className="text-muted hover:text-danger transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto custom-scrollbar flex-1">
                            {!previewData ? (
                                <div className="text-center space-y-6">
                                    <div className="w-20 h-20 bg-success/10 rounded-full flex items-center justify-center mx-auto text-success">
                                        <Download size={40} />
                                    </div>

                                    <div className="space-y-2">
                                        <h4 className="text-lg font-bold text-foreground">Step 1: Upload File</h4>
                                        <p className="text-sm text-muted">
                                            Select {importType === 'csv' ? 'Inventory CSV/Excel' : 'Tally XML'} from your device
                                        </p>
                                    </div>

                                    {/* Important Message */}
                                    <div className="bg-amber-50 border border-amber-100 p-4 rounded-xl text-left">
                                        <div className="flex items-center gap-2 mb-2">
                                            <span className="text-amber-600 font-bold text-[11px] uppercase tracking-wider">⚠️ Important Tip</span>
                                        </div>
                                        <p className="text-xs text-amber-800 leading-relaxed">
                                            For seamless matching, ensure your file includes columns named <span className="font-bold decoration-amber-500/30 underline">&quot;Name&quot;</span> and <span className="font-bold decoration-amber-500/30 underline">&quot;Price&quot;</span>.
                                        </p>
                                    </div>

                                    {/* Import Mode Selection */}
                                    <div className="space-y-3">
                                        <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider block text-left">Import Mode</label>
                                        <div className="grid grid-cols-2 gap-3">
                                            <button
                                                type="button"
                                                onClick={() => setImportMode('create')}
                                                className={`p-4 rounded-xl border-2 text-left transition-all ${importMode === 'create' ? 'border-emerald-500 bg-success/10' : 'border-gray-100 hover:border-emerald-100 hover:bg-surface'}`}
                                            >
                                                <div className={`font-bold text-sm ${importMode === 'create' ? 'text-emerald-700' : 'text-foreground'}`}>Create New</div>
                                                <div className="text-[11px] text-[var(--text-muted)] mt-0.5">Add as new items</div>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setImportMode('update')}
                                                className={`p-4 rounded-xl border-2 text-left transition-all ${importMode === 'update' ? 'border-blue-500 bg-primary/10' : 'border-gray-100 hover:border-blue-100 hover:bg-surface'}`}
                                            >
                                                <div className={`font-bold text-sm ${importMode === 'update' ? 'text-blue-700' : 'text-foreground'}`}>Update Existing</div>
                                                <div className="text-[11px] text-[var(--text-muted)] mt-0.5">Match by name</div>
                                            </button>
                                        </div>
                                    </div>

                                    <div className="pt-4">
                                        <input
                                            type="file"
                                            accept={importType === 'csv' ? ".csv,.xlsx,.xls" : ".xml"}
                                            onChange={handleFileUpload}
                                            className="hidden"
                                            id="import-input-primary"
                                        />
                                        <label
                                            htmlFor="import-input-primary"
                                            className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-3 rounded-xl font-bold cursor-pointer transition-all active:scale-95 shadow-lg shadow-emerald-200"
                                        >
                                            <FileText size={18} />
                                            Select File
                                        </label>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {isImporting && (
                                        <div className="p-3 bg-primary/10 border border-blue-100 rounded-lg flex items-center gap-3">
                                            <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                                            <p className="text-xs font-bold text-blue-700">Importing items. Please wait...</p>
                                        </div>
                                    )}
                                    <div className="p-3 bg-success/10 border border-emerald-100 rounded-lg flex items-center gap-3">
                                        <div className="w-6 h-6 bg-emerald-500 text-white rounded-full flex items-center justify-center">
                                            <CheckCircle size={14} />
                                        </div>
                                        <p className="text-xs font-bold text-emerald-700">{previewData.length} items found in file</p>
                                    </div>

                                    <div className="border border-gray-100 rounded-xl overflow-auto shadow-inner bg-background">
                                        <div className="max-h-64 overflow-y-auto custom-scrollbar">
                                            <table className="w-full text-left text-[11px]">
                                                <thead className="sticky top-0 bg-surface border-b border-gray-100">
                                                    <tr>
                                                        <th className="px-4 py-2.5 text-muted font-bold uppercase tracking-wider">Item Name</th>
                                                        <th className="px-4 py-2.5 text-muted font-bold uppercase tracking-wider text-center">SKU</th>
                                                        {isGstMode && (
                                                            <th className="px-4 py-2.5 text-muted font-bold uppercase tracking-wider text-center">HSN</th>
                                                        )}
                                                        <th className="px-4 py-2.5 text-muted font-bold uppercase tracking-wider text-right">Sales Price</th>
                                                        <th className="px-4 py-2.5 text-muted font-bold uppercase tracking-wider text-right">Purchase Price</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-50">
                                                    {previewData.slice(0, 100).map((item, i) => (
                                                        <tr key={i} className="hover:bg-surface/50 transition-colors">
                                                            <td className="px-4 py-2 text-foreground font-medium truncate max-w-[200px]">{item.name}</td>
                                                            <td className="px-4 py-2 text-muted text-center font-mono text-[11px]">{item.sku || '-'}</td>
                                                            {isGstMode && (
                                                                <td className="px-4 py-2 text-muted text-center font-mono text-[11px]">{item.hsn || '-'}</td>
                                                            )}
                                                            <td className="px-4 py-2 text-foreground text-right font-medium">₹{item.price}</td>
                                                            <td className="px-4 py-2 text-success text-right font-bold">₹{item.purchasePrice}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                    {previewData.length > 100 && (
                                        <p className="text-[11px] text-[var(--text-muted)] text-center italic">Showing first 100 of {previewData.length} items</p>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="px-6 py-4 bg-surface border-t border-gray-100 flex justify-end gap-3">
                            <button
                                disabled={isImporting}
                                onClick={() => { setShowImport(false); setPreviewData(null); }}
                                className="px-4 py-2 text-sm font-bold text-muted hover:text-foreground hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                Cancel
                            </button>
                            {previewData && (
                                <Button variant="cosmos" onClick={handleBulkImport} leftIcon={<CheckCircle size={16} />} disabled={isImporting}>
                                    {isImporting ? 'Importing...' : 'Import Now'}
                                </Button>
                            )}
                        </div>
                    </div>
                </div>
            </PortalModal>

            <div className="rounded-xl border p-5 md:p-6 admin-card-hover mb-6" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--card-bg)' }}>
                <div className="flex items-start justify-between gap-4 mb-4">
                    <div>
                        <h1 className="text-base font-black admin-section-title" style={{ color: 'var(--primary)' }}>Inventory</h1>
                        <p className="text-sm admin-section-subtitle">Manage products, stock levels, and bulk import/export operations.</p>
                    </div>
                    <div className="hidden md:flex gap-2">
                        <span className="rounded-lg border px-3 py-1.5 text-xs font-semibold" style={{ borderColor: 'var(--card-border)', color: 'var(--text-secondary)' }}>
                            Items: {products.length}
                        </span>
                        <span className="rounded-lg border px-3 py-1.5 text-xs font-semibold border-amber-500/30 text-amber-600">
                            Low stock: {lowStockCount}
                        </span>
                    </div>
                </div>

                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div className="flex flex-wrap gap-2 p-1 bg-surface rounded-xl border border-border">
                        <button
                            onClick={() => setActiveTab('products')}
                            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'products' ? 'bg-emerald-600 text-white shadow-lg' : 'hover:bg-surface text-muted'}`}
                        >
                            <Package size={18} />
                            Products
                        </button>
                        <button
                            onClick={() => setActiveTab('flow')}
                            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'flow' ? 'bg-primary text-white shadow-lg' : 'hover:bg-surface text-muted'}`}
                        >
                            <History size={18} />
                            Inventory Flow
                        </button>
                        <button
                            onClick={() => setActiveTab('stock')}
                            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'stock' ? 'bg-indigo-600 text-white shadow-lg' : 'hover:bg-surface text-muted'}`}
                        >
                            <Database size={16} />
                            Stock Adjustments
                        </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        {activeTab === 'products' ? (
                            <>
                                <div className="flex gap-3" ref={importExportMenuRef}>
                                    {canBulkImport && (
                                        <div className="relative">
                                            <Button
                                                variant="ghost"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setShowImportMenu(prev => !prev);
                                                    setShowExportMenu(false);
                                                }}
                                                className="bg-background border border-border text-foreground hover:bg-surface"
                                                leftIcon={<Download size={16} />}
                                            >
                                                Import
                                            </Button>
                                            {showImportMenu && (
                                                <div className="absolute top-full right-0 mt-2 w-48 bg-background rounded-lg shadow-xl border border-gray-100 p-2 z-[110] animate-fade-in">
                                                    <button
                                                        className="w-full text-left px-3 py-2 text-sm text-foreground hover:bg-surface rounded flex items-center gap-2"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setImportType('csv');
                                                            setShowImport(true);
                                                            setShowImportMenu(false);
                                                        }}
                                                    >
                                                        <FileText size={16} className="text-success" />
                                                        CSV / Excel
                                                    </button>
                                                    <button
                                                        className="w-full text-left px-3 py-2 text-sm text-foreground hover:bg-surface rounded flex items-center gap-2"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setImportType('xml');
                                                            setShowImport(true);
                                                            setShowImportMenu(false);
                                                        }}
                                                    >
                                                        <Box size={16} className="text-primary" />
                                                        Tally XML
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    <div className="relative">
                                        <Button
                                            variant="ghost"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setShowExportMenu(prev => !prev);
                                                setShowImportMenu(false);
                                            }}
                                            className="bg-background border border-border text-foreground hover:bg-surface"
                                            leftIcon={<Upload size={16} />}
                                        >
                                            Export
                                        </Button>
                                        {showExportMenu && (
                                            <div className="absolute top-full right-0 mt-2 w-48 bg-background rounded-lg shadow-xl border border-gray-100 p-2 z-[100] animate-fade-in">
                                                <button
                                                    className="w-full text-left px-3 py-2 text-sm text-foreground hover:bg-surface rounded flex items-center gap-2"
                                                    onClick={() => {
                                                        handleExport();
                                                        setShowExportMenu(false);
                                                    }}
                                                >
                                                    <FileText size={16} className="text-success" />
                                                    CSV / Excel
                                                </button>
                                                <button
                                                    className="w-full text-left px-3 py-2 text-sm text-foreground hover:bg-surface rounded flex items-center gap-2"
                                                    onClick={() => {
                                                        handleExportTally();
                                                        setShowExportMenu(false);
                                                    }}
                                                >
                                                    <Box size={16} className="text-primary" />
                                                    Tally XML
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <Button
                                    variant="cosmos"
                                    leftIcon={<Plus size={16} />}
                                    onClick={() => {
                                        setEditingId(null);
                                        setNewItem({
                                            name: '',
                                            sku: '',
                                            hsnCode: '',
                                            unit: '',
                                            purchaseUnit: '',
                                            conversionFactor: '1',
                                            price: '',
                                            purchasePrice: '',
                                            stock: '',
                                            taxRate: isGstMode ? String(defaultGstRate) : '0',
                                            defaultDiscountType: 'NONE',
                                            defaultDiscountValue: '',
                                            lowStockThreshold: '',
                                            itemType: 'GOOD',
                                            trackingType: 'NONE',
                                            isActive: true
                                        });
                                        setShowAdd(true);
                                    }}
                                >
                                    Add New Item
                                </Button>
                            </>
                        ) : (
                            <div className="flex items-center gap-2 text-muted bg-surface px-4 py-2 rounded-xl border border-border">
                                <History size={16} className="text-primary" />
                                <span className="text-sm font-bold uppercase tracking-wider">
                                    {activeTab === 'flow' ? 'Inventory Flow History' : 'Stock Adjustments'}
                                </span>
                            </div>
                        )}
                    </div>
                </div>
            </div>
            {activeTab === 'products' && !canBulkImport && (
                <div className="mb-4 rounded-xl border border-amber-300/60 bg-amber-500/10 px-4 py-3 text-amber-800">
                    <div className="flex items-start gap-2">
                        <Lock size={16} className="mt-0.5 shrink-0" />
                        <div>
                            <p className="text-sm font-semibold">Import is currently blocked</p>
                            <p className="text-xs mt-1">{inventoryImportBlockedReason}</p>
                            {!loadingCapabilities && (
                                <button
                                    type="button"
                                    onClick={() => window.location.assign('/portal/subscription')}
                                    className="mt-2 text-xs font-semibold underline"
                                >
                                    View plans
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Stock Valuation Summary */}
            {activeTab === 'products' && valuation && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                    <div className="bg-background p-4 rounded-xl border border-border">
                        <p className="text-xs text-muted uppercase tracking-wider font-semibold">Stock Value</p>
                        <p className="text-base font-black text-foreground mt-1">
                            {valuation.totalStockValue?.toLocaleString('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0 }) ?? '—'}
                        </p>
                    </div>
                    <div className="bg-background p-4 rounded-xl border border-border">
                        <p className="text-xs text-muted uppercase tracking-wider font-semibold">Items in Stock</p>
                        <p className="text-base font-black text-foreground mt-1">{valuation.totalItems ?? 0}</p>
                    </div>
                    <div className="bg-background p-4 rounded-xl border border-border">
                        <p className="text-xs text-muted uppercase tracking-wider font-semibold">Low Stock</p>
                        <p className={`text-base font-black mt-1 ${valuation.lowStockCount > 0 ? 'text-amber-500' : 'text-foreground'}`}>
                            {valuation.lowStockCount ?? 0}
                        </p>
                    </div>
                    <div className="bg-background p-4 rounded-xl border border-border">
                        <p className="text-xs text-muted uppercase tracking-wider font-semibold">Dead Stock (90d)</p>
                        <p className={`text-base font-black mt-1 ${valuation.deadStockCount > 0 ? 'text-danger' : 'text-foreground'}`}>
                            {valuation.deadStockCount ?? 0}
                        </p>
                    </div>
                </div>
            )}

            {/* Actions Bar (Products only) */}
            {activeTab === 'products' && (
                <div className="flex items-center justify-between mb-6 bg-background p-3 rounded-xl border border-border">
                    <div className="relative flex-1 max-w-md">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={18} />
                        <input
                            type="text"
                            placeholder="Search inventory..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full pl-12 pr-4 py-2 bg-surface border-none rounded-lg text-sm focus:ring-4 focus:ring-[var(--primary)]/10 focus:border-[var(--primary)] outline-none"
                        />
                    </div>

                    {selectedIds.length > 0 && (
                        <div className="flex items-center gap-3 ml-4 animate-fade-in px-4 py-2 bg-success/10/50 rounded-lg border border-emerald-100">
                            <div className="flex flex-col">
                                <span className="text-sm font-bold text-emerald-700">{selectedIds.length} items</span>
                                <button onClick={() => setSelectedIds([])} className="text-[11px] text-[var(--primary)] hover:underline text-left font-medium">Clear</button>
                            </div>
                            <div className="h-6 w-px bg-emerald-200 mx-1" />
                            <Button
                                variant="primary"
                                size="sm"
                                className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-md font-bold h-9"
                                onClick={handleBulkExport}
                                leftIcon={<Upload size={14} />}
                            >
                                Export Selected
                            </Button>
                            <Button
                                variant="danger"
                                size="sm"
                                className="shadow-md font-bold h-9"
                                onClick={handleBulkDelete}
                                leftIcon={<Trash2 size={14} />}
                            >
                                Delete Selected
                            </Button>
                        </div>
                    )}

                    {products.length > 0 && (
                        <button
                            onClick={() => {
                                const filteredIds = products
                                    .filter(matchesProductSearch)
                                    .map(p => p.id);

                                if (selectedIds.length === filteredIds.length) {
                                    setSelectedIds([]);
                                } else {
                                    setSelectedIds(filteredIds);
                                }
                            }}
                            className="text-xs font-bold text-success hover:text-emerald-700 transition-colors ml-4"
                        >
                            {selectedIds.length > 0 && selectedIds.length === products.filter(matchesProductSearch).length
                                ? 'DESELECT ALL'
                                : 'SELECT ALL'}
                        </button>
                    )}
                </div>
            )}

            {/* Add Item Modal */}
            <PortalModal isOpen={showAdd} onClose={() => { setShowAdd(false); setEditingId(null); }}>
                <div className="relative w-full max-w-2xl my-auto p-4">
                    <div className="shadow-2xl border-none overflow-auto flex flex-col max-h-[90vh] bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl shadow-sm">
                        <div className="px-6 py-4 border-b border-border flex justify-between items-center bg-surface">
                            <h2 className="font-bold text-lg text-foreground">
                                {editingId ? 'Edit Product' : 'Add New Product'}
                            </h2>
                            <button onClick={() => { setShowAdd(false); setEditingId(null); }} className="text-muted hover:text-danger transition-colors">
                                <X size={20} />
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto overflow-x-hidden custom-scrollbar flex-1">
                            <div className="space-y-5">
                                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                                    <div className="flex bg-gray-100 p-1 rounded-lg">
                                        <button
                                            onClick={() => setNewItem({ ...newItem, itemType: 'GOOD', hsnCode: '' })}
                                            className={`px-4 py-1.5 text-xs font-bold rounded-md transition-all ${newItem.itemType === 'GOOD' ? 'bg-background text-success shadow-sm' : 'text-muted hover:text-foreground'}`}
                                        >
                                            Goods
                                        </button>
                                        <button
                                            onClick={() => setNewItem({ ...newItem, itemType: 'SERVICE', hsnCode: '' })}
                                            className={`px-4 py-1.5 text-xs font-bold rounded-md transition-all ${newItem.itemType === 'SERVICE' ? 'bg-background text-success shadow-sm' : 'text-muted hover:text-foreground'}`}
                                        >
                                            Service
                                        </button>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                                        <span className="text-[11px] font-bold uppercase text-muted">Status</span>
                                        <div className="flex bg-gray-100 p-1 rounded-lg">
                                            <button
                                                type="button"
                                                onClick={() => setNewItem({ ...newItem, isActive: true })}
                                                className={`px-3 py-1.5 text-[11px] font-bold rounded-md transition-all ${newItem.isActive ? 'bg-background text-success shadow-sm' : 'text-muted hover:text-foreground'}`}
                                            >
                                                Active
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setNewItem({ ...newItem, isActive: false })}
                                                className={`px-3 py-1.5 text-[11px] font-bold rounded-md transition-all ${!newItem.isActive ? 'bg-background text-danger shadow-sm' : 'text-muted hover:text-foreground'}`}
                                            >
                                                Inactive
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <div>
                                        <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">Product Name *</label>
                                        <input
                                            className="w-full mt-1.5 bg-surface border border-border rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all"
                                            placeholder="Ex: Maggi Noodles"
                                            value={newItem.name}
                                            onChange={e => setNewItem({ ...newItem, name: e.target.value })}
                                            autoFocus
                                        />
                                    </div>

                                    <div className={`grid grid-cols-1 ${isGstMode ? 'md:grid-cols-2' : ''} gap-4 items-end`}>
                                        <div>
                                            <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">Material Code (SKU)</label>
                                            <input
                                                className="w-full mt-1.5 bg-surface border border-border rounded-lg px-4 py-2 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all"
                                                placeholder="Ex: ITEM-001"
                                                value={newItem.sku}
                                                onChange={e => setNewItem({ ...newItem, sku: e.target.value })}
                                            />
                                        </div>
                                        {isGstMode && (
                                            <div className="relative">
                                                <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">{newItem.itemType === 'GOOD' ? 'HSN Code' : 'SAC Code'}</label>
                                                <div className="relative">
                                                    <input
                                                        className="w-full mt-1.5 bg-surface border border-border rounded-lg px-4 py-2 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all"
                                                        placeholder={newItem.itemType === 'GOOD' ? "Search HSN..." : "Search SAC..."}
                                                        value={newItem.hsnCode}
                                                        onChange={e => handleHsnSearch(e.target.value)}
                                                        onFocus={() => newItem.hsnCode && handleHsnSearch(newItem.hsnCode)}
                                                    />
                                                    <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" size={14} />
                                                </div>
                                                {showHsnDropdown && hsnSuggestions.length > 0 && (
                                                    <div className="absolute top-full left-0 w-full mt-1 bg-background border border-gray-100 rounded-lg shadow-2xl max-h-48 overflow-y-auto z-50 animate-fade-in custom-scrollbar">
                                                        {hsnSuggestions.map((hsn) => (
                                                            <div
                                                                key={hsn.code}
                                                                className="px-4 py-2.5 hover:bg-success/10 cursor-pointer border-b border-gray-50 last:border-0 group transition-colors"
                                                                onClick={() => selectHSN(hsn)}
                                                            >
                                                                <div className="font-bold text-xs text-foreground group-hover:text-emerald-700">{hsn.code}</div>
                                                                <div className="text-[11px] text-[var(--text-muted)] truncate" title={hsn.description}>{hsn.description}</div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                                        <div>
                                            <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">Sales Price (₹) *</label>
                                            <input
                                                type="text"
                                                inputMode="decimal"
                                                step="0.01"
                                                className="w-full mt-1.5 bg-surface border border-border rounded-lg px-4 py-2 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all font-bold"
                                                placeholder="0.00"
                                                value={newItem.price}
                                                onChange={e => setNewItem({ ...newItem, price: sanitizeDecimalInput(e.target.value) })}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">Purchase Price (₹) *</label>
                                            <input
                                                type="text"
                                                inputMode="decimal"
                                                step="0.01"
                                                className="w-full mt-1.5 bg-surface border border-border rounded-lg px-4 py-2 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all font-bold text-success"
                                                placeholder="0.00"
                                                value={newItem.purchasePrice}
                                                onChange={e => setNewItem({ ...newItem, purchasePrice: sanitizeDecimalInput(e.target.value) })}
                                            />
                                        </div>
                                    </div>
                                    {isGstMode && (
                                        <div>
                                            <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">GST Rate (%)</label>
                                            <select
                                                className="w-full mt-1.5 bg-surface border border-border rounded-lg px-4 py-2 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all"
                                                value={newItem.taxRate}
                                                onChange={e => setNewItem({ ...newItem, taxRate: e.target.value })}
                                            >
                                                {buildGstRateOptions(gstRates, newItem.taxRate).map(rate => (
                                                    <option key={rate} value={rate}>{rate}%</option>
                                                ))}
                                            </select>
                                        </div>
                                    )}

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                                        <div>
                                            <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">Default Discount Type</label>
                                            <select
                                                className="w-full mt-1.5 bg-surface border border-border rounded-lg px-4 py-2 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all"
                                                value={newItem.defaultDiscountType}
                                                onChange={e => setNewItem({ ...newItem, defaultDiscountType: e.target.value as 'NONE' | 'PERCENT' | 'AMOUNT' })}
                                            >
                                                <option value="NONE">None</option>
                                                <option value="PERCENT">Percentage</option>
                                                <option value="AMOUNT">Amount</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">Default Discount Value</label>
                                            <div className="relative mt-1.5">
                                                {newItem.defaultDiscountType === 'AMOUNT' && (
                                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-muted">₹</span>
                                                )}
                                                {newItem.defaultDiscountType === 'PERCENT' && (
                                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-muted">%</span>
                                                )}
                                                <input
                                                    type="text"
                                                    inputMode="decimal"
                                                    className={`w-full bg-surface border border-border rounded-lg py-2 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all ${newItem.defaultDiscountType === 'AMOUNT' ? 'pl-7 pr-3' : 'px-4'} ${newItem.defaultDiscountType === 'PERCENT' ? 'pr-7' : ''}`}
                                                    placeholder="0.00"
                                                    disabled={newItem.defaultDiscountType === 'NONE'}
                                                    value={newItem.defaultDiscountValue}
                                                    onChange={e => setNewItem({ ...newItem, defaultDiscountValue: sanitizeDecimalInput(e.target.value) })}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">Inventory Tracking</label>
                                        <div className="flex gap-2 mt-1.5">
                                            <button
                                                type="button"
                                                onClick={() => setNewItem({ ...newItem, trackingType: 'NONE' })}
                                                className={`flex-1 py-2 text-sm font-bold border rounded-lg transition-all ${newItem.trackingType === 'NONE' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-surface border-border text-muted hover:bg-gray-50'}`}
                                            >
                                                Standard (No Tracking)
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setNewItem({ ...newItem, trackingType: 'BATCH' })}
                                                className={`flex-1 py-2 text-sm font-bold border rounded-lg transition-all ${newItem.trackingType === 'BATCH' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-surface border-border text-muted hover:bg-gray-50'}`}
                                            >
                                                Batch / Lot Tracking
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setNewItem({ ...newItem, trackingType: 'SERIAL' })}
                                                className={`flex-1 py-2 text-sm font-bold border rounded-lg transition-all ${newItem.trackingType === 'SERIAL' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-surface border-border text-muted hover:bg-gray-50'}`}
                                            >
                                                Serial No. Tracking
                                            </button>
                                        </div>
                                        {newItem.trackingType === 'BATCH' && (
                                            <p className="mt-2 text-xs text-muted">Use Batch Tracking for FMCG/Pharma products that require Expiry Date management and FEFO fulfillment.</p>
                                        )}
                                        {newItem.trackingType === 'SERIAL' && (
                                            <p className="mt-2 text-xs text-muted">Use Serial Tracking for electronics and high-value items where every unit has a unique identifier.</p>
                                        )}
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">Opening Stock</label>
                                            <div className="grid grid-cols-[minmax(0,1fr)_80px] gap-2 mt-1.5">
                                                <input
                                                    type="text"
                                                    inputMode="decimal"
                                                    step="0.01"
                                                    min="0"
                                                    className="w-full min-w-0 bg-surface border border-border rounded-lg px-4 py-2 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all"
                                                    placeholder="0"
                                                    value={newItem.stock}
                                                    onChange={e => setNewItem({ ...newItem, stock: sanitizeDecimalInput(e.target.value) })}
                                                />
                                                <select
                                                    className="w-full bg-surface border border-border rounded-lg px-2 py-2 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all"
                                                    value={newItem.unit || 'PCS'}
                                                    onChange={e => setNewItem({ ...newItem, unit: e.target.value })}
                                                >
                                                    {(uqcList.length > 0 ? uqcList : [{ code: 'PCS' }, { code: 'KGS' }, { code: 'NOS' }]).map((u: any) => (
                                                        <option key={u.code} value={u.code}>{u.code}</option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>
                                        <div>
                                            <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">Low Stock Threshold</label>
                                            <div className="grid grid-cols-[minmax(0,1fr)_80px] gap-2 mt-1.5">
                                                <input
                                                    type="text"
                                                    inputMode="decimal"
                                                    step="0.01"
                                                    min="0"
                                                    className="w-full min-w-0 bg-surface border border-border rounded-lg px-4 py-2 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all"
                                                    placeholder={`Global: ${shopDetails.lowStockThreshold || 0}`}
                                                    value={newItem.lowStockThreshold}
                                                    onChange={e => setNewItem({ ...newItem, lowStockThreshold: sanitizeDecimalInput(e.target.value) })}
                                                />
                                                <select
                                                    className="w-full bg-surface border border-border rounded-lg px-2 py-2 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all"
                                                    value={newItem.unit || 'PCS'}
                                                    onChange={e => setNewItem({ ...newItem, unit: e.target.value })}
                                                >
                                                    {(uqcList.length > 0 ? uqcList : [{ code: 'PCS' }, { code: 'KGS' }, { code: 'NOS' }]).map((u: any) => (
                                                        <option key={u.code} value={u.code}>{u.code}</option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>
                                    </div>
                                    <p className="text-[11px] leading-4 text-muted">
                                        Leave threshold empty to use global value ({shopDetails.lowStockThreshold || 0} {newItem.unit || 'PCS'}).
                                    </p>

                                </div>
                            </div>
                        </div>

                        <div className="sticky bottom-0 px-6 py-4 bg-surface border-t border-gray-100 flex flex-wrap justify-end gap-3 z-10">
                            <button
                                onClick={() => { setShowAdd(false); setEditingId(null); }}
                                className="px-4 py-2 text-sm font-bold text-muted hover:text-foreground hover:bg-gray-100 rounded-lg transition-colors"
                            >
                                Cancel
                            </button>
                            <Button
                                variant="cosmos"
                                onClick={handleSaveItem}
                                className="px-8 min-w-[170px] justify-center shadow-md"
                                leftIcon={<CheckCircle size={16} />}
                            >
                                {editingId ? 'Update Product' : 'Save Product'}
                            </Button>
                        </div>
                    </div>
                </div>
            </PortalModal>

            {activeTab === 'products' ? (
                loading ? (
                    <div className="flex items-center justify-center p-20">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
                    </div>
                ) : filteredProducts.length === 0 ? (
                    <div className="p-10">
                        <EmptyState
                            title={search ? "No matches found" : "Your inventory is empty"}
                            message={search ? "Try adjusting your search filters." : "Start by adding your first product or importing from Excel."}
                            action={!search ? <Button variant="primary" onClick={() => setShowAdd(true)}>+ Add Product</Button> : undefined}
                        />
                    </div>
                ) : (
                    <>
                        <div className="overflow-auto border-none shadow-xl bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl shadow-sm">
                            <GlassTable
                                variant="fresh"
                                data={paginatedProducts}
                                columns={columns}
                            />
                        </div>

                        {filteredProducts.length > 0 && (
                            <div className="flex items-center justify-between px-4 py-3 bg-background border border-border rounded-xl mt-3">
                                <div className="flex items-center gap-4">
                                    <span className="text-sm text-muted">
                                        Showing {startIndex + 1}-{Math.min(endIndex, filteredProducts.length)} of {filteredProducts.length} products
                                    </span>
                                    <select
                                        value={pageSize}
                                        onChange={(e) => {
                                            setPageSize(Number(e.target.value));
                                            setCurrentPage(1);
                                        }}
                                        className="bg-surface border border-border text-sm px-3 py-1.5 rounded-lg outline-none focus:ring-4 focus:ring-[var(--primary)]/10 focus:border-[var(--primary)] text-foreground"
                                    >
                                        <option value={10}>10 per page</option>
                                        <option value={20}>20 per page</option>
                                        <option value={50}>50 per page</option>
                                        <option value={100}>100 per page</option>
                                    </select>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                        disabled={currentPage === 1}
                                        className="p-2 rounded-lg border border-border hover:bg-surface disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                    >
                                        <ChevronLeft size={16} />
                                    </button>
                                    <div className="flex items-center gap-1">
                                        {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                                            let pageNum;
                                            if (totalPages <= 5) {
                                                pageNum = i + 1;
                                            } else if (currentPage <= 3) {
                                                pageNum = i + 1;
                                            } else if (currentPage >= totalPages - 2) {
                                                pageNum = totalPages - 4 + i;
                                            } else {
                                                pageNum = currentPage - 2 + i;
                                            }
                                            return (
                                                <button
                                                    key={pageNum}
                                                    onClick={() => setCurrentPage(pageNum)}
                                                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                                                        currentPage === pageNum
                                                            ? 'bg-primary text-white'
                                                            : 'border border-border hover:bg-surface'
                                                    }`}
                                                >
                                                    {pageNum}
                                                </button>
                                            );
                                        })}
                                    </div>
                                    <button
                                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                        disabled={currentPage === totalPages}
                                        className="p-2 rounded-lg border border-border hover:bg-surface disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                    >
                                        <ChevronRight size={16} />
                                    </button>
                                </div>
                            </div>
                        )}
                    </>
                )
            ) : activeTab === 'flow' ? (
                <InventoryFlowTab />
            ) : activeTab === 'stock' ? (
                <StockAdjustmentsTab />
            ) : null}
        </div>
    );
}


export default function InventoryPage() {
    return (
        <Suspense fallback={<div className="p-8 text-center text-muted">Loading...</div>}>
            <InventoryPageContent />
        </Suspense>
    );
}
