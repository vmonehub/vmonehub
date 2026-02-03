'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { GlassTable } from '@/components/ui/GlassTable';
import { useState, useEffect } from 'react';

export default function ReportsPage() {
    const [activeTab, setActiveTab] = useState('dashboard');
    const [dateRange, setDateRange] = useState({ start: '', end: '' });
    const [loading, setLoading] = useState(false);

    // Data States
    const [dashboardData, setDashboardData] = useState<any>(null);
    const [outstandingData, setOutstandingData] = useState<any[]>([]);
    const [salesData, setSalesData] = useState<any[]>([]);
    const [gstData, setGstData] = useState<any>(null);
    const [plData, setPlData] = useState<any>(null);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'; // Default used in other files
    const getToken = () => localStorage.getItem('token');

    // Helper to fetch data
    const apiCall = async (endpoint: string, params: any = {}) => {
        const token = getToken();
        if (!token) return null;
        try {
            const query = new URLSearchParams(params).toString();
            const res = await fetch(`${API_URL}/reports/${endpoint}?${query}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) return await res.json();
            return null;
        } catch (e) {
            console.error(e);
            return null;
        }
    };

    // Load Data based on Tab
    useEffect(() => {
        const load = async () => {
            setLoading(true);
            const params = { startDate: dateRange.start, endDate: dateRange.end };

            if (activeTab === 'dashboard') {
                const data = await apiCall('dashboard', params);
                setDashboardData(data);
            } else if (activeTab === 'outstanding') {
                const data = await apiCall('outstanding');
                setOutstandingData(data || []);
            } else if (activeTab === 'sales') {
                const data = await apiCall('sales', params);
                setSalesData(data || []);
            } else if (activeTab === 'gst') {
                const data = await apiCall('gst', params);
                setGstData(data);
            } else if (activeTab === 'profit-loss') {
                const data = await apiCall('profit-loss', params);
                setPlData(data);
            }
            setLoading(false);
        };
        load();
    }, [activeTab, dateRange]);

    // Format Currency
    const fmt = (val: number) => `₹ ${(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    return (
        <div className="p-2 h-full flex flex-col">
            {/* Header & Controls */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 md:mb-6 gap-3 pt-14 pl-16 md:pt-0 md:pl-0">
                <div>
                    <h1 className="text-responsive-2xl font-bold text-gray-800">Reports</h1>
                    <p className="text-responsive-sm text-gray-500">Financial insights associated with transactions.</p>
                </div>

                <div className="flex gap-2 w-full sm:w-auto flex-wrap">
                    {/* Simple Date Filter Stubs */}
                    <input
                        type="date"
                        className="bg-white border text-xs p-2 rounded flex-1 sm:flex-none"
                        onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                    />
                    <input
                        type="date"
                        className="bg-white border text-xs p-2 rounded flex-1 sm:flex-none"
                        onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                    />
                    <Button variant="fresh" className="bg-gray-800 text-white w-full sm:w-auto tap-target">Export</Button>
                </div>
            </div>

            {/* Tabs - Scrollable on mobile */}
            <div className="flex gap-2 md:gap-4 border-b border-gray-200 mb-6 overflow-x-auto scroll-wrapper">
                {['dashboard', 'sales', 'outstanding', 'gst', 'profit-loss'].map(tab => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`pb-2 text-sm font-medium capitalize transition-colors ${activeTab === tab
                            ? 'text-emerald-600 border-b-2 border-emerald-600'
                            : 'text-gray-500 hover:text-gray-700'
                            }`}
                    >
                        {tab.replace('-', ' ')}
                    </button>
                ))}
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-auto animate-fade-in">
                {loading && <div className="text-center py-10 text-gray-400">Loading Report...</div>}

                {!loading && activeTab === 'dashboard' && dashboardData && (
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                        <GlassCard className="p-6 border-t-4 border-emerald-500">
                            <div className="text-xs text-gray-400 uppercase font-bold">Total Sales</div>
                            <div className="text-2xl font-bold text-gray-800 mt-1">{fmt(dashboardData.totalSales)}</div>
                            <div className="text-xs text-green-600 mt-2">{dashboardData.invoiceCount} invoices</div>
                        </GlassCard>
                        <GlassCard className="p-6 border-t-4 border-blue-500">
                            <div className="text-xs text-gray-400 uppercase font-bold">Total Received</div>
                            <div className="text-2xl font-bold text-gray-800 mt-1">{fmt(dashboardData.totalPaid)}</div>
                        </GlassCard>
                        <GlassCard className="p-6 border-t-4 border-orange-500">
                            <div className="text-xs text-gray-400 uppercase font-bold">Outstanding</div>
                            <div className="text-2xl font-bold text-gray-800 mt-1">{fmt(dashboardData.totalOutstanding)}</div>
                            <div className="text-xs text-orange-600 mt-2">Unpaid Balances</div>
                        </GlassCard>
                    </div>
                )}

                {!loading && activeTab === 'sales' && (
                    <div className="space-y-4">
                        <GlassCard>
                            <GlassTable
                                variant="fresh"
                                data={salesData}
                                columns={[
                                    { header: "Date", render: (r) => new Date(r.date).toLocaleDateString() },
                                    { header: "Inv #", accessorKey: "number" },
                                    { header: "Customer", accessorKey: "customer" },
                                    {
                                        header: "Status", accessorKey: "status", render: (r) => (
                                            <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold ${r.status === 'PAID' ? 'bg-green-100 text-green-700' :
                                                r.status === 'PARTIAL' ? 'bg-orange-100 text-orange-700' :
                                                    'bg-gray-100 text-gray-600'
                                                }`}>{r.status}</span>
                                        )
                                    },
                                    { header: "Amount", accessorKey: "amount", className: "text-right font-bold", render: (r) => fmt(r.amount) }
                                ]}
                            />
                        </GlassCard>
                    </div>
                )}

                {!loading && activeTab === 'outstanding' && (
                    <div className="space-y-4">
                        <GlassCard>
                            <div className="p-4 bg-orange-50 mb-4 rounded-lg flex justify-between items-center text-orange-800">
                                <span className="text-sm font-bold">Total Receivables</span>
                                <span className="text-xl font-bold">{fmt(outstandingData.reduce((s, c) => s + c.totalDue, 0))}</span>
                            </div>
                            <GlassTable
                                variant="fresh"
                                data={outstandingData}
                                columns={[
                                    { header: "Customer Name", accessorKey: "name", className: "font-bold" },
                                    { header: "Phone", accessorKey: "phone" },
                                    { header: "Pending Invoices", render: (r) => r.invoices.length },
                                    { header: "Total Due", accessorKey: "totalDue", className: "text-right text-red-600 font-bold", render: (r) => fmt(r.totalDue) },
                                    {
                                        header: "Action", className: "text-right", render: (r) => (
                                            <Button variant="fresh" className="bg-emerald-600 text-white text-xs h-8">Remind</Button>
                                        )
                                    }
                                ]}
                            />
                        </GlassCard>
                    </div>
                )}

                {!loading && activeTab === 'gst' && gstData && (
                    <div className="grid grid-cols-2 lg:grid-cols-3 gap-6">
                        <GlassCard className="p-6">
                            <h3 className="text-lg font-bold text-gray-700 mb-4">GST Output Tax</h3>
                            <div className="text-sm text-gray-500">Tax collected on sales</div>
                            <div className="text-3xl font-bold text-emerald-600 mt-2">{fmt(gstData.totalOutputTax)}</div>
                            <div className="mt-4 pt-4 border-t border-gray-100 text-xs text-gray-500">
                                <div>Taxable Value: {fmt(gstData.taxableValue)}</div>
                            </div>
                        </GlassCard>
                        {/* Placeholder for Input Tax */}
                        <GlassCard className="p-6 opacity-60">
                            <h3 className="text-lg font-bold text-gray-700 mb-4">GST Input Tax</h3>
                            <div className="text-sm text-gray-500">Tax paid on purchases</div>
                            <div className="text-3xl font-bold text-gray-400 mt-2">--</div>
                            <div className="mt-4 pt-4 border-t border-gray-100 text-xs font-italic">Requires Purchase Module</div>
                        </GlassCard>
                    </div>
                )}

                {!loading && activeTab === 'profit-loss' && plData && (
                    <div className="max-w-2xl mx-auto space-y-6">
                        <GlassCard className="p-8 text-center">
                            <div className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-2">Net Profit (Approx)</div>
                            <div className={`text-5xl font-bold ${plData.netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                {fmt(plData.netProfit)}
                            </div>
                            <div className="mt-8 grid grid-cols-2 gap-8 text-left">
                                <div>
                                    <div className="text-xs text-gray-500">Total Revenue</div>
                                    <div className="text-xl font-bold text-gray-800">{fmt(plData.revenue)}</div>
                                </div>
                                <div>
                                    <div className="text-xs text-gray-500">Total Expenses</div>
                                    <div className="text-xl font-bold text-gray-800">{fmt(plData.expenses)}</div>
                                </div>
                            </div>
                        </GlassCard>
                        <div className="text-center text-xs text-gray-400 italic">
                            * Calculation based on Sales Revenue only. Cost of Goods Sold (COGS) tracking to be enabled in future updates.
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
