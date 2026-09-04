import { ItemsService } from './items.service';

describe('ItemsService', () => {
  let service: ItemsService;
  let prismaMock: any;

  beforeEach(() => {
    prismaMock = {
      item: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        deleteMany: jest.fn(),
      },
      tenant: {
        findUnique: jest.fn(),
      },
      $transaction: jest.fn(),
    };

    service = new ItemsService(prismaMock);
  });

  describe('findAll', () => {
    it('returns items for a tenant ordered by createdAt desc', async () => {
      const mockItems = [
        { id: '1', name: 'Item 1', tenantId: 'tenant-1' },
        { id: '2', name: 'Item 2', tenantId: 'tenant-1' },
      ];
      prismaMock.item.findMany.mockResolvedValueOnce(mockItems);

      const result = await service.findAll('tenant-1');

      expect(result).toEqual(mockItems);
      expect(prismaMock.item.findMany).toHaveBeenCalledWith({
        where: { tenantId: 'tenant-1', deletedAt: null },
        orderBy: { createdAt: 'desc' },
      });
    });

    it('returns empty array when no items exist', async () => {
      prismaMock.item.findMany.mockResolvedValueOnce([]);

      const result = await service.findAll('tenant-1');

      expect(result).toEqual([]);
    });
  });

  describe('create', () => {
    it('creates an item with tenantId and default tax rate', async () => {
      const input = {
        name: 'Test Item',
        price: 100,
        sku: 'SKU001',
      };
      const createdItem = {
        id: '1',
        ...input,
        tenantId: 'tenant-1',
        taxRate: 18,
      };

      prismaMock.tenant.findUnique.mockResolvedValueOnce({
        id: 'tenant-1',
        defaultGstRate: 18,
      });
      prismaMock.item.create.mockResolvedValueOnce(createdItem);

      const result = await service.create(input, 'tenant-1');

      expect(result).toEqual(createdItem);
      expect(prismaMock.item.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            name: 'Test Item',
            tenantId: 'tenant-1',
          }),
        }),
      );
    });
  });

  describe('update', () => {
    it('updates an item when it belongs to the tenant', async () => {
      const existingItem = {
        id: '1',
        name: 'Old Name',
        tenantId: 'tenant-1',
        defaultDiscountType: 'NONE',
        defaultDiscountValue: 0,
        averageCost: null,
        standardCost: null,
      };
      const updatedItem = { ...existingItem, name: 'New Name' };

      prismaMock.item.findFirst.mockResolvedValueOnce(existingItem);
      prismaMock.tenant.findUnique.mockResolvedValueOnce({
        id: 'tenant-1',
        defaultGstRate: 18,
      });
      prismaMock.item.update.mockResolvedValueOnce(updatedItem);

      const result = await service.update(
        '1',
        { name: 'New Name' },
        'tenant-1',
      );

      expect(result.name).toBe('New Name');
      expect(prismaMock.item.update).toHaveBeenCalled();
    });

    it('throws error when item does not belong to tenant', async () => {
      prismaMock.item.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.update('1', { name: 'New Name' }, 'tenant-1'),
      ).rejects.toThrow('Item not found or access denied');
    });
  });

  describe('remove (soft delete)', () => {
    it('soft deletes item by setting isActive false and deletedAt', async () => {
      prismaMock.item.updateMany.mockResolvedValueOnce({ count: 1 });

      await service.remove('item-1', 'tenant-1');

      expect(prismaMock.item.updateMany).toHaveBeenCalledWith({
        where: { id: 'item-1', tenantId: 'tenant-1' },
        data: { isActive: false, deletedAt: expect.any(Date) },
      });
    });
  });

  describe('removeBulk (soft delete)', () => {
    it('soft deletes multiple items scoped to tenant', async () => {
      prismaMock.item.updateMany.mockResolvedValueOnce({ count: 3 });

      await service.removeBulk(['1', '2', '3'], 'tenant-1');

      expect(prismaMock.item.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['1', '2', '3'] }, tenantId: 'tenant-1' },
        data: { isActive: false, deletedAt: expect.any(Date) },
      });
    });
  });
});
