import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service';

@Injectable()
export class SuppliersService {
  constructor(private prisma: PrismaService) {}

  private normalizeSupplierInput(input: any) {
    const toNullableString = (value: any) => {
      if (value === null || value === undefined) return null;
      const normalized = String(value).trim();
      return normalized.length ? normalized : null;
    };

    return {
      name: toNullableString(input?.name) || '',
      phone: toNullableString(input?.phone),
      email: toNullableString(input?.email),
      address: toNullableString(input?.address),
      gstin: toNullableString(input?.gstin)?.toUpperCase() || null,
      pan: toNullableString(input?.pan)?.toUpperCase() || null,
      stateCode: toNullableString(input?.stateCode),
      stateName: toNullableString(input?.stateName),
      contactPerson: toNullableString(input?.contactPerson),
      bankName: toNullableString(input?.bankName),
      accountNumber: toNullableString(input?.accountNumber),
      ifscCode: toNullableString(input?.ifscCode)?.toUpperCase() || null,
      paymentDays: input?.paymentDays ? parseInt(input.paymentDays) || 0 : 0,
      isActive: input?.isActive !== false,
    };
  }

  private normalizeName(value?: string | null) {
    return (value || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .replace(/[^a-z0-9 ]/g, '');
  }

  private normalizePhone(value?: string | null) {
    const digits = (value || '').replace(/\D/g, '');
    if (!digits) return '';
    return digits.length > 10 ? digits.slice(-10) : digits;
  }

  private async getExistingLookup(tenantId: string) {
    const suppliers = await this.prisma.supplier.findMany({
      where: { tenantId },
      select: { id: true, name: true, phone: true, gstin: true },
    });

    const nameMap = new Map<string, any>();
    const phoneMap = new Map<string, any>();
    const gstinMap = new Map<string, any>();

    for (const s of suppliers) {
      const nName = this.normalizeName(s.name);
      if (nName && !nameMap.has(nName)) nameMap.set(nName, s);

      const nPhone = this.normalizePhone(s.phone);
      if (nPhone && !phoneMap.has(nPhone)) phoneMap.set(nPhone, s);

      if (s.gstin) {
        const nGstin = s.gstin.toUpperCase().trim();
        if (nGstin && !gstinMap.has(nGstin)) gstinMap.set(nGstin, s);
      }
    }

    return { nameMap, phoneMap, gstinMap };
  }

  private findInLookup(
    lookup: {
      nameMap: Map<string, any>;
      phoneMap: Map<string, any>;
      gstinMap: Map<string, any>;
    },
    data: { name?: string; phone?: string; gstin?: string },
  ) {
    // 1. Check GSTIN (Highest Priority)
    if (data.gstin) {
      const nGstin = data.gstin.toUpperCase().trim();
      if (nGstin && lookup.gstinMap.has(nGstin))
        return lookup.gstinMap.get(nGstin);
    }

    // 2. Check Phone
    const nPhone = this.normalizePhone(data.phone);
    if (nPhone && lookup.phoneMap.has(nPhone))
      return lookup.phoneMap.get(nPhone);

    // 3. Check Name
    const nName = this.normalizeName(data.name);
    if (nName && lookup.nameMap.has(nName)) return lookup.nameMap.get(nName);

    return null;
  }

  async create(data: any, tenantId: string) {
    const normalizedInput = this.normalizeSupplierInput(data);
    const lookup = await this.getExistingLookup(tenantId);
    const existing = this.findInLookup(lookup, {
      name: normalizedInput.name || undefined,
      phone: normalizedInput.phone || undefined,
      gstin: normalizedInput.gstin || undefined,
    });

    if (existing) {
      return this.prisma.supplier.update({
        where: { id: existing.id },
        data: normalizedInput,
      });
    }

    return this.prisma.supplier.create({
      data: {
        ...normalizedInput,
        tenantId,
      },
    });
  }

  async findAll(tenantId: string) {
    return this.prisma.supplier.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, tenantId: string) {
    const supplier = await this.prisma.supplier.findFirst({
      where: { id, tenantId },
      include: {
        expenses: {
          orderBy: { date: 'desc' },
          take: 50,
        },
      },
    });
    if (!supplier) throw new NotFoundException('Supplier not found');
    return supplier;
  }

  async update(id: string, data: any, tenantId: string) {
    const supplier = await this.prisma.supplier.findFirst({
      where: { id, tenantId },
    });
    if (!supplier) throw new NotFoundException('Supplier not found');

    const normalizedInput = this.normalizeSupplierInput(data);
    return this.prisma.supplier.update({
      where: { id },
      data: normalizedInput,
    });
  }

  async createBulk(bulkSuppliers: any[], tenantId: string) {
    let createdCount = 0;
    let updatedCount = 0;
    const lookup = await this.getExistingLookup(tenantId);

    for (const item of bulkSuppliers) {
      const normalizedInput = this.normalizeSupplierInput(item);
      const existing = this.findInLookup(lookup, {
        name: normalizedInput.name || undefined,
        phone: normalizedInput.phone || undefined,
        gstin: normalizedInput.gstin || undefined,
      });

      if (existing) {
        await this.prisma.supplier.update({
          where: { id: existing.id },
          data: normalizedInput,
        });
        updatedCount++;
      } else {
        const created = await this.prisma.supplier.create({
          data: {
            ...normalizedInput,
            tenantId,
          },
        });
        createdCount++;
        // Update in-memory lookup to prevent duplicates in same batch
        const nName = this.normalizeName(created.name);
        if (nName && !lookup.nameMap.has(nName))
          lookup.nameMap.set(nName, created);
        const nPhone = this.normalizePhone(created.phone);
        if (nPhone && !lookup.phoneMap.has(nPhone))
          lookup.phoneMap.set(nPhone, created);
        if (created.gstin) {
          const nGstin = created.gstin.toUpperCase().trim();
          if (nGstin && !lookup.gstinMap.has(nGstin))
            lookup.gstinMap.set(nGstin, created);
        }
      }
    }

    return { createdCount, updatedCount, totalProcessed: bulkSuppliers.length };
  }

  async delete(id: string, tenantId: string) {
    const supplier = await this.prisma.supplier.findFirst({
      where: { id, tenantId },
    });
    if (!supplier) throw new NotFoundException('Supplier not found');

    return this.prisma.supplier.delete({
      where: { id },
    });
  }

  async deleteBulk(ids: string[], tenantId: string) {
    return this.prisma.supplier.deleteMany({
      where: {
        id: { in: ids },
        tenantId,
      },
    });
  }
}
