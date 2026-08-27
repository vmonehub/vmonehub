'use client';

import Link from 'next/link';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { useShop } from '@/context/ShopContext';
import { useEffect, useState } from 'react';
import { DashboardService } from '@/services/dashboardService';
import { AlertTriangle, Package, ArrowRight } from 'lucide-react';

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
        <div className="space-y-4">
            <div>
                <h1 className="text-2xl font-black text-foreground">Notifications</h1>
                <p className="text-sm text-muted mt-1">
                    Operational reminders and account actions.
                </p>
            </div>

            {hasLowStockAlert && (
                <GlassCard variant="fresh" className="p-4">
                    <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4">
                        <div className="flex items-center gap-2 mb-2">
                            <AlertTriangle size={18} className="text-amber-600" />
                            <p className="text-sm font-bold text-amber-600">
                                Low Stock Alert: {lowStockItems.length} item(s)
                            </p>
                        </div>
                        <p className="mt-2 text-xs text-muted">
                            The following items are running low on stock:
                        </p>
                        <div className="mt-3 max-h-40 overflow-y-auto space-y-2">
                            {lowStockItems.slice(0, 5).map((item: any) => (
                                <div key={item.id} className="flex items-center justify-between text-xs bg-background/50 rounded p-2">
                                    <div className="flex items-center gap-2">
                                        <Package size={14} className="text-amber-500" />
                                        <span className="font-medium text-foreground">{item.name}</span>
                                        {item.sku && <span className="text-muted">({item.sku})</span>}
                                    </div>
                                    <span className="text-amber-600 font-semibold">
                                        {item.stock} {item.unit || 'pcs'} left
                                    </span>
                                </div>
                            ))}
                            {lowStockItems.length > 5 && (
                                <p className="text-xs text-center text-muted">
                                    +{lowStockItems.length - 5} more items
                                </p>
                            )}
                        </div>
                        <div className="mt-3">
                            <Link href="/portal/inventory?filter=lowstock">
                                <Button variant="fresh" size="sm" rightIcon={<ArrowRight size={14} />}>
                                    View Inventory
                                </Button>
                            </Link>
                        </div>
                    </div>
                </GlassCard>
            )}

            {hasActionRequired ? (
                <GlassCard variant="fresh" className="p-4">
                    <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4">
                        <p className="text-sm font-bold text-amber-600">
                            Action required: Complete payment profile
                        </p>
                        <p className="mt-2 text-xs text-muted">
                            {hasUpiGap
                                ? 'UPI ID is missing. '
                                : ''}
                            {hasBankGap
                                ? 'Bank details are incomplete.'
                                : ''}
                        </p>
                        <div className="mt-3">
                            <Link href="/portal/settings?tab=business-profile">
                                <Button variant="fresh" size="sm">
                                    Go to Settings
                                </Button>
                            </Link>
                        </div>
                    </div>
                </GlassCard>
            ) : !hasLowStockAlert ? (
                <GlassCard variant="fresh" className="p-6 text-sm text-muted">
                    No pending action items.
                </GlassCard>
            ) : null}
        </div>
    );
}
