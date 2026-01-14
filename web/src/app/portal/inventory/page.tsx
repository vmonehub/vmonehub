'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { GlassTable } from '@/components/ui/GlassTable';
import { useState } from 'react';

export default function InventoryPage() {
    const [showAdd, setShowAdd] = useState(false);
    const [showImport, setShowImport] = useState(false);
    const [previewData, setPreviewData] = useState<any[] | null>(null);

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        // Mock Parsing Logic
        setTimeout(() => {
            setPreviewData([
                { name: "Imported Item 1", price: 50, stock: 100 },
                { name: "Imported Item 2", price: 120, stock: 50 },
                { name: "Imported Item 3", price: 15, stock: 200 },
            ]);
        }, 500);
    };

    // Mock Data State
    const [products, setProducts] = useState([
        { id: 1, name: "Amul Milk (500ml)", stock: 45, unit: "Pkt", price: 32, hsn: '0401', status: "In Stock" },
        { id: 2, name: "Modern Bread", stock: 12, unit: "Loaf", price: 45, hsn: '1905', status: "Low Stock" },
        { id: 3, name: "Fortune Oil (1L)", stock: 150, unit: "Pouch", price: 145, hsn: '1512', status: "In Stock" },
    ]);

    const handleDelete = (id: number) => {
        if (confirm("Delete this item?")) {
            setProducts(prev => prev.filter(p => p.id !== id));
        }
    };

    const handleExport = () => {
        const headers = ["ID", "Name", "HSN", "Price", "Stock", "Unit", "Status"];

        // Helper to escape CSV fields
        const escapeCsv = (str: any) => {
            if (!str) return '';
            const val = String(str);
            if (val.includes(',') || val.includes('"') || val.includes('\n')) {
                return `"${val.replace(/"/g, '""')}"`;
            }
            return val;
        };

        const rows = products.map(p => [
            p.id,
            escapeCsv(p.name),
            escapeCsv(p.hsn),
            p.price,
            p.stock,
            escapeCsv(p.unit),
            escapeCsv(p.status)
        ]);
        const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "inventory.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    // ... columns definition ...
    const columns = [
        { header: "Item Name", accessorKey: "name" as const, render: (row: any) => <div className="font-medium text-gray-900">{row.name}</div> },
        { header: "HSN Code", accessorKey: "hsn" as const, render: (row: any) => <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded">{row.hsn || '-'}</span> },
        { header: "Price", accessorKey: "price" as const, render: (row: any) => `₹ ${row.price}` },
        { header: "Current Stock", accessorKey: "stock" as const, render: (row: any) => <span>{row.stock} {row.unit}</span> },
        {
            header: "Status",
            render: (row: any) => (
                <span className={`px-2 py-1 rounded text-xs font-medium ${row.status === 'Low Stock' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                    {row.status}
                </span>
            )
        },
        {
            header: "Action",
            render: (row: any) => (
                <div className="flex gap-3">
                    <button className="text-emerald-600 hover:text-emerald-800 text-sm font-medium">Edit</button>
                    <button onClick={() => handleDelete(row.id)} className="text-gray-400 hover:text-red-600 text-sm">🗑</button>
                </div>
            )
        }
    ];

    return (
        <div>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Inventory Management</h1>
                    <p className="text-gray-500 text-sm">Track stock levels and prices.</p>
                </div>
                <div className="flex gap-3">
                    <Button variant="fresh" className="bg-emerald-100 text-emerald-800 hover:bg-emerald-200 border-transparent" onClick={handleExport}>⬆ Export CSV</Button>
                    <Button variant="fresh" className="bg-gray-800 hover:bg-gray-700 border-transparent text-white" onClick={() => setShowImport(true)}>Import CSV</Button>
                    <Button variant="fresh" onClick={() => setShowAdd(true)}>+ Add New Item</Button>
                </div>
            </div>

            {/* Add Item Modal */}
            {showAdd && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-sm p-4">
                    <GlassCard variant="fresh" className="w-full max-w-md shadow-2xl animate-fade-in relative z-50 bg-white">
                        <h3 className="text-lg font-bold mb-4 text-gray-800">Add New Product</h3>
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="col-span-2">
                                    <label className="text-xs text-gray-500 font-bold uppercase">Product Name</label>
                                    <input className="w-full mt-1 bg-gray-50 border border-gray-200 rounded px-3 py-2 text-gray-800 focus:ring-2 focus:ring-emerald-500 outline-none" placeholder="Ex: Maggi Noodles" />
                                </div>
                                <div className="col-span-1">
                                    <label className="text-xs text-gray-500 font-bold uppercase">HSN Code</label>
                                    <input className="w-full mt-1 bg-gray-50 border border-gray-200 rounded px-3 py-2 text-gray-800 outline-none" placeholder="digits only" />
                                </div>
                                <div className="col-span-1">
                                    <label className="text-xs text-gray-500 font-bold uppercase">Unit</label>
                                    <input className="w-full mt-1 bg-gray-50 border border-gray-200 rounded px-3 py-2 text-gray-800 outline-none" placeholder="PCS/KG/PKT" />
                                </div>
                                <div>
                                    <label className="text-xs text-gray-500 font-bold uppercase">Price (₹)</label>
                                    <input type="number" className="w-full mt-1 bg-gray-50 border border-gray-200 rounded px-3 py-2 text-gray-800 outline-none" placeholder="0.00" />
                                </div>
                                <div>
                                    <label className="text-xs text-gray-500 font-bold uppercase">Stock</label>
                                    <input type="number" className="w-full mt-1 bg-gray-50 border border-gray-200 rounded px-3 py-2 text-gray-800 outline-none" placeholder="0" />
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end gap-3 mt-8">
                            <button onClick={() => setShowAdd(false)} className="px-4 py-2 rounded text-gray-500 hover:text-gray-800 transition-colors">Cancel</button>
                            <Button variant="fresh" onClick={() => setShowAdd(false)}>Save Item</Button>
                        </div>
                    </GlassCard>
                </div>
            )}

            {/* Bulk Import Modal */}
            {showImport && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-sm p-4">
                    <GlassCard variant="fresh" className="w-full max-w-lg shadow-2xl animate-fade-in relative z-50 bg-white">
                        <h3 className="text-lg font-bold mb-4 text-gray-800">Bulk Inventory Import</h3>

                        {!previewData ? (
                            <div className="flex flex-col items-center justify-center border-2 border-dashed border-gray-300 rounded-lg p-8 bg-gray-50">
                                <div className="text-4xl mb-3">📂</div>
                                <p className="text-gray-600 font-medium mb-1">Drag and drop your Excel/CSV file here</p>
                                <p className="text-xs text-gray-400 mb-4">or click to browse</p>
                                <input
                                    type="file"
                                    accept=".csv,.xlsx"
                                    onChange={handleFileUpload}
                                    className="hidden"
                                    id="file-upload"
                                />
                                <label htmlFor="file-upload" className="cursor-pointer bg-white border border-gray-200 shadow-sm px-4 py-2 rounded text-sm font-medium hover:bg-gray-50 transition-colors text-gray-700">
                                    Select File
                                </label>
                                <div className="mt-6 text-xs text-emerald-600 cursor-pointer hover:underline">Download Sample Template</div>
                            </div>
                        ) : (
                            <div>
                                <div className="bg-emerald-50 border border-emerald-100 rounded p-3 mb-4 flex items-center gap-3">
                                    <div className="text-emerald-600 text-xl">✓</div>
                                    <div className="text-sm text-emerald-800">
                                        <span className="font-bold">{previewData.length} items</span> found in file. Ready to import.
                                    </div>
                                </div>
                                <div className="max-h-60 overflow-y-auto mb-4 border border-gray-100 rounded">
                                    <table className="w-full text-left text-xs">
                                        <thead className="bg-gray-50 sticky top-0">
                                            <tr>
                                                <th className="p-2 font-medium text-gray-600">Name</th>
                                                <th className="p-2 font-medium text-gray-600">HSN</th>
                                                <th className="p-2 font-medium text-gray-600">Price</th>
                                                <th className="p-2 font-medium text-gray-600">Stock</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {previewData.map((item, i) => (
                                                <tr key={i} className="border-t border-gray-50">
                                                    <td className="p-2 text-gray-800">{item.name}</td>
                                                    <td className="p-2 text-gray-600 font-mono text-xs">{item.hsn || '-'}</td>
                                                    <td className="p-2 text-gray-600">₹{item.price}</td>
                                                    <td className="p-2 text-gray-600">{item.stock}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}

                        <div className="flex justify-end gap-3 mt-6">
                            <button
                                onClick={() => { setShowImport(false); setPreviewData(null); }}
                                className="px-4 py-2 rounded text-gray-500 hover:text-gray-800 transition-colors"
                            >
                                Cancel
                            </button>
                            {previewData && (
                                <Button variant="fresh" onClick={() => { setShowImport(false); setPreviewData(null); }}>Import {previewData.length} Items</Button>
                            )}
                        </div>
                    </GlassCard>
                </div>
            )}

            <GlassCard variant="fresh">
                <div className="mb-4 flex gap-4">
                    <input placeholder="Search inventory..." className="bg-gray-50 border border-gray-200 rounded px-4 py-2 text-sm w-64 outline-none focus:border-emerald-500 transition-colors" />
                </div>
                <GlassTable columns={columns} data={products} variant="fresh" />
            </GlassCard>
        </div>
    );
}
