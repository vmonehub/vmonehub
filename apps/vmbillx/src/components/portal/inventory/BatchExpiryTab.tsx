'use client';
import React, { useState, useEffect } from 'react';
import { PremiumPanel, PremiumKpiCard } from '@/components/dashboard/premium';
import { Layers, AlertTriangle, ShieldAlert, BadgeInfo, Stethoscope, Search, PackageOpen, Loader2 } from 'lucide-react';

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

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'EXPIRED': return 'bg-red-500/10 text-danger border-red-500/30';
            case 'CRITICAL': return 'bg-orange-500/10 text-orange-500 border-orange-500/30';
            case 'WARNING': return 'bg-yellow-500/10 text-yellow-500 border-yellow-500/30';
            default: return 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30';
        }
    };

    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center py-20 gap-4">
                <Loader2 className="w-10 h-10 text-teal-500 animate-spin" />
                <p className="text-sm text-muted font-medium">Scanning Inventory Batches...</p>
            </div>
        );
    }

    return (
        <div className="space-y-6 animate-fade-in pb-12">
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <PremiumKpiCard
                    label="Total Active Batches"
                    value={summary?.totalBatches || 0}
                    meta="Across all warehouses"
                    tone="teal"
                    icon={<Layers size={18} />}
                />
                <PremiumKpiCard
                    label="Expiring < 30 Days"
                    value={summary?.expiringSoon || 0}
                    meta="Action Required Soon"
                    tone="neutral"
                    icon={<AlertTriangle size={18} />}
                />
                <PremiumKpiCard
                    label="Expired Stock"
                    value={summary?.expiredBatches || 0}
                    meta="Locked from Sale"
                    tone="neutral"
                    icon={<ShieldAlert size={18} />}
                />
                <PremiumKpiCard
                    label="Long-Term Safe"
                    value={summary?.safeBatches || 0}
                    meta="90+ Days Validity"
                    tone="emerald"
                    icon={<Stethoscope size={18} />}
                />
            </section>

            <PremiumPanel tone="neutral" className="p-0 border border-[var(--border-color)] overflow-hidden">
                <div className="p-4 border-b border-[var(--border-color)] bg-[var(--dashboard-surface-alt)] flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                    <div className="flex items-center gap-2">
                        <PackageOpen className="text-teal-500" size={20} />
                        <div>
                            <h3 className="font-bold text-foreground">Lot/Batch Expiry Heatmap</h3>
                            <p className="text-xs text-muted">Strict FIFO routing enforced for outgoing invoices.</p>
                        </div>
                    </div>
                    
                    <div className="flex items-center gap-2">
                        <div className="relative">
                            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                            <input 
                                type="text" 
                                placeholder="Search batch or product..." 
                                className="bg-background border border-[var(--border-color)] text-xs rounded-full pl-8 pr-4 py-1.5 focus:outline-none focus:border-teal-500"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                        <button className="vm-btn-secondary px-3 py-1.5 text-xs">Export CSV</button>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-surface-alt/50 border-b border-[var(--border-color)]">
                                <th className="p-4 text-xs font-bold text-muted uppercase tracking-wider">Batch No.</th>
                                <th className="p-4 text-xs font-bold text-muted uppercase tracking-wider">Product</th>
                                <th className="p-4 text-xs font-bold text-muted uppercase tracking-wider">Expiry Date</th>
                                <th className="p-4 text-xs font-bold text-muted uppercase tracking-wider text-right">Remaining</th>
                                <th className="p-4 text-xs font-bold text-muted uppercase tracking-wider text-right">Days Left</th>
                                <th className="p-4 text-xs font-bold text-muted uppercase tracking-wider text-right">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredBatches.length > 0 ? filteredBatches.map((batch) => (
                                <tr key={batch.id} className="border-b border-[var(--border-color)] last:border-0 hover:bg-surface-alt/20">
                                    <td className="p-4 font-mono font-bold text-foreground text-sm">{batch.batchNo || 'N/A'}</td>
                                    <td className="p-4">
                                        <div className="text-foreground font-medium text-sm">{batch.itemName}</div>
                                        <div className="text-muted text-caption font-mono">{batch.sku}</div>
                                    </td>
                                    <td className={`p-4 font-mono font-bold text-sm ${batch.status === 'EXPIRED' ? 'text-danger' : 'text-foreground'}`}>
                                        {new Date(batch.expiryDate).toLocaleDateString()}
                                    </td>
                                    <td className="p-4 text-right font-bold text-foreground">
                                        {Number(batch.remainingQty).toLocaleString()}
                                    </td>
                                    <td className="p-4 text-right font-mono text-sm">
                                        {batch.daysToExpiry > 0 ? batch.daysToExpiry : 0}
                                    </td>
                                    <td className="p-4 text-right flex justify-end">
                                        <span className={`px-2 py-1 border rounded-md text-caption uppercase font-bold tracking-widest ${getStatusColor(batch.status)}`}>
                                            {batch.status}
                                        </span>
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={6} className="p-8 text-center text-muted italic text-sm">
                                        No active batches matching your search.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </PremiumPanel>
            
            {/* Regulatory Note */}
            <div className="flex items-start gap-3 p-4 rounded-xl bg-orange-500/5 border border-orange-500/20 max-w-3xl">
                <BadgeInfo size={20} className="text-orange-500 shrink-0 mt-0.5" />
                <div>
                    <h4 className="text-sm font-bold text-orange-600">Pharma / FMCG Regulatory Notice</h4>
                    <p className="text-xs text-muted mt-1">If you are invoicing products strictly mapped to batches, VMBillX automatically halts operations for expired lots at the POS / Sales Invoice screen to ensure FDA/FSSAI compliance.</p>
                </div>
            </div>
        </div>
    );
}

