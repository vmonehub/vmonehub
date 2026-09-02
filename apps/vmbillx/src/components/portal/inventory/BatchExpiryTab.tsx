'use client';
import React, { useState, useEffect } from 'react';
import { Layers, AlertTriangle, ShieldAlert, BadgeInfo, Stethoscope, Search, PackageOpen, Loader2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function BatchExpiryTab() {
    const [search, setSearch] = useState('');
    const [batches, setBatches] = useState<any[]>([]);
    const [summary, setSummary] = useState<any>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            const token = localStorage.getItem('vmbillx_token') || localStorage.getItem('token');
            if (!token) return;

            try {
                const [batchRes, summaryRes] = await Promise.all([
                    fetch(`${process.env.NEXT_PUBLIC_API_URL}/items/batches/expiry`, {
                        headers: { 'Authorization': `Bearer ${token}` }
                    }),
                    fetch(`${process.env.NEXT_PUBLIC_API_URL}/items/batches/expiry-summary`, {
                        headers: { 'Authorization': `Bearer ${token}` }
                    })
                ]);

                const [batchData, summaryData] = await Promise.all([batchRes.json(), summaryRes.json()]);
                setBatches(Array.isArray(batchData) ? batchData : []);
                setSummary(summaryData);
            } catch (error) {
                console.error('Error fetching batch data:', error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchData();
    }, []);

    const filteredBatches = batches.filter(b => 
        b.batchNo?.toLowerCase().includes(search.toLowerCase()) || 
        b.itemName?.toLowerCase().includes(search.toLowerCase())
    );

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'EXPIRED':
                return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200/60">Expired</span>;
            case 'CRITICAL':
                return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200/60">&lt; 30 Days</span>;
            case 'WARNING':
                return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/60">&lt; 90 Days</span>;
            default:
                return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60">Good Stock</span>;
        }
    };

    const handleExport = () => {
        const headers = ["Batch No", "Product Name", "SKU", "Expiry Date", "Remaining Qty", "Days Left", "Status"];
        const rows = filteredBatches.map(b => [
            `"${b.batchNo || ''}"`,
            `"${b.itemName || ''}"`,
            `"${b.sku || ''}"`,
            new Date(b.expiryDate).toLocaleDateString(),
            b.remainingQty || 0,
            b.daysToExpiry || 0,
            b.status || ''
        ]);
        const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `inventory_batches_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center p-16 rounded-lg border border-gray-200 bg-white">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {/* 1. KPI Cards */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Total Batches</span>
                    <span className="text-[20px] font-semibold text-gray-900 font-sans tabular-nums">
                        {summary?.totalBatches || batches.length}
                    </span>
                    <span className="text-[11px] text-gray-400">Across all warehouses</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Expiring &lt; 30 Days</span>
                    <span className="text-[20px] font-semibold text-rose-600 font-sans tabular-nums">
                        {summary?.expiringSoon || 0}
                    </span>
                    <span className="text-[11px] text-rose-600/80 font-medium">Priority dispatch required</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Expired Stock Lots</span>
                    <span className="text-[20px] font-semibold text-red-600 font-sans tabular-nums">
                        {summary?.expiredBatches || 0}
                    </span>
                    <span className="text-[11px] text-red-600/80 font-medium">Locked from invoicing</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Long-Term Safe</span>
                    <span className="text-[20px] font-semibold text-emerald-600 font-sans tabular-nums">
                        {summary?.safeBatches || 0}
                    </span>
                    <span className="text-[11px] text-gray-400">90+ days shelf life</span>
                </div>
            </div>

            {/* 2. Search & Export Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
                <div className="relative flex-1 min-w-[240px] max-w-md">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input 
                        type="text" 
                        placeholder="Search lot, batch no, product name..." 
                        className="w-full pl-9 pr-3 h-8 bg-gray-50/50 border border-gray-200 rounded-md text-[12px] text-gray-900 placeholder:text-gray-400 focus:bg-white focus:border-blue-500 outline-none transition-colors"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>

                <Button
                    variant="outline"
                    size="sm"
                    className="h-8 rounded-md px-3 text-[12px] border-gray-200 bg-white text-gray-700 hover:bg-gray-50 shadow-sm"
                    onClick={handleExport}
                    leftIcon={<Upload size={12} />}
                >
                    Export CSV
                </Button>
            </div>

            {/* 3. Table */}
            <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-gray-50/80 border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                                <th className="px-3 py-2.5">Batch / Lot #</th>
                                <th className="px-3 py-2.5">Product Name</th>
                                <th className="px-3 py-2.5">Expiry Date</th>
                                <th className="px-3 py-2.5 text-right">Remaining Qty</th>
                                <th className="px-3 py-2.5 text-right">Days Left</th>
                                <th className="px-3 py-2.5 text-center">Expiry Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-[12px] text-gray-700">
                            {filteredBatches.length > 0 ? filteredBatches.map((batch) => (
                                <tr key={batch.id} className="h-10 hover:bg-gray-50/80 transition-colors">
                                    <td className="px-3 py-2 font-mono font-medium text-[11px] text-gray-900">
                                        {batch.batchNo || 'N/A'}
                                    </td>
                                    <td className="px-3 py-2">
                                        <div className="font-medium text-gray-900">{batch.itemName}</div>
                                        {batch.sku && <div className="text-[10px] text-gray-400 font-mono">{batch.sku}</div>}
                                    </td>
                                    <td className={`px-3 py-2 font-mono text-[11px] ${batch.status === 'EXPIRED' ? 'text-red-600 font-semibold' : 'text-gray-700'}`}>
                                        {new Date(batch.expiryDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                    </td>
                                    <td className="px-3 py-2 text-right font-semibold text-gray-900 tabular-nums">
                                        {Number(batch.remainingQty || 0).toLocaleString('en-IN')}
                                    </td>
                                    <td className="px-3 py-2 text-right font-mono text-[11px] tabular-nums">
                                        <span className={batch.daysToExpiry <= 30 ? 'text-rose-600 font-semibold' : 'text-gray-600'}>
                                            {batch.daysToExpiry > 0 ? `${batch.daysToExpiry}d` : '0d'}
                                        </span>
                                    </td>
                                    <td className="px-3 py-2 text-center">
                                        {getStatusBadge(batch.status)}
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={6} className="p-8 text-center text-gray-400 text-[12px]">
                                        No active inventory batches match your search.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Regulatory Alert */}
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50/60 border border-amber-200/80 text-[12px] text-amber-800">
                <BadgeInfo size={16} className="text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                    <span className="font-semibold text-amber-900">Pharma / FMCG Batch Compliance Rule:</span>
                    <p className="text-[11px] text-amber-800/90 leading-relaxed">
                        Expired lots are automatically halted from dispatch at POS and invoice generation to ensure compliance with statutory regulations.
                    </p>
                </div>
            </div>
        </div>
    );
}
