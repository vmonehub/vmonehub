'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { GlassTable } from '@/components/ui/GlassTable';
import { Combobox } from '@/components/ui/Combobox';
import { useState, useEffect } from 'react';
import { PortalModal } from '@/components/ui/PortalModal';
import { useShop } from '@/context/ShopContext';
import * as XLSX from 'xlsx';

export default function InventoryPage() {
    const [showAdd, setShowAdd] = useState(false);
    const [showImport, setShowImport] = useState(false);
    const [importType, setImportType] = useState<'csv' | 'xml'>('csv');
    const [importMode, setImportMode] = useState<'create' | 'update'>('create'); // New or Update
    const [showImportMenu, setShowImportMenu] = useState(false);
    const [showExportMenu, setShowExportMenu] = useState(false);
    const [previewData, setPreviewData] = useState<any[] | null>(null);
    const [search, setSearch] = useState('');
    const { shopDetails } = useShop();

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

            const headers = rows[0]?.map((h: any) => h?.toString().toLowerCase().trim()) || [];

            const getColumnIndex = (possibleNames: string[]) => {
                return headers.findIndex((h: string | undefined) => possibleNames.some(p => h && h.includes(p)));
            };

            // More specific column detection to avoid conflicts
            const nameIdx = getColumnIndex(['name', 'item', 'product']);

            // Material Code / SKU - must NOT contain 'hsn' or 'sac'
            const skuIdx = headers.findIndex((h: string | undefined) => {
                if (!h) return false;
                const lower = h.toLowerCase();

                // Exclude if it contains 'hsn' or 'sac'
                if (lower.includes('hsn') || lower.includes('sac')) return false;

                // Match 'material code' or 'material'
                if (lower.includes('material')) return true;

                // Match 'sku' but not if combined with hsn/sac
                if (lower === 'sku') return true;

                // Match standalone 'code' only if no other code columns exist
                if (lower === 'code') {
                    const hasHsnCode = headers.some((h2: string | undefined) => h2 && (h2.includes('hsn') || h2.includes('sac')));
                    return !hasHsnCode; // Only match if there's no HSN code column
                }

                return false;
            });

            // HSN/SAC Code - must contain 'hsn' or 'sac'
            const hsnIdx = headers.findIndex((h: string | undefined) => {
                if (!h) return false;
                const lower = h.toLowerCase();
                return lower.includes('hsn') || lower.includes('sac');
            });

            const priceIdx = getColumnIndex(['price', 'rate', 'selling']);
            const stockIdx = getColumnIndex(['stock', 'qty', 'quantity', 'balance']);
            const unitIdx = getColumnIndex(['unit', 'uom', 'measure']);

            // Debug: Log detected columns
            console.log('📋 Column Detection:');
            console.log('Headers:', headers);
            console.log('Name Index:', nameIdx, headers[nameIdx]);
            console.log('SKU/Material Index:', skuIdx, headers[skuIdx]);
            console.log('HSN Index:', hsnIdx, headers[hsnIdx]);
            console.log('Price Index:', priceIdx, headers[priceIdx]);
            console.log('Stock Index:', stockIdx, headers[stockIdx]);
            console.log('Unit Index:', unitIdx, headers[unitIdx]);

            const isHeaderMissing = nameIdx === -1 || priceIdx === -1;
            const startIdx = isHeaderMissing ? 0 : 1;

            const parsedData = rows.slice(startIdx).map((row: any) => {
                const name = nameIdx !== -1 ? row[nameIdx] : row[0];
                const sku = skuIdx !== -1 ? row[skuIdx] : (isHeaderMissing ? '' : '');
                const hsn = hsnIdx !== -1 ? row[hsnIdx] : '';
                const priceRaw = priceIdx !== -1 ? row[priceIdx] : (isHeaderMissing ? row[2] : '');
                const stockRaw = stockIdx !== -1 ? row[stockIdx] : (isHeaderMissing ? row[3] : '0');
                const unit = unitIdx !== -1 ? row[unitIdx] : (isHeaderMissing ? row[4] : 'PCS');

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

                return {
                    name: cleanName,
                    sku: sku ? sku.toString().trim() : '',
                    hsn: hsn || '',
                    price: price,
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
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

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
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchItems();
        fetchUQC();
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
        if (!confirm("Delete this item?")) return;

        const token = getToken();
        try {
            const res = await fetch(`${API_URL}/items/${id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                setProducts(prev => prev.filter(p => p.id !== id));
            } else {
                alert("Failed to delete item");
            }
        } catch (e) {
            console.error(e);
            alert("Error deleting item");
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
        stock: '',
        taxRate: '0',
        lowStockThreshold: '', // Item specific threshold
        itemType: 'GOOD' as 'GOOD' | 'SERVICE',
        isActive: true
    });

    // Helper: Fetch HSN/SAC
    const handleHsnSearch = async (val: string) => {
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
        setNewItem(prev => ({
            ...prev,
            hsnCode: hsn.code,
            taxRate: hsn.gstRate ? String(hsn.gstRate) : '0', // Auto-fill GST
        }));
        setShowHsnDropdown(false);
    };

    const handleSaveItem = async () => {
        if (!newItem.name || !newItem.price) {
            alert("Name and Price are required");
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
                    hsnCode: newItem.hsnCode,
                    unit: newItem.unit || 'PCS',
                    purchaseUnit: newItem.purchaseUnit || newItem.unit || 'PCS',
                    conversionFactor: parseFloat(newItem.conversionFactor) || 1,
                    price: parseFloat(newItem.price),
                    taxRate: parseFloat(newItem.taxRate) || 0,
                    stock: parseFloat(newItem.stock) || 0,
                    lowStockThreshold: newItem.lowStockThreshold ? parseFloat(newItem.lowStockThreshold) : null,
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
                    stock: '',
                    taxRate: '0',
                    lowStockThreshold: '',
                    itemType: 'GOOD',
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
        try {
            // Fetch GST rates for items with HSN codes
            const itemsToImport = await Promise.all(previewData.map(async (item) => {
                let taxRate = 0;

                // If HSN code exists, fetch GST rate from master
                if (item.hsn && item.hsn.toString().trim()) {
                    try {
                        const hsnCode = item.hsn.toString().trim();
                        const hsnRes = await fetch(`${API_URL}/master/hsn/${hsnCode}?type=GOOD`, {
                            headers: { 'Authorization': `Bearer ${token}` }
                        });

                        if (hsnRes.ok) {
                            const hsnData = await hsnRes.json();
                            if (hsnData && hsnData.gstRate) {
                                taxRate = parseFloat(hsnData.gstRate);
                                console.log(`✅ Found GST rate ${taxRate}% for HSN ${hsnCode}`);
                            }
                        }
                    } catch (err) {
                        console.warn(`Failed to fetch GST rate for HSN ${item.hsn}:`, err);
                    }
                }

                return {
                    name: item.name,
                    sku: item.sku ? String(item.sku) : null,
                    hsnCode: item.hsn ? String(item.hsn) : null,
                    price: parseFloat(item.price),
                    stock: parseFloat(item.stock),
                    unit: item.unit || 'PCS',
                    taxRate: taxRate // Auto-filled from HSN master
                };
            }));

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
                        `GST Rates Auto-filled: ${itemsWithGst} items`);
                } else {
                    alert(`✅ Import Complete!\n\n` +
                        `Imported: ${itemsToImport.length} items\n` +
                        `GST Rates Auto-filled: ${itemsWithGst} items`);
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
        }
    };

    const handleBulkDelete = async () => {
        if (selectedIds.length === 0) return;
        if (!confirm(`Are you sure you want to delete ${selectedIds.length} items?`)) return;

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
        const headers = ["Name", "Material Code", "HSN", "Price", "Stock", "Unit", "Status"];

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
            escapeCsv(p.hsn || p.hsnCode || ''),
            p.price,
            p.stock,
            escapeCsv(p.unit),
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

    // Columns
    const columns = [
        {
            header: "",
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
        { header: "Item Name", accessorKey: "name" as const, render: (row: any) => <div className="font-medium" style={{ color: 'var(--text-primary)' }}>{row.name}</div> },
        { header: "Material Code", accessorKey: "sku" as const, render: (row: any) => <span className="text-xs font-mono text-gray-500">{row.sku || '-'}</span> },
        { header: "HSN Code", accessorKey: "hsn" as const, render: (row: any) => <span className="font-mono text-xs px-2 py-1 rounded" style={{ backgroundColor: 'var(--glass-border)', color: 'var(--text-secondary)' }}>{row.hsn || '-'}</span> },
        { header: "Price", accessorKey: "price" as const, render: (row: any) => `₹ ${row.price}` },
        { header: "Current Stock", accessorKey: "stock" as const, render: (row: any) => <span>{row.stock} {row.unit}</span> },
        {
            header: "Status",
            render: (row: any) => (
                <div className="flex flex-col gap-1">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase w-fit ${row.isActive === false ? 'bg-gray-100 text-gray-500' : 'bg-emerald-100 text-emerald-700'}`}>
                        {row.isActive === false ? 'Inactive' : 'Active'}
                    </span>
                    {row.isLowStock && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-amber-100 text-amber-700 w-fit">
                            Low Stock
                        </span>
                    )}
                </div>
            )
        },
        {
            header: "Action",
            render: (row: any) => (
                <div className="flex gap-3">
                    <button onClick={() => {
                        setEditingId(row.id);
                        setNewItem({
                            name: row.name,
                            sku: row.sku || '',
                            hsnCode: row.hsnCode || row.hsn || '',
                            unit: row.unit,
                            purchaseUnit: row.purchaseUnit || '',
                            conversionFactor: String(row.conversionFactor || 1),
                            price: String(row.price),
                            stock: String(row.stock),
                            taxRate: String(row.taxRate || row.gstRate || 0),
                            lowStockThreshold: row.lowStockThreshold !== null ? String(row.lowStockThreshold) : '',
                            itemType: row.hsnCode ? 'GOOD' : 'SERVICE', // Heuristic
                            isActive: row.isActive ?? true
                        });
                        setShowAdd(true);
                    }} className="text-emerald-600 hover:text-emerald-800 text-sm font-medium">Edit</button>
                    <button onClick={() => handleDelete(row.id)} className="text-gray-400 hover:text-red-600 text-sm">🗑</button>
                </div>
            )
        }
    ];

    return (
        <div className="relative">
            {/* Bulk Import Modal handled by PortalModal */}
            <PortalModal isOpen={showImport} onClose={() => { setShowImport(false); setPreviewData(null); }}>
                <div className="relative w-full md:w-screen md:max-w-lg my-auto">
                    <GlassCard variant="fresh" className="shadow-2xl border-none overflow-hidden bg-white dark:bg-slate-900 !opacity-100 flex flex-col max-h-[95vh] md:max-h-[80vh] rounded-t-2xl md:rounded-2xl">
                        <div className="p-4 md:p-5 border-b border-gray-100 dark:border-slate-800 flex justify-between items-center bg-gray-50/50 dark:bg-slate-900/50">
                            <h3 className="font-bold text-gray-900 dark:text-white">
                                Import {importType === 'csv' ? 'Excel / CSV' : 'Tally XML'}
                            </h3>
                            <button
                                onClick={() => { setShowImport(false); setPreviewData(null); }}
                                className="text-gray-400 hover:text-red-500 transition-colors p-1"
                            >
                                <span className="text-xl">✕</span>
                            </button>
                        </div>

                        <div className="overflow-y-auto p-4 md:p-6 custom-scrollbar flex-1">
                            {!previewData ? (
                                <div className="text-center py-4">
                                    <div className="w-16 h-16 bg-indigo-50 dark:bg-indigo-900/20 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl">
                                        📂
                                    </div>
                                    <h4 className="text-lg font-bold text-gray-900 dark:text-white mb-1">
                                        Step 1: Upload File
                                    </h4>
                                    <p className="text-xs text-gray-500 mb-6">
                                        Select {importType === 'csv' ? 'Inventory CSV/Excel' : 'Tally XML'} from your device
                                    </p>

                                    {/* Important Message */}
                                    <div className="mb-6 p-4 bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-900/30 rounded-xl text-left max-w-sm mx-auto shadow-sm">
                                        <div className="flex items-center gap-2 mb-1.5">
                                            <span className="text-amber-600 font-bold text-xs uppercase tracking-wider">⚠️ Important Tip</span>
                                        </div>
                                        <p className="text-[11px] text-amber-800 dark:text-amber-200 leading-relaxed font-medium">
                                            For seamless matching, ensure your file includes columns named <span className="underline decoration-amber-500/50">"Name"</span> and <span className="underline decoration-amber-500/50">"Price"</span>.
                                        </p>
                                    </div>

                                    {/* Import Mode Selection */}
                                    <div className="mb-6 max-w-sm mx-auto">
                                        <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-2">Import Mode</label>
                                        <div className="grid grid-cols-2 gap-3">
                                            <button
                                                type="button"
                                                onClick={() => setImportMode('create')}
                                                className={`py-3 px-4 rounded-lg border-2 transition-all text-left ${importMode === 'create' ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20' : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800'}`}
                                            >
                                                <div className="font-bold text-sm text-gray-900 dark:text-white">➕ Create New</div>
                                                <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">Add as new items</div>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setImportMode('update')}
                                                className={`py-3 px-4 rounded-lg border-2 transition-all text-left ${importMode === 'update' ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800'}`}
                                            >
                                                <div className="font-bold text-sm text-gray-900 dark:text-white">🔄 Update Existing</div>
                                                <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">Match by name</div>
                                            </button>
                                        </div>
                                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                                            {importMode === 'create' ? '✓ New items will be added to inventory' : '✓ Existing items will be updated (matched by name)'}
                                        </p>
                                    </div>
                                    <p className="text-xs text-gray-500 mb-6">
                                        Other fields like SKU and HSN will be detected automatically.
                                    </p>

                                    <input
                                        type="file"
                                        accept={importType === 'csv' ? ".csv,.xlsx,.xls" : ".xml"}
                                        onChange={handleFileUpload}
                                        className="hidden"
                                        id="import-input-primary"
                                    />
                                    <label
                                        htmlFor="import-input-primary"
                                        className="inline-block bg-indigo-600 hover:bg-indigo-700 text-white px-10 py-3 rounded-xl font-bold cursor-pointer transition-all active:scale-95 shadow-lg shadow-indigo-200 dark:shadow-none"
                                    >
                                        <span className="text-white">Select File</span>
                                    </label>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    <div className="p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-900/30 rounded-lg flex items-center gap-3">
                                        <span className="text-emerald-600 font-bold">✓</span>
                                        <p className="text-xs font-bold text-emerald-900 dark:text-emerald-100">{previewData.length} items found in file</p>
                                    </div>

                                    <div className="border border-gray-200 dark:border-slate-700 rounded-lg overflow-hidden">
                                        <div className="max-h-56 overflow-y-auto custom-scrollbar">
                                            <table className="w-full text-left text-xs">
                                                <thead className="sticky top-0 bg-gray-50 dark:bg-slate-900 border-b border-gray-200 dark:border-slate-700">
                                                    <tr>
                                                        <th className="px-3 py-2 text-gray-500 font-bold uppercase tracking-wider">Item Name</th>
                                                        <th className="px-3 py-2 text-gray-500 font-bold uppercase tracking-wider text-center">Code</th>
                                                        <th className="px-3 py-2 text-gray-500 font-bold uppercase tracking-wider text-right">Price</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-100 dark:divide-slate-700">
                                                    {previewData.slice(0, 100).map((item, i) => (
                                                        <tr key={i} className="hover:bg-gray-50 dark:hover:bg-slate-900/50 transition-colors">
                                                            <td className="px-3 py-2 text-gray-900 dark:text-white truncate max-w-[200px] font-medium">{item.name}</td>
                                                            <td className="px-3 py-2 text-gray-500 dark:text-gray-400 text-center font-mono text-[10px]">{item.sku || '-'}</td>
                                                            <td className="px-3 py-2 text-gray-600 dark:text-gray-400 text-right font-mono">₹{item.price}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {previewData && (
                            <div className="p-5 border-t border-gray-100 dark:border-slate-800 flex justify-end gap-3 bg-gray-50/50 dark:bg-slate-900/50">
                                <button
                                    onClick={() => { setShowImport(false); setPreviewData(null); }}
                                    className="px-4 py-2 text-sm font-medium text-gray-500 hover:text-gray-700 dark:text-gray-400"
                                >
                                    Cancel
                                </button>
                                <Button variant="fresh" onClick={handleBulkImport}>
                                    Import Now
                                </Button>
                            </div>
                        )}
                    </GlassCard>
                </div>
            </PortalModal >

            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-4 md:mb-6 gap-3 md:gap-0 pt-14 pl-16 md:pt-0 md:pl-0">
                <div>
                    <h1 className="text-responsive-2xl font-bold" style={{ color: 'var(--primary)' }}>Inventory Management</h1>
                    <p className="text-responsive-sm" style={{ color: 'var(--text-secondary)' }}>Track stock levels and prices.</p>
                </div>
                <div className="flex gap-2 md:gap-3 items-center w-full md:w-auto">
                    {selectedIds.length > 0 ? (
                        <div className="flex bg-emerald-600 text-white px-4 py-2 rounded-xl shadow-lg items-center gap-4 animate-fade-in">
                            <div className="flex flex-col">
                                <span className="font-bold text-xs leading-none">{selectedIds.length} Items</span>
                                <button onClick={() => setSelectedIds([])} className="text-[10px] opacity-80 hover:opacity-100 hover:underline text-left">Clear</button>
                            </div>
                            <div className="h-6 w-px bg-white/20" />
                            <div className="flex gap-2">
                                <button
                                    onClick={handleBulkExport}
                                    className="bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5"
                                >
                                    📊 Export
                                </button>
                                <button
                                    onClick={handleBulkDelete}
                                    className="bg-red-500 hover:bg-red-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm"
                                >
                                    🗑 Delete
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-col md:flex-row gap-2 md:gap-3 relative w-full md:w-auto">

                            {/* Export Dropdown */}
                            <div className="relative w-full md:w-auto">
                                <Button
                                    variant="fresh"
                                    className="bg-emerald-600 hover:bg-emerald-700 border-transparent text-white flex items-center justify-center gap-2 text-sm md:text-base px-3 md:px-4 w-full md:w-auto tap-target"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setShowExportMenu(!showExportMenu);
                                        setShowImportMenu(false);
                                    }}
                                >
                                    <span>📊 Export</span>
                                    <span className="text-xs">▼</span>
                                </Button>

                                {showExportMenu && (
                                    <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-xl border border-gray-100 z-[100] overflow-hidden animate-fade-in shadow-emerald-900/10">
                                        <button
                                            className="w-full text-left px-4 py-3 hover:bg-emerald-50 text-gray-700 text-sm flex items-center gap-2 transition-colors border-b border-gray-50"
                                            onClick={() => {
                                                handleExport();
                                                setShowExportMenu(false);
                                            }}
                                        >
                                            <span className="text-lg">📊</span>
                                            <span>CSV / Excel</span>
                                        </button>
                                        <button
                                            className="w-full text-left px-4 py-3 hover:bg-emerald-50 text-gray-700 text-sm flex items-center gap-2 transition-colors"
                                            onClick={() => {
                                                handleExportTally();
                                                setShowExportMenu(false);
                                            }}
                                        >
                                            <span className="text-lg">★</span>
                                            <span>Tally XML</span>
                                        </button>
                                    </div>
                                )}
                            </div>

                            {/* Import Dropdown */}
                            <div className="relative w-full md:w-auto">
                                <Button
                                    variant="fresh"
                                    className="bg-blue-600 hover:bg-blue-700 border-transparent text-white flex items-center justify-center gap-2 text-sm md:text-base px-3 md:px-4 w-full md:w-auto tap-target"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setShowImportMenu(!showImportMenu);
                                        setShowExportMenu(false);
                                    }}
                                >
                                    <span>📥 Import</span>
                                    <span className="text-xs">▼</span>
                                </Button>

                                {showImportMenu && (
                                    <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-xl border border-gray-100 z-[110] overflow-hidden animate-fade-in shadow-indigo-900/10">
                                        <button
                                            className="w-full text-left px-4 py-3 hover:bg-indigo-50 text-gray-700 text-sm flex items-center gap-2 transition-colors border-b border-gray-50"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setImportType('csv');
                                                setShowImport(true);
                                                setShowImportMenu(false);
                                            }}
                                        >
                                            <span className="text-lg">📊</span>
                                            <span>CSV / Excel</span>
                                        </button>
                                        <button
                                            className="w-full text-left px-4 py-3 hover:bg-indigo-50 text-gray-700 text-sm flex items-center gap-2 transition-colors"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setImportType('xml');
                                                setShowImport(true);
                                                setShowImportMenu(false);
                                            }}
                                        >
                                            <span className="text-lg">📜</span>
                                            <span>Tally XML</span>
                                        </button>
                                    </div>
                                )}
                            </div>

                            <Button variant="fresh" onClick={() => {
                                setEditingId(null);
                                setNewItem({
                                    name: '',
                                    sku: '',
                                    hsnCode: '',
                                    unit: '',
                                    purchaseUnit: '',
                                    conversionFactor: '1',
                                    price: '',
                                    stock: '',
                                    taxRate: '0',
                                    lowStockThreshold: '',
                                    itemType: 'GOOD',
                                    isActive: true
                                });
                                setShowAdd(true);
                            }} className="w-full md:w-auto tap-target justify-center">➕ Add New Item</Button>
                        </div>
                    )}
                </div>
            </div>

            {/* Add Item Modal */}
            <PortalModal isOpen={showAdd} onClose={() => { setShowAdd(false); setEditingId(null); }}>
                <GlassCard variant="fresh" className="w-screen max-w-2xl shadow-2xl flex flex-col max-h-[90vh]">
                    <h3 className="text-lg font-bold mb-4" style={{ color: 'var(--text-primary)' }}>
                        {editingId ? 'Edit Product' : 'Add New Product'}
                    </h3>
                    <div className="overflow-y-auto p-1 custom-scrollbar flex-1">
                        <div className="space-y-4">
                            <div className="flex justify-between items-center mb-2">
                                <div className="flex gap-4">
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="radio"
                                            name="itemType"
                                            checked={newItem.itemType === 'GOOD'}
                                            onChange={() => setNewItem({ ...newItem, itemType: 'GOOD', hsnCode: '' })}
                                            className="accent-emerald-600"
                                        />
                                        <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>Goods</span>
                                    </label>
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="radio"
                                            name="itemType"
                                            checked={newItem.itemType === 'SERVICE'}
                                            onChange={() => setNewItem({ ...newItem, itemType: 'SERVICE', hsnCode: '' })}
                                            className="accent-emerald-600"
                                        />
                                        <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>Service</span>
                                    </label>
                                </div>

                                <label className="flex items-center gap-2 cursor-pointer bg-gray-100 dark:bg-slate-700 px-3 py-1 rounded-full border border-gray-200 dark:border-slate-600">
                                    <span className={`text-xs font-bold uppercase ${newItem.isActive ? 'text-emerald-600' : 'text-gray-500'}`}>
                                        {newItem.isActive ? 'Active' : 'Inactive'}
                                    </span>
                                    <div className={`w-8 h-4 rounded-full relative transition-colors ${newItem.isActive ? 'bg-emerald-500' : 'bg-gray-300'}`}>
                                        <input
                                            type="checkbox"
                                            className="hidden"
                                            checked={newItem.isActive}
                                            onChange={e => setNewItem({ ...newItem, isActive: e.target.checked })}
                                        />
                                        <div className={`absolute top-0.5 w-3 h-3 bg-white rounded-full transition-transform ${newItem.isActive ? 'left-4.5' : 'left-0.5'}`} style={{ left: newItem.isActive ? '18px' : '2px' }} />
                                    </div>
                                </label>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="col-span-2">
                                    <label className="text-xs font-bold uppercase" style={{ color: 'var(--text-muted)' }}>Product Name *</label>
                                    <input
                                        className="w-full mt-1 border rounded px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
                                        style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                        placeholder="Ex: Maggi Noodles"
                                        value={newItem.name}
                                        onChange={e => setNewItem({ ...newItem, name: e.target.value })}
                                        autoFocus
                                    />
                                </div>
                                <div className="col-span-1">
                                    <label className="text-xs font-bold uppercase" style={{ color: 'var(--text-muted)' }}>Material Code (SKU)</label>
                                    <input
                                        className="w-full mt-1 border rounded px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
                                        style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                        placeholder="Ex: ITEM-001"
                                        value={newItem.sku}
                                        onChange={e => setNewItem({ ...newItem, sku: e.target.value })}
                                    />
                                </div>
                                <div className="col-span-1 relative">
                                    <label className="text-xs font-bold uppercase" style={{ color: 'var(--text-muted)' }}>{newItem.itemType === 'GOOD' ? 'HSN Code' : 'SAC Code'}</label>
                                    <input
                                        className="w-full mt-1 border rounded px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
                                        style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                        placeholder={newItem.itemType === 'GOOD' ? "Search HSN..." : "Search SAC..."}
                                        value={newItem.hsnCode}
                                        onChange={e => handleHsnSearch(e.target.value)}
                                        onFocus={() => newItem.hsnCode && handleHsnSearch(newItem.hsnCode)}
                                    />
                                    {showHsnDropdown && hsnSuggestions.length > 0 && (
                                        <div className="absolute top-full left-0 w-full mt-1 bg-white border rounded shadow-xl max-h-48 overflow-y-auto z-50 animate-fade-in">
                                            {hsnSuggestions.map((hsn) => (
                                                <div
                                                    key={hsn.code}
                                                    className="px-3 py-2 hover:bg-emerald-50 cursor-pointer text-xs border-b border-gray-50 last:border-0"
                                                    onClick={() => selectHSN(hsn)}
                                                >
                                                    <div className="font-bold text-gray-800">{hsn.code}</div>
                                                    <div className="text-gray-500 truncate" title={hsn.description}>{hsn.description}</div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <div className="col-span-1">
                                    <label className="text-xs font-bold uppercase" style={{ color: 'var(--text-muted)' }}>Price (₹) *</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        className="w-full mt-1 border rounded px-3 py-2 outline-none"
                                        style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                        placeholder="0.00"
                                        value={newItem.price}
                                        onChange={e => setNewItem({ ...newItem, price: e.target.value })}
                                    />
                                </div>
                                <div className="col-span-1">
                                    <label className="text-xs font-bold uppercase" style={{ color: 'var(--text-muted)' }}>GST/Tax (%)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        className="w-full mt-1 border rounded px-3 py-2 outline-none"
                                        style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                        placeholder="0"
                                        value={newItem.taxRate}
                                        onChange={e => setNewItem({ ...newItem, taxRate: e.target.value })}
                                    />
                                </div>
                                <div className="col-span-1">
                                    <label className="text-xs font-bold uppercase" style={{ color: 'var(--text-muted)' }}>Opening Stock</label>
                                    <div className="flex gap-2 relative">
                                        <input
                                            type="number"
                                            step="any"
                                            className="w-2/3 mt-1 border rounded px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
                                            style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                            placeholder="0"
                                            value={newItem.stock}
                                            onChange={e => setNewItem({ ...newItem, stock: e.target.value })}
                                        />
                                        <div className="w-1/3 mt-1">
                                            <Combobox
                                                options={uqcList.map(u => ({ value: u.code, label: `${u.code} - ${u.description}` }))}
                                                value={newItem.unit}
                                                onChange={val => setNewItem({ ...newItem, unit: val })}
                                                placeholder="Unit"
                                                className="w-full"
                                                displayValue={true}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="col-span-1">
                                    <label className="text-xs font-bold uppercase" style={{ color: 'var(--text-muted)' }}>Low Stock Alert Threshold</label>
                                    <div className="flex gap-2">
                                        <input
                                            type="number"
                                            className="w-full mt-1 border rounded px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
                                            style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                            placeholder={`Global: ${shopDetails.lowStockThreshold}`}
                                            value={newItem.lowStockThreshold}
                                            onChange={e => setNewItem({ ...newItem, lowStockThreshold: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <div className="col-span-2 border-t pt-4 mt-2" style={{ borderColor: 'var(--glass-border)' }}>
                                    <div className="p-4 rounded-xl border border-dashed transition-colors" style={{ borderColor: 'var(--glass-border)', backgroundColor: 'rgba(0, 0, 0, 0.1)' }}>
                                        <div className="flex justify-between items-center mb-3">
                                            <label className="text-xs font-bold uppercase" style={{ color: 'var(--text-muted)' }}>Unit Conversion Configuration</label>
                                            <div className="text-[10px] px-2 py-0.5 rounded-full font-medium border" style={{ color: 'var(--text-secondary)', borderColor: 'var(--glass-border)' }}>
                                                Optional
                                            </div>
                                        </div>

                                        <div className="flex flex-col sm:flex-row items-end gap-3 p-3 rounded-lg border text-sm shadow-inner" style={{ borderColor: 'var(--glass-border)', backgroundColor: 'rgba(0, 0, 0, 0.2)' }}>
                                            <div className="flex-1 w-full space-y-1">
                                                <label className="text-[10px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>Purchase Unit (Alt)</label>
                                                <Combobox
                                                    options={uqcList.map(u => ({ value: u.code, label: `${u.code} - ${u.description}` }))}
                                                    value={newItem.purchaseUnit}
                                                    onChange={val => setNewItem({ ...newItem, purchaseUnit: val })}
                                                    placeholder="Select Unit..."
                                                    className="w-full"
                                                    displayValue={true}
                                                />
                                            </div>

                                            <div className="pb-2 font-bold text-lg" style={{ color: 'var(--text-primary)' }}>=</div>

                                            <div className="w-24 space-y-1">
                                                <label className="text-center w-full block text-[10px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>Factor</label>
                                                <input
                                                    type="number"
                                                    className="w-full text-center font-bold outline-none border rounded px-2 py-2 focus:ring-1 focus:ring-emerald-500 transition-all"
                                                    style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                                    placeholder="1"
                                                    value={newItem.conversionFactor}
                                                    onChange={e => setNewItem({ ...newItem, conversionFactor: e.target.value })}
                                                />
                                            </div>

                                            <div className="flex-1 w-full space-y-1">
                                                <label className="text-[10px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>Sales Unit (Base)</label>
                                                <div className="h-[38px] flex items-center px-3 border rounded font-medium transition-all"
                                                    style={{
                                                        backgroundColor: 'var(--glass-bg)',
                                                        borderColor: 'var(--glass-border)',
                                                        color: newItem.unit ? 'var(--text-primary)' : 'var(--text-muted)'
                                                    }}>
                                                    {newItem.unit || 'Select Base Unit first'}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="mt-3 flex items-center gap-2 text-xs px-3 py-2 rounded border" style={{ borderColor: 'var(--glass-border)', color: 'var(--text-secondary)' }}>
                                            <span className="text-emerald-500 text-lg">ℹ</span>
                                            <span>
                                                Logic: 1 <strong>{newItem.purchaseUnit || '...'}</strong> contains <strong>{newItem.conversionFactor}</strong> <strong>{newItem.unit || '...'}</strong>
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-gray-100 dark:border-slate-800">
                        <button
                            onClick={() => { setShowAdd(false); setEditingId(null); }}
                            className="px-4 py-2 rounded transition-colors text-sm font-medium hover:bg-gray-100 dark:hover:bg-slate-700"
                            style={{ color: 'var(--text-secondary)' }}
                        >
                            Cancel
                        </button>
                        <Button variant="fresh" onClick={handleSaveItem}>
                            {editingId ? 'Update Product' : 'Save Product'}
                        </Button>
                    </div>
                </GlassCard>
            </PortalModal>

            <GlassCard variant="fresh" className="relative">

                <div className="mb-4 flex gap-4 items-center">
                    <div className="relative flex-1 max-w-sm">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">🔍</span>
                        <input
                            placeholder="Search inventory..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="border rounded-xl pl-10 pr-4 py-2 text-sm w-full outline-none focus:ring-2 focus:ring-emerald-500/50 transition-all"
                            style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                        />
                    </div>
                    {products.length > 0 && (
                        <button
                            onClick={() => {
                                const filteredIds = products
                                    .filter(p => p.name.toLowerCase().includes(search.toLowerCase()) || (p.sku && p.sku.toLowerCase().includes(search.toLowerCase())) || (p.hsnCode && p.hsnCode.includes(search)))
                                    .map(p => p.id);

                                if (selectedIds.length === filteredIds.length) {
                                    setSelectedIds([]);
                                } else {
                                    setSelectedIds(filteredIds);
                                }
                            }}
                            className="text-xs font-bold text-emerald-600 hover:text-emerald-700 transition-colors"
                        >
                            {selectedIds.length > 0 && selectedIds.length === products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()) || (p.sku && p.sku.toLowerCase().includes(search.toLowerCase())) || (p.hsnCode && p.hsnCode.includes(search))).length ? 'DESELECT ALL' : 'SELECT ALL'}
                        </button>
                    )}
                </div>
                <GlassTable
                    columns={columns}
                    data={products.filter(p =>
                        p.name.toLowerCase().includes(search.toLowerCase()) ||
                        (p.sku && p.sku.toLowerCase().includes(search.toLowerCase())) ||
                        (p.hsnCode && p.hsnCode.includes(search))
                    )}
                    variant="fresh"
                    responsive={true}
                />
            </GlassCard>
        </div >
    );
}
