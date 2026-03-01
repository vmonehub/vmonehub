import { CustomersService } from './customers.service';

describe('CustomersService.mergeCustomers', () => {
  it('moves invoice and ledger references and writes audit log', async () => {
    const txMock: any = {
      customer: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce({
            id: 'source-customer',
            tenantId: 'tenant-1',
            name: 'Tamil Nadu Logistics',
          })
          .mockResolvedValueOnce({
            id: 'target-customer',
            tenantId: 'tenant-1',
            name: 'Tamil Nadu Logistics',
          }),
        update: jest.fn().mockResolvedValue({}),
      },
      invoice: {
        updateMany: jest.fn().mockResolvedValue({ count: 6 }),
      },
      customerLedger: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      auditLog: {
        create: jest.fn().mockResolvedValue({}),
      },
    };

    const prismaMock: any = {
      $transaction: jest.fn().mockImplementation(async (fn: any) => fn(txMock)),
    };

    const service = new CustomersService(prismaMock);
    const result = await service.mergeCustomers({
      tenantId: 'tenant-1',
      sourceCustomerId: 'source-customer',
      targetCustomerId: 'target-customer',
      operatorUserId: 'operator-1',
    });

    expect(txMock.invoice.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ customerId: 'source-customer' }),
        data: expect.objectContaining({ customerId: 'target-customer' }),
      }),
    );
    expect(txMock.customerLedger.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ customerId: 'source-customer' }),
        data: expect.objectContaining({ customerId: 'target-customer' }),
      }),
    );
    expect(txMock.auditLog.create).toHaveBeenCalled();
    expect(result.movedInvoices).toBe(6);
    expect(result.movedLedgerEntries).toBe(1);
  });
});
