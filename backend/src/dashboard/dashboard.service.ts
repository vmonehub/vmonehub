import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService) { }

  async getStats() {
    // 1. Tenant Stats - all categories
    const totalTenants = await this.prisma.tenant.count({
      where: {
        status: {
          not: 'REMOVED',
        },
      },
    });

    const activeTenants = await this.prisma.tenant.count({
      where: {
        status: 'ACTIVE',
        subscription: {
          status: 'ACTIVE',
        },
      },
    });

    const removedTenants = await this.prisma.tenant.count({
      where: {
        status: 'REMOVED',
      },
    });

    const notActivatedTenants = await this.prisma.tenant.count({
      where: {
        AND: [
          { status: { not: 'REMOVED' } },
          {
            OR: [
              { subscription: null },
              { subscription: { status: { not: 'ACTIVE' } } },
            ],
          },
        ],
      },
    });

    // 2. Sales Executive Stats
    const totalSalesExecs = await this.prisma.salesExecutive.count({
      where: { status: 'ACTIVE' },
    });

    // 3. Revenue Stats - From Subscriptions
    const totalRevenueResult = await this.prisma.subscription.aggregate({
      where: {
        paymentStatus: 'PAID', // Only count paid subscriptions
      },
      _sum: {
        amountPaid: true,
      },
    });
    const totalRevenue = totalRevenueResult._sum.amountPaid?.toNumber() || 0;

    // Calculate Growth (This Month vs Last Month)
    const now = new Date();
    const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);

    const revenueThisMonthResult = await this.prisma.subscription.aggregate({
      where: {
        paymentStatus: 'PAID',
        createdAt: {
          gte: startOfThisMonth,
        },
      },
      _sum: {
        amountPaid: true,
      },
    });
    const revenueThisMonth = revenueThisMonthResult._sum.amountPaid?.toNumber() || 0;

    const revenueLastMonthResult = await this.prisma.subscription.aggregate({
      where: {
        paymentStatus: 'PAID',
        createdAt: {
          gte: startOfLastMonth,
          lte: endOfLastMonth,
        },
      },
      _sum: {
        amountPaid: true,
      },
    });
    const revenueLastMonth = revenueLastMonthResult._sum.amountPaid?.toNumber() || 0;

    let growthPercentage = 0;
    if (revenueLastMonth > 0) {
      growthPercentage = ((revenueThisMonth - revenueLastMonth) / revenueLastMonth) * 100;
    } else if (revenueThisMonth > 0) {
      growthPercentage = 100; // 0 to something is 100% growth (effectively infinite, but cap at 100 for UI)
    }

    // Pending Commissions (awaiting admin approval)
    const pendingCommissions = await this.prisma.commission.aggregate({
      where: { status: 'PENDING' },
      _sum: { amount: true },
      _count: { id: true },
    });

    const approvedCommissions = await this.prisma.commission.aggregate({
      where: { status: 'APPROVED' },
      _sum: { amount: true },
      _count: { id: true },
    });

    const pendingPayoutRequests = await this.prisma.payout.findMany({
      where: {
        status: {
          in: ['REQUESTED', 'APPROVED'],
        },
      },
      include: {
        salesExecutive: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: { requestedAt: 'desc' },
      take: 8,
    });
    const pendingPayoutRequestAmount = pendingPayoutRequests.reduce(
      (sum, payout) => sum + Number(payout.amount || 0),
      0,
    );

    // 4. Recent Activity (Last 5 tenants, excluding REMOVED)
    const recentTenants = await this.prisma.tenant.findMany({
      where: {
        status: {
          not: 'REMOVED',
        },
      },
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: {
        subscription: { include: { plan: true } },
        activation: { include: { salesExecutive: true } },
      },
    });

    return {
      revenue: {
        total: totalRevenue,
        growth: parseFloat(growthPercentage.toFixed(1)),
      },
      tenants: {
        total: totalTenants,
        active: activeTenants,
        removed: removedTenants,
        notActivated: notActivatedTenants,
        newToday: 0, // logic for 'created today' can be added later
      },
      commissions: {
        pending: pendingCommissions._sum.amount || 0, // backward compatibility
        pendingAmount: pendingCommissions._sum.amount || 0,
        pendingCount: pendingCommissions._count.id || 0,
        approvedAmount: approvedCommissions._sum.amount || 0,
        approvedCount: approvedCommissions._count.id || 0,
      },
      payoutRequests: {
        pendingCount: pendingPayoutRequests.length,
        pendingAmount: pendingPayoutRequestAmount,
        recent: pendingPayoutRequests.map((payout) => ({
          id: payout.id,
          salesId: payout.salesId,
          salesName: payout.salesExecutive?.name || 'Sales Executive',
          salesEmail: payout.salesExecutive?.email || null,
          amount: Number(payout.amount || 0),
          status: payout.status,
          requestedAt: payout.requestedAt,
        })),
      },
      systemHealth: 99.9,
      recentActivity: recentTenants.map((t) => ({
        id: t.id,
        name: t.name,
        plan: t.subscription?.plan?.name || 'Not Activated',
        status: t.status,
        subscriptionStatus: t.subscription?.status || 'None',
        onboardedBy: t.activation?.salesExecutive?.name || 'Admin',
        initials: t.name.substring(0, 2).toUpperCase(),
      })),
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
          gte: today,
        },
      },
      _sum: {
        grandTotal: true,
      },
      _count: {
        id: true,
      },
    });

    // 2. Low Stock Items
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: { subscription: { include: { plan: true } } },
    });

    const businessConfig = (tenant?.businessConfig as any) || {};
    const globalThreshold = parseFloat(businessConfig.lowStockThreshold) || 10;

    // Fetch all items for this tenant to check stock (can be optimized if many items)
    const items = await this.prisma.item.findMany({
      where: { tenantId },
    });

    const lowStockItems = items.filter((item) => {
      const threshold =
        (item as any).lowStockThreshold !== null
          ? parseFloat((item as any).lowStockThreshold.toString())
          : globalThreshold;
      return parseFloat((item as any).stock.toString()) <= threshold;
    });

    const lowStockCount = lowStockItems.length;
    const lowStockPreview = lowStockItems
      .sort(
        (a, b) =>
          parseFloat((a as any).stock.toString()) -
          parseFloat((b as any).stock.toString()),
      )
      .slice(0, 3);

    // 3. Recent Transactions
    const recentInvoices = await this.prisma.invoice.findMany({
      where: { tenantId },
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: { customer: true, items: true },
    });

    // 4. Subscription Info
    // (Removed redundant tenant fetch, already fetched in Step 2)

    return {
      salesToday: {
        amount: todaySales._sum.grandTotal || 0,
        count: todaySales._count.id || 0,
      },
      lowStock: lowStockCount,
      lowStockItems: lowStockPreview.map((item) => ({
        id: item.id,
        name: item.name,
        stock: item.stock,
        unit: item.unit,
      })),
      monthlyGoal: 65, // Mock for now, could be dynamic later
      subscription: {
        plan: (tenant as any)?.subscription?.plan?.name || 'Standard',
        validTill: (tenant as any)?.subscription?.endDate || new Date(),
      },
      recentTransactions: recentInvoices.map((inv) => ({
        id: inv.number,
        customer: inv.customer?.name || 'Walk-in',
        items: inv.items.length,
        amount: inv.grandTotal,
        status: inv.status,
      })),
    };
  }
}
