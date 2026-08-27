import { CustomersService } from './customers.service';

describe('CustomersService', () => {
  let service: CustomersService;
  let prismaMock: any;

  beforeEach(() => {
    prismaMock = {
      customer: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        deleteMany: jest.fn(),
      },
      invoice: {
        findMany: jest.fn(),
      },
      customerLedger: {
        aggregate: jest.fn(),
        findMany: jest.fn(),
      },
      $transaction: jest.fn(),
    };

    service = new CustomersService(prismaMock);
  });

  describe('mergeCustomers', () => {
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

      prismaMock.$transaction.mockImplementation(async (fn: any) => fn(txMock));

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

  describe('delete', () => {
    it('deletes customer when it belongs to the tenant', async () => {
      prismaMock.customer.findFirst.mockResolvedValueOnce({
        id: 'cust-1',
        tenantId: 'tenant-1',
        name: 'Test Customer',
      });
      prismaMock.customer.delete.mockResolvedValueOnce({
        id: 'cust-1',
        name: 'Test Customer',
      });

      const result = await service.delete('cust-1', 'tenant-1');

      expect(result.id).toBe('cust-1');
      expect(prismaMock.customer.delete).toHaveBeenCalledWith({
        where: { id: 'cust-1' },
      });
    });

    it('throws error when customer does not belong to tenant', async () => {
      prismaMock.customer.findFirst.mockResolvedValueOnce(null);

      await expect(service.delete('cust-1', 'tenant-1')).rejects.toThrow(
        'Customer not found',
      );
    });
  });

  describe('deleteBulk', () => {
    it('deletes multiple customers scoped to tenant', async () => {
      prismaMock.customer.deleteMany.mockResolvedValueOnce({ count: 3 });

      await service.deleteBulk(['1', '2', '3'], 'tenant-1');

      expect(prismaMock.customer.deleteMany).toHaveBeenCalledWith({
        where: {
          id: { in: ['1', '2', '3'] },
          tenantId: 'tenant-1',
        },
      });
    });
  });

  describe('getCustomerInvoices', () => {
    it('returns customer invoices when customer belongs to tenant', async () => {
      const mockCustomer = {
        id: 'cust-1',
        name: 'Test Customer',
        phone: '1234567890',
        email: 'test@example.com',
      };
      const mockInvoices = [
        {
          id: 'inv-1',
          number: 'INV-001',
          date: new Date(),
          status: 'PAID',
          paymentStatus: 'PAID',
          paymentMode: 'CASH',
          grandTotal: 1000,
          amountPaid: 1000,
          balanceDue: 0,
        },
      ];

      prismaMock.customer.findFirst.mockResolvedValueOnce(mockCustomer);
      prismaMock.invoice.findMany.mockResolvedValueOnce(mockInvoices);

      const result = await service.getCustomerInvoices('cust-1', 'tenant-1');

      expect(result.customer).toEqual(mockCustomer);
      expect(result.invoices).toHaveLength(1);
      expect(result.totals.totalInvoiced).toBe(1000);
    });

    it('returns empty result when customer not found', async () => {
      prismaMock.customer.findFirst.mockResolvedValueOnce(null);

      const result = await service.getCustomerInvoices('cust-1', 'tenant-1');

      expect(result.customer).toBeNull();
      expect(result.invoices).toEqual([]);
      expect(result.totals.totalInvoiced).toBe(0);
    });
  });
});
