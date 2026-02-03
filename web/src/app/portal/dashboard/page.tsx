'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { DashboardService } from '@/services/dashboardService';
import { SalesTrendChart } from '@/components/charts/SalesTrendChart';
import { CategorySalesChart } from '@/components/charts/CategorySalesChart';
import { ProductPerformanceChart } from '@/components/charts/ProductPerformanceChart';
import { PaymentSplitChart } from '@/components/charts/PaymentSplitChart';
import { GSTSummaryChart } from '@/components/charts/GSTSummaryChart';

export default function CustomerDashboard() {
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [dateRange, setDateRange] = useState({ start: '', end: '' });

    // Data States
    const [metrics, setMetrics] = useState<any>(null);
    const [salesTrend, setSalesTrend] = useState<any[]>([]);
    const [categorySales, setCategorySales] = useState<any[]>([]);
    const [productPerf, setProductPerf] = useState<any[]>([]);
    const [paymentSplit, setPaymentSplit] = useState<any[]>([]);
    const [gstSummary, setGstSummary] = useState<any[]>([]);

    useEffect(() => {
        const loadData = async () => {
            setLoading(true);
            const { start, end } = dateRange;

            // Parallel Fetch
            const [
                m, s, c, p, pay, g
            ] = await Promise.all([
                DashboardService.getMetrics(start, end),
                DashboardService.getSalesTrend(start, end),
                DashboardService.getCategorySales(start, end),
                DashboardService.getProductPerformance(start, end),
                DashboardService.getPaymentSplit(start, end),
                DashboardService.getGSTSummary(start, end)
            ]);

            setMetrics(m || {
                totalSales: 0,
                invoiceCount: 0,
                avgInvoiceValue: 0,
                outstanding: 0,
                totalCustomers: 0,
                topProduct: 'N/A'
            });
            setSalesTrend(s || []);
            setCategorySales(c || []);
            setProductPerf(p || []);
            setPaymentSplit(pay || []);
            setGstSummary(g || []);

            setLoading(false);
        };
        loadData();
    }, [dateRange]);

    const fmt = (val: number) => `₹${(val || 0).toLocaleString('en-IN')}`;

    if (loading) return (
        <div className="flex h-screen items-center justify-center">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-emerald-500"></div>
        </div>
    );

    return (
        <div className="p-4 md:p-6 space-y-6">
            {/* Header section with Date Actions */}
            <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 pt-12 md:pt-0">
                <div>
                    <h1 className="text-2xl md:text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-emerald-600 to-teal-500">
                        Business Overview
                    </h1>
                    <p className="text-gray-500 text-sm mt-1">Here's how your shop is performing.</p>
                </div>
                <div className="flex flex-wrap gap-2 w-full md:w-auto">
                    <select
                        className="bg-white border border-gray-200 text-sm rounded-lg p-2.5 outline-none focus:ring-2 focus:ring-emerald-500"
                        onChange={(e) => {
                            const today = new Date();
                            let start = new Date();
                            if (e.target.value === 'today') {
                                // Default is today
                            } else if (e.target.value === 'week') {
                                start.setDate(today.getDate() - 7);
                            } else if (e.target.value === 'month') {
                                start.setMonth(today.getMonth() - 1);
                            }
                            setDateRange({
                                start: e.target.value === 'all' ? '' : start.toISOString().split('T')[0],
                                end: e.target.value === 'all' ? '' : today.toISOString().split('T')[0]
                            });
                        }}
                    >
                        <option value="today">Today</option>
                        <option value="week">This Week</option>
                        <option value="month">This Month</option>
                        <option value="all">All Time</option>
                    </select>
                    <Button variant="primary" onClick={() => router.push('/portal/billing')} className="tap-target shadow-lg shadow-emerald-500/20">
                        + New Bill
                    </Button>
                </div>
            </header>

            {/* KPI Cards Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <GlassCard className="p-4 flex items-center justify-between border-l-4 border-l-emerald-500">
                    <div>
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Total Sales</p>
                        <h3 className="text-xl md:text-2xl font-bold text-gray-800 mt-1">{fmt(metrics?.totalSales)}</h3>
                        <p className="text-[10px] text-emerald-600 font-bold mt-1">
                            +{metrics?.invoiceCount} Invoices
                        </p>
                    </div>
                    <div className="p-3 bg-emerald-100 rounded-full text-emerald-600">
                        💰
                    </div>
                </GlassCard>

                <GlassCard className="p-4 flex items-center justify-between border-l-4 border-l-blue-500">
                    <div>
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Avg. Invoice</p>
                        <h3 className="text-xl md:text-2xl font-bold text-gray-800 mt-1">{fmt(Math.round(metrics?.totalSales / (metrics?.invoiceCount || 1)))}</h3>
                    </div>
                    <div className="p-3 bg-blue-100 rounded-full text-blue-600">
                        🧾
                    </div>
                </GlassCard>

                <GlassCard className="p-4 flex items-center justify-between border-l-4 border-l-orange-500">
                    <div>
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Outstanding</p>
                        <h3 className="text-xl md:text-2xl font-bold text-gray-800 mt-1">{fmt(metrics?.outstanding)}</h3>
                        <p className="text-[10px] text-orange-600 font-bold mt-1">
                            Pending Payments
                        </p>
                    </div>
                    <div className="p-3 bg-orange-100 rounded-full text-orange-600">
                        ⚠️
                    </div>
                </GlassCard>

                <GlassCard className="p-4 flex items-center justify-between border-l-4 border-l-purple-500">
                    <div>
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Top Product</p>
                        <h3 className="text-sm md:text-md font-bold text-gray-800 mt-1 line-clamp-2">{metrics?.topProduct || 'N/A'}</h3>
                    </div>
                    <div className="p-3 bg-purple-100 rounded-full text-purple-600">
                        🏆
                    </div>
                </GlassCard>
            </div>

            {/* Main Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Sales Trend - Takes 2 cols on Desktop */}
                <div className="lg:col-span-2">
                    <SalesTrendChart data={salesTrend} />
                </div>
                {/* Category Sales - Takes 1 col */}
                <div className="lg:col-span-1">
                    <CategorySalesChart data={categorySales} />
                </div>
            </div>

            {/* Secondary Charts Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <ProductPerformanceChart data={productPerf} />
                <PaymentSplitChart data={paymentSplit} />
                <GSTSummaryChart data={gstSummary} />
            </div>

            {/* Quick Actions Footer */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Link href="/portal/inventory" className="block">
                    <GlassCard className="p-4 hover:bg-gray-50 transition-colors cursor-pointer text-center group">
                        <div className="text-2xl mb-2 group-hover:scale-110 transition-transform">📦</div>
                        <div className="font-bold text-sm text-gray-700">Inventory</div>
                    </GlassCard>
                </Link>
                <Link href="/portal/customers" className="block">
                    <GlassCard className="p-4 hover:bg-gray-50 transition-colors cursor-pointer text-center group">
                        <div className="text-2xl mb-2 group-hover:scale-110 transition-transform">👥</div>
                        <div className="font-bold text-sm text-gray-700">Customers</div>
                    </GlassCard>
                </Link>
                <Link href="/portal/reports" className="block">
                    <GlassCard className="p-4 hover:bg-gray-50 transition-colors cursor-pointer text-center group">
                        <div className="text-2xl mb-2 group-hover:scale-110 transition-transform">📊</div>
                        <div className="font-bold text-sm text-gray-700">Detailed Reports</div>
                    </GlassCard>
                </Link>
                <Link href="/portal/settings" className="block">
                    <GlassCard className="p-4 hover:bg-gray-50 transition-colors cursor-pointer text-center group">
                        <div className="text-2xl mb-2 group-hover:scale-110 transition-transform">⚙️</div>
                        <div className="font-bold text-sm text-gray-700">Settings</div>
                    </GlassCard>
                </Link>
            </div>
        </div>
    );
}
