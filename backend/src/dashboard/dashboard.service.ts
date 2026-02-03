
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
    constructor(private prisma: PrismaService) { }

    async getStats() {
        // 1. Tenant Stats
        const totalTenants = await this.prisma.tenant.count();
        const activeTenants = await this.prisma.tenant.count({
            where: {
                subscription: {
                    status: 'ACTIVE'
                }
            }
        });

        // 2. Sales Executive Stats
        const totalSalesExecs = await this.prisma.salesExecutive.count({
            where: { status: 'ACTIVE' }
        });

        // 3. Revenue Stats (Sum of all completed payments/commissions for now, or mock logic if table missing)
        // For now, let sum pending commissions as revenue indicator or just mock if no payment table
        // We have 'Commission' table? Let's check schema via logic.
        // Assuming we want "Total Revenue" from subscriptions? 
        // For MVP, we might not have a Payments table yet. Let's use 0 or calculate from plan prices of active users?
        // Let's check Commission table for "Pending Commissions"
        const pendingCommissions = await this.prisma.commission.aggregate({
            where: { status: 'PENDING' },
            _sum: { amount: true }
        });

        // 4. Recent Activity (Last 5 tenants)
        const recentTenants = await this.prisma.tenant.findMany({
            take: 5,
            orderBy: { createdAt: 'desc' },
            include: {
                subscription: { include: { plan: true } },
                activation: { include: { salesExecutive: true } }
            }
        });

        return {
            revenue: {
                total: 0, // Placeholder until Payment table exists
                growth: 12 // Hardcoded growth for UI demo
            },
            tenants: {
                total: totalTenants,
                active: activeTenants,
                newToday: 0 // logic for 'created today' can be added later
            },
            commissions: {
                pending: pendingCommissions._sum.amount || 0
            },
            systemHealth: 99.9,
            recentActivity: recentTenants.map(t => ({
                id: t.id,
                name: t.name,
                plan: t.subscription?.plan?.name || 'Standard',
                status: t.subscription?.status || 'Active',
                onboardedBy: t.activation?.salesExecutive?.name || 'Admin',
                initials: t.name.substring(0, 2).toUpperCase()
            }))
        };
    }

    async getTenantStats(tenantId: string) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // 1. Total Sales Today
        const todaySales = await this.prisma.invoice.aggregate({
            where: {
                tenantId,
                createdAt: {
                    gte: today
                }
            },
            _sum: {
                grandTotal: true
            },
            _count: {
                id: true
            }
        });

        // 2. Low Stock Items
        const tenant = await this.prisma.tenant.findUnique({
            where: { id: tenantId },
            include: { subscription: { include: { plan: true } } }
        });

        const businessConfig = (tenant?.businessConfig as any) || {};
        const globalThreshold = parseFloat(businessConfig.lowStockThreshold) || 10;

        // Fetch all items for this tenant to check stock (can be optimized if many items)
        const items = await this.prisma.item.findMany({
            where: { tenantId }
        });

        const lowStockItems = items.filter(item => {
            const threshold = (item as any).lowStockThreshold !== null
                ? parseFloat((item as any).lowStockThreshold.toString())
                : globalThreshold;
            return parseFloat((item as any).stock.toString()) <= threshold;
        });

        const lowStockCount = lowStockItems.length;
        const lowStockPreview = lowStockItems
            .sort((a, b) => parseFloat((a as any).stock.toString()) - parseFloat((b as any).stock.toString()))
            .slice(0, 3);

        // 3. Recent Transactions
        const recentInvoices = await this.prisma.invoice.findMany({
            where: { tenantId },
            take: 5,
            orderBy: { createdAt: 'desc' },
            include: { customer: true, items: true }
        });

        // 4. Subscription Info
        // (Removed redundant tenant fetch, already fetched in Step 2)

        return {
            salesToday: {
                amount: todaySales._sum.grandTotal || 0,
                count: todaySales._count.id || 0
            },
            lowStock: lowStockCount,
            lowStockItems: lowStockPreview.map(item => ({
                id: item.id,
                name: item.name,
                stock: item.stock,
                unit: item.unit
            })),
            monthlyGoal: 65, // Mock for now, could be dynamic later
            subscription: {
                plan: (tenant as any)?.subscription?.plan?.name || 'Standard',
                validTill: (tenant as any)?.subscription?.endDate || new Date()
            },
            recentTransactions: recentInvoices.map(inv => ({
                id: inv.number,
                customer: inv.customer?.name || 'Walk-in',
                items: inv.items.length,
                amount: inv.grandTotal,
                status: inv.status
            }))
        };
    }
}
