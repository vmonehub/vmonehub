import { DashboardService } from './dashboard.service';

describe('DashboardService', () => {
  let service: DashboardService;
  let prismaMock: any;

  beforeEach(() => {
    const mockDecimal = (val: number) => ({
      toNumber: () => val,
    });

    prismaMock = {
      tenant: { count: jest.fn(), findUnique: jest.fn(), findMany: jest.fn() },
      salesExecutive: { count: jest.fn() },
      subscription: { aggregate: jest.fn(), count: jest.fn() },
      commission: { aggregate: jest.fn() },
      payout: { findMany: jest.fn() },
      invoice: {
        count: jest.fn(),
        aggregate: jest.fn(),
        findMany: jest.fn(),
      },
      customer: { count: jest.fn() },
      item: { findMany: jest.fn(), count: jest.fn() },
    };

    service = new DashboardService(prismaMock);
  });

  describe('getStats', () => {
    it('returns platform-wide statistics with correct structure', async () => {
      const mockDecimal = (val: number) => ({ toNumber: () => val });

      prismaMock.tenant.count
        .mockResolvedValueOnce(100) // totalTenants
        .mockResolvedValueOnce(80) // activeTenants
        .mockResolvedValueOnce(5) // removedTenants
        .mockResolvedValueOnce(15); // notActivatedTenants

      prismaMock.salesExecutive.count.mockResolvedValueOnce(10);

      prismaMock.subscription.aggregate
        .mockResolvedValueOnce({ _sum: { amountPaid: mockDecimal(500000) } })
        .mockResolvedValueOnce({ _sum: { amountPaid: mockDecimal(50000) } })
        .mockResolvedValueOnce({ _sum: { amountPaid: mockDecimal(40000) } });

      prismaMock.commission.aggregate
        .mockResolvedValueOnce({
          _sum: { amount: mockDecimal(5000) },
          _count: { id: 3 },
        })
        .mockResolvedValueOnce({
          _sum: { amount: mockDecimal(10000) },
          _count: { id: 5 },
        });

      prismaMock.payout.findMany.mockResolvedValueOnce([]);
      prismaMock.tenant.findMany.mockResolvedValueOnce([]);

      const result = await service.getStats();

      expect(result.tenants.total).toBe(100);
      expect(result.tenants.active).toBe(80);
      expect(result.tenants.removed).toBe(5);
      expect(result.tenants.notActivated).toBe(15);
      expect(result.revenue.total).toBe(500000);
      expect(result.recentActivity).toEqual([]);
    });
  });

  describe('getTenantStats', () => {
    it('returns tenant-specific statistics', async () => {
      const mockDecimal = (val: number) => ({ toNumber: () => val });

      prismaMock.invoice.aggregate.mockResolvedValueOnce({
        _sum: { grandTotal: mockDecimal(25000) },
        _count: { id: 15 },
      });

      prismaMock.tenant.findUnique.mockResolvedValueOnce({
        id: 'tenant-1',
        businessConfig: {},
        subscription: {
          plan: { name: 'Pro' },
          endDate: new Date('2025-12-31'),
        },
      });

      prismaMock.item.findMany.mockResolvedValueOnce([
        {
          id: '1',
          name: 'Item 1',
          stock: mockDecimal(5),
          unit: 'NOS',
          lowStockThreshold: null,
        },
        {
          id: '2',
          name: 'Item 2',
          stock: mockDecimal(50),
          unit: 'KGS',
          lowStockThreshold: null,
        },
      ]);

      prismaMock.invoice.findMany.mockResolvedValueOnce([
        {
          number: 'INV-001',
          customer: { name: 'Customer A' },
          items: [{}, {}],
          grandTotal: mockDecimal(1500),
          status: 'PAID',
        },
      ]);

      const result = await service.getTenantStats('tenant-1');

      expect(result.salesToday.count).toBe(15);
      expect(result.lowStockItems.length).toBeLessThanOrEqual(3);
      expect(result.subscription.plan).toBe('Pro');
      expect(result.recentTransactions).toHaveLength(1);
      expect(result.recentTransactions[0].customer).toBe('Customer A');
    });
  });
});
