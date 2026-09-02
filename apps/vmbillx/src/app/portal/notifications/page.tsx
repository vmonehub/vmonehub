'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { useShop } from '@/context/ShopContext';
import { useEffect, useState } from 'react';
import { DashboardService } from '@/services/dashboardService';
import { AlertTriangle, Package, ArrowRight, CheckCircle2, Bell, ShieldAlert, Settings, ArrowUpRight } from 'lucide-react';

export default function PortalNotificationsPage() {
    const { shopDetails } = useShop();
    const [lowStockItems, setLowStockItems] = useState<any[]>([]);
    const [loadingLowStock, setLoadingLowStock] = useState(true);

    const hasBankGap = !shopDetails?.paymentProfile?.isBankDetailsComplete;
    const hasUpiGap = Boolean(
        shopDetails?.paymentProfile?.upiQrEnabled
        && !shopDetails?.paymentProfile?.isUpiComplete,
    );
    const hasActionRequired = Boolean(hasBankGap || hasUpiGap);
    const hasLowStockAlert = lowStockItems.length > 0;
    const totalAlerts = (hasLowStockAlert ? 1 : 0) + (hasActionRequired ? 1 : 0);

    useEffect(() => {
        const fetchLowStock = async () => {
            try {
                const items = await DashboardService.getLowStockItems();
                setLowStockItems(items || []);
            } catch (e) {
                console.error('Failed to fetch low stock items:', e);
            } finally {
                setLoadingLowStock(false);
            }
        };
        fetchLowStock();
    }, []);

    return (
        <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6 py-6 pb-16 space-y-6">
            {/* 1. Header */}
            <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                    <h1 className="text-[20px] font-semibold leading-6 text-gray-900">Notifications &amp; Operations Inbox</h1>
                    <p className="mt-1 text-[13px] text-gray-500">
                        Operational reminders, low stock threshold warnings, and billing profile setup requirements.
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <Link href="/portal/settings?tab=business-profile">
                        <Button 
                            variant="outline"
                            size="sm"
                            className="h-8 text-[12px] border-gray-200 bg-white text-gray-700 hover:bg-gray-50 shadow-sm"
                            leftIcon={<Settings size={13} />}
                        >
                            Notification Preferences
                        </Button>
                    </Link>
                </div>
            </header>

            {/* 2. KPI Cards */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Active Operational Alerts</span>
                    <span className={`text-[20px] font-semibold font-sans tabular-nums ${totalAlerts > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                        {totalAlerts}
                    </span>
                    <span className="text-[11px] text-gray-400">Items requiring manager attention</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Critical Stock Items</span>
                    <span className={`text-[20px] font-semibold font-sans tabular-nums ${lowStockItems.length > 0 ? 'text-rose-600' : 'text-gray-900'}`}>
                        {lowStockItems.length}
                    </span>
                    <span className="text-[11px] text-gray-400">Below minimum reorder level</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Compliance &amp; Banking</span>
                    <span className={`text-[20px] font-semibold font-sans ${hasActionRequired ? 'text-amber-600' : 'text-emerald-600'}`}>
                        {hasActionRequired ? 'Pending' : '100%'}
                    </span>
                    <span className="text-[11px] text-gray-400">Payment &amp; invoice readiness</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Audit Status</span>
                    <span className="text-[20px] font-semibold text-blue-700 font-sans">
                        Optimal
                    </span>
                    <span className="text-[11px] text-gray-400">E-invoice &amp; GSTR sync healthy</span>
                </div>
            </div>

            {/* 3. Alerts Feed */}
            <div className="space-y-4">
                {hasLowStockAlert && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-4 shadow-sm space-y-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className="p-1.5 rounded-md bg-amber-100 text-amber-700">
                                    <AlertTriangle size={16} />
                                </div>
                                <div>
                                    <h3 className="text-[13px] font-semibold text-gray-900">
                                        Low Stock Alert: {lowStockItems.length} item(s) below reorder threshold
                                    </h3>
                                    <p className="text-[11px] text-gray-500">
                                        Replenishment purchase orders recommended to prevent fulfillment stockouts.
                                    </p>
                                </div>
                            </div>
                            <Link href="/portal/inventory?filter=lowstock">
                                <Button 
                                    variant="outline" 
                                    size="sm" 
                                    className="h-8 text-[12px] border-amber-300 bg-white text-amber-800 hover:bg-amber-100/50 shadow-sm"
                                    rightIcon={<ArrowUpRight size={13} />}
                                >
                                    Reorder in Inventory
                                </Button>
                            </Link>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-1">
                            {lowStockItems.slice(0, 6).map((item: any) => (
                                <div key={item.id} className="flex items-center justify-between p-2 rounded-md bg-white border border-amber-100 text-[12px]">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <Package size={13} className="text-amber-500 shrink-0" />
                                        <span className="font-medium text-gray-900 truncate">{item.name}</span>
                                    </div>
                                    <span className="text-rose-600 font-semibold text-[11px] tabular-nums shrink-0">
                                        {item.stock} {item.unit || 'pcs'}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {hasActionRequired && (
                    <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                            <div className="p-1.5 rounded-md bg-blue-100 text-blue-700">
                                <ShieldAlert size={16} />
                            </div>
                            <div>
                                <h3 className="text-[13px] font-semibold text-gray-900">
                                    Action Required: Complete Merchant Payment Profile
                                </h3>
                                <p className="text-[11px] text-gray-500">
                                    {hasUpiGap ? 'UPI VPA / QR code is missing. ' : ''}
                                    {hasBankGap ? 'Bank account details for invoice remittances are incomplete.' : ''}
                                </p>
                            </div>
                        </div>
                        <Link href="/portal/settings?tab=business-profile">
                            <Button 
                                variant="fresh" 
                                size="sm" 
                                className="h-8 text-[12px] !bg-blue-600 hover:!bg-blue-700 text-white shadow-sm shrink-0"
                                rightIcon={<ArrowRight size={13} />}
                            >
                                Complete Profile
                            </Button>
                        </Link>
                    </div>
                )}

                {!hasLowStockAlert && !hasActionRequired && (
                    <div className="rounded-lg border border-gray-200 bg-white p-12 text-center space-y-3 shadow-sm">
                        <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto text-emerald-600">
                            <CheckCircle2 size={20} />
                        </div>
                        <div>
                            <h3 className="font-semibold text-[14px] text-gray-900">All Operations Clear</h3>
                            <p className="text-[12px] text-gray-500 mt-0.5">
                                No pending operational warnings, low stock alerts, or compliance action items at this time.
                            </p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
