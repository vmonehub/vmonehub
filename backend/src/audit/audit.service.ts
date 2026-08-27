import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export type AuditAction =
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'CANCEL'
  | 'PAYMENT'
  | 'LOGIN'
  | 'IMPORT'
  | 'EXPORT';

export type AuditEntity =
  | 'Invoice'
  | 'Customer'
  | 'Item'
  | 'Purchase'
  | 'Supplier'
  | 'Expense'
  | 'Payment'
  | 'CreditNote'
  | 'DebitNote';

interface AuditEntry {
  tenantId?: string;
  userId?: string;
  action: AuditAction;
  entity: AuditEntity;
  entityId?: string;
  details?: Record<string, unknown>;
}

@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}

  async log(entry: AuditEntry): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          tenantId: entry.tenantId,
          userId: entry.userId,
          action: entry.action,
          entity: entry.entity,
          entityId: entry.entityId,
          details: entry.details as any,
        },
      });
    } catch {
      // Audit logging should never break the main operation
    }
  }

  async getRecentForTenant(
    tenantId: string,
    options?: { limit?: number; entity?: AuditEntity },
  ) {
    return this.prisma.auditLog.findMany({
      where: {
        tenantId,
        ...(options?.entity ? { entity: options.entity } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: options?.limit ?? 50,
      include: {
        user: {
          select: { id: true, email: true, phone: true, role: true },
        },
      },
    });
  }

  async getEntityHistory(
    entity: AuditEntity,
    entityId: string,
    limit = 20,
  ) {
    return this.prisma.auditLog.findMany({
      where: { entity, entityId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        user: {
          select: { id: true, email: true, phone: true, role: true },
        },
      },
    });
  }
}
