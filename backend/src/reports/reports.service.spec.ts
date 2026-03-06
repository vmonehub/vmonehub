import { ReportsService } from './reports.service';

describe('ReportsService', () => {
  it('calculates netDue reduced by advance for same customer ID', async () => {
    const prismaMock: any = {
      customer: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'c1',
            name: 'Tamil Nadu Logistics',
            phone: '9876543213',
            invoices: [{ balanceDue: 106534.81, amountPaid: 0 }],
            ledgerEntries: [
              { type: 'CREDIT', refType: 'ADVANCE', amount: 95000 },
            ],
          },
        ]),
      },
    };

    const service = new ReportsService(prismaMock);
    const result: any[] = await service.getOutstandingReport('t1');

    expect(result).toHaveLength(1);
    expect(result[0].totalDue).toBeCloseTo(106534.81, 2);
    expect(result[0].advanceCredits).toBeCloseTo(95000, 2);
    expect(result[0].netDue).toBeCloseTo(11534.81, 2);
  });

  it('keeps strict ID logic when duplicate profile has the advance', async () => {
    const prismaMock: any = {
      customer: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'c_invoice',
            name: 'Tamil Nadu Logistics',
            phone: '9876543213',
            invoices: [{ balanceDue: 106534.81, amountPaid: 0 }],
            ledgerEntries: [],
          },
          {
            id: 'c_advance',
            name: 'Tamil Nadu Logistics',
            phone: '9876543213',
            invoices: [],
            ledgerEntries: [
              { type: 'CREDIT', refType: 'ADVANCE', amount: 95000 },
            ],
          },
        ]),
      },
    };

    const service = new ReportsService(prismaMock);
    const result: any[] = await service.getOutstandingReport('t1');

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('c_invoice');
    expect(result[0].advanceCredits).toBe(0);
    expect(result[0].netDue).toBeCloseTo(106534.81, 2);
    expect(result[0].hasDuplicateProfiles).toBe(true);
  });

  it('shows reduced net due after merge (same ID has invoices and advance)', async () => {
    const prismaMock: any = {
      customer: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'c_merged',
            name: 'Tamil Nadu Logistics',
            phone: '9876543213',
            invoices: [{ balanceDue: 106534.81, amountPaid: 0 }],
            ledgerEntries: [
              { type: 'CREDIT', refType: 'ADVANCE', amount: 95000 },
            ],
          },
        ]),
      },
    };

    const service = new ReportsService(prismaMock);
    const result: any[] = await service.getOutstandingReport('t1');

    expect(result).toHaveLength(1);
    expect(result[0].netDue).toBeCloseTo(11534.81, 2);
    expect(result[0].unappliedCredits).toBeCloseTo(95000, 2);
  });

  it('applies cancellation adjustment credits to outstanding', async () => {
    const prismaMock: any = {
      customer: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'c_adjusted',
            name: 'Bright Pharma',
            phone: '9777777777',
            invoices: [
              {
                id: 'inv_due',
                balanceDue: 16580,
                amountPaid: 0,
                status: 'PARTIAL',
              },
              {
                id: 'inv_cancel_paid',
                balanceDue: 0,
                amountPaid: 3422,
                status: 'CANCELLED',
              },
            ],
            ledgerEntries: [
              { type: 'CREDIT', refType: 'ADVANCE', amount: 5000 },
              {
                type: 'CREDIT',
                refType: 'ADJUSTMENT',
                refId: 'inv_cancel_paid',
                amount: 3422,
              },
            ],
          },
        ]),
      },
    };

    const service = new ReportsService(prismaMock);
    const result: any[] = await service.getOutstandingReport('t1');

    expect(result).toHaveLength(1);
    expect(result[0].totalDue).toBeCloseTo(16580, 2);
    expect(result[0].advanceCredits).toBeCloseTo(8422, 2);
    expect(result[0].unappliedCredits).toBeCloseTo(8422, 2);
    expect(result[0].netDue).toBeCloseTo(8158, 2);
  });

  it('ignores unpaid cancellation adjustment while calculating usable credits', async () => {
    const prismaMock: any = {
      customer: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'c_unpaid_cancel',
            name: 'Elite Textiles',
            phone: '9888888888',
            invoices: [
              {
                id: 'inv_due',
                balanceDue: 22033.72,
                amountPaid: 0,
                status: 'PARTIAL',
              },
              {
                id: 'inv_cancel_unpaid',
                balanceDue: 0,
                amountPaid: 0,
                status: 'CANCELLED',
              },
            ],
            ledgerEntries: [
              {
                type: 'CREDIT',
                refType: 'ADJUSTMENT',
                refId: 'inv_cancel_unpaid',
                amount: 36580,
              },
            ],
          },
        ]),
      },
    };

    const service = new ReportsService(prismaMock);
    const result: any[] = await service.getOutstandingReport('t1');

    expect(result).toHaveLength(1);
    expect(result[0].totalDue).toBeCloseTo(22033.72, 2);
    expect(result[0].advanceCredits).toBeCloseTo(0, 2);
    expect(result[0].netDue).toBeCloseTo(22033.72, 2);
  });

  it('does not include customer in outstanding when credits fully cover due', async () => {
    const prismaMock: any = {
      customer: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'c_zero_net',
            name: 'Elite Textiles',
            phone: '9888888888',
            invoices: [{ balanceDue: 22033.72, amountPaid: 0 }],
            ledgerEntries: [
              { type: 'CREDIT', refType: 'ADVANCE', amount: 36580 },
            ],
          },
        ]),
      },
    };

    const service = new ReportsService(prismaMock);
    const result: any[] = await service.getOutstandingReport('t1');

    expect(result).toHaveLength(0);
  });

  it('includes purchase + operating expenses in profit loss', async () => {
    const prismaMock: any = {
      expense: {
        aggregate: jest.fn().mockResolvedValue({
          _sum: { amount: 1000, gstAmount: 180 },
        }),
      },
      purchase: {
        aggregate: jest.fn().mockResolvedValue({
          _sum: { totalAmount: 5000 },
        }),
      },
      customer: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      invoice: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };

    const service: any = new ReportsService(prismaMock);
    jest.spyOn(service, 'getDashboardMetrics').mockResolvedValue({
      totalSales: 10000,
      totalPaid: 0,
      totalOutstanding: 0,
      invoiceCount: 0,
    });

    const pl = await service.getProfitLoss('tenant-1');
    expect(pl.revenue).toBe(10000);
    expect(pl.operatingExpenses).toBe(1180);
    expect(pl.purchaseExpenses).toBe(5000);
    expect(pl.expenses).toBe(6180);
    expect(pl.netProfit).toBe(3820);
  });
});
