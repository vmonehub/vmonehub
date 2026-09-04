import { Test, TestingModule } from '@nestjs/testing';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { MasterDataService } from './master-data.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestException } from '@nestjs/common';

describe('MasterDataService', () => {
  let service: MasterDataService;
  let prismaMock: Record<string, any>;
  let cacheMock: Record<string, any>;

  beforeEach(async () => {
    prismaMock = {
      uQCMaster: {
        findMany: jest.fn(),
        create: jest.fn(),
        delete: jest.fn(),
        deleteMany: jest.fn(),
      },
      gstStateMaster: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        delete: jest.fn(),
        deleteMany: jest.fn(),
      },
      expenseMaster: {
        findMany: jest.fn(),
        create: jest.fn(),
        delete: jest.fn(),
        deleteMany: jest.fn(),
      },
      hSNMaster: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        deleteMany: jest.fn(),
      },
      sACMaster: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        deleteMany: jest.fn(),
      },
    };

    cacheMock = {
      get: jest.fn().mockResolvedValue(undefined),
      set: jest.fn().mockResolvedValue(undefined),
      del: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MasterDataService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: CACHE_MANAGER, useValue: cacheMock },
      ],
    }).compile();

    service = module.get<MasterDataService>(MasterDataService);
  });

  describe('getUQC', () => {
    it('returns cached data when available', async () => {
      const cachedData = [{ code: 'KGS', description: 'KILOGRAMS' }];
      cacheMock.get.mockResolvedValueOnce(cachedData);

      const result = await service.getUQC();

      expect(result).toEqual(cachedData);
      expect(prismaMock.uQCMaster.findMany).not.toHaveBeenCalled();
    });

    it('queries database and caches result when no cache', async () => {
      const dbData = [
        { code: 'KGS', description: 'KILOGRAMS' },
        { code: 'NOS', description: 'NUMBERS' },
      ];
      prismaMock.uQCMaster.findMany.mockResolvedValueOnce(dbData);

      const result = await service.getUQC();

      expect(result).toEqual(dbData);
      expect(prismaMock.uQCMaster.findMany).toHaveBeenCalledWith({
        orderBy: { description: 'asc' },
      });
      expect(cacheMock.set).toHaveBeenCalledWith('master:uqc', dbData);
    });
  });

  describe('getGSTStates', () => {
    it('returns cached data when available', async () => {
      const cached = [{ stateCode: '33', stateName: 'Tamil Nadu' }];
      cacheMock.get.mockResolvedValueOnce(cached);

      const result = await service.getGSTStates();

      expect(result).toEqual(cached);
      expect(prismaMock.gstStateMaster.findMany).not.toHaveBeenCalled();
    });

    it('queries database when no cache', async () => {
      const dbData = [{ stateCode: '33', stateName: 'Tamil Nadu' }];
      prismaMock.gstStateMaster.findMany.mockResolvedValueOnce(dbData);

      const result = await service.getGSTStates();

      expect(result).toEqual(dbData);
      expect(cacheMock.set).toHaveBeenCalledWith('master:gst-states', dbData);
    });
  });

  describe('createUQC', () => {
    it('creates UQC and invalidates cache', async () => {
      const input = { code: 'KGS', description: 'KILOGRAMS' };
      prismaMock.uQCMaster.create.mockResolvedValueOnce({
        ...input,
        type: 'UQC',
      });

      await service.createUQC(input);

      expect(prismaMock.uQCMaster.create).toHaveBeenCalledWith({
        data: { ...input, type: 'UQC' },
      });
      expect(cacheMock.del).toHaveBeenCalledWith('master:uqc');
    });
  });

  describe('createGSTState', () => {
    it('creates GST state when code does not exist', async () => {
      prismaMock.gstStateMaster.findUnique.mockResolvedValueOnce(null);
      prismaMock.gstStateMaster.create.mockResolvedValueOnce({
        stateCode: '34',
        stateName: 'New State',
      });

      const result = await service.createGSTState({
        stateCode: '34',
        stateName: 'New State',
      });

      expect(result.stateCode).toBe('34');
      expect(cacheMock.del).toHaveBeenCalled();
    });

    it('throws error when state code already exists', async () => {
      prismaMock.gstStateMaster.findUnique.mockResolvedValueOnce({
        stateCode: '33',
        stateName: 'Tamil Nadu',
      });

      await expect(
        service.createGSTState({ stateCode: '33', stateName: 'Duplicate' }),
      ).rejects.toThrow('State Code already exists');
    });
  });

  describe('searchMaster', () => {
    it('returns empty array for short queries', async () => {
      const result = await service.searchMaster('a');
      expect(result).toEqual([]);
      expect(prismaMock.hSNMaster.findFirst).not.toHaveBeenCalled();
    });

    it('returns exact match plus prefix matches for HSN', async () => {
      prismaMock.hSNMaster.findFirst.mockResolvedValueOnce({
        code: '1001',
        description: 'Wheat',
        gstRate: 5,
        type: 'GOOD',
      });
      prismaMock.hSNMaster.findMany.mockResolvedValueOnce([
        {
          code: '100199',
          description: 'Other wheat',
          gstRate: 5,
          type: 'GOOD',
        },
      ]);

      const result = await service.searchMaster('1001', 'GOOD');

      expect(result).toHaveLength(2);
      expect(result[0].code).toBe('1001');
    });
  });

  describe('createExpenseMaster', () => {
    it('throws BadRequestException when category is empty', async () => {
      await expect(
        service.createExpenseMaster({ category: '' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('creates expense master and invalidates cache', async () => {
      prismaMock.expenseMaster.create.mockResolvedValueOnce({
        id: '1',
        category: 'Travel',
        description: 'Business travel',
      });

      await service.createExpenseMaster({
        category: 'Travel',
        description: 'Business travel',
      });

      expect(prismaMock.expenseMaster.create).toHaveBeenCalled();
      expect(cacheMock.del).toHaveBeenCalledWith('master:expense-master');
    });
  });
});
