import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import { PrismaClient, Prisma } from '@prisma/client';
import { SystemContext } from './system-context';

export const TENANT_SCOPED_MODELS = new Set([
  'Invoice',
  'Purchase',
  'Customer',
  'Supplier',
  'Item',
  'LedgerEntry',
  'CreditNote',
  'DebitNote',
  'Quotation',
  'PaymentReceipt',
  'PaymentRequest',
  'Expense',
  'Asset',
  'GstReturn',
  'GstTransaction',
  'Project',
  'Task',
  'Sprint',
  'Label',
  'TaskComment',
  'Attachment',
  'Webhook',
  'WebhookDelivery',
  'AppNotification',
  'Branch',
  'TeamMember',
  'ProjectMember',
  'ImportLog',
  'ImportRowLog',
  'InvoiceSeries',
  'InvoiceShareLog',
  'TenantExpenseMaster',
  'FinancialYear',
  'TenantMessagingConfig',
]);

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    super();
    this.$use(async (params, next) => {
      if (params.model && TENANT_SCOPED_MODELS.has(params.model)) {
        if (!SystemContext.isActive()) {
          const action = params.action;

          const throwIsolationError = () => {
            this.logger.error(
              `Tenant Isolation Violation: Missing tenantId in ${params.model}.${action}`,
            );
            throw new Error(
              `[Prisma Fail-Safe] Missing tenantId for tenant-scoped model ${params.model} during ${action}. Wrap in SystemContext.run() if this is an intentional cross-tenant operation.`,
            );
          };

          // Validate READ & UPDATE & DELETE
          if (
            [
              'findUnique',
              'findFirst',
              'findMany',
              'count',
              'aggregate',
              'groupBy',
              'update',
              'updateMany',
              'delete',
              'deleteMany',
            ].includes(action)
          ) {
            const where = params.args?.where;
            if (!where || typeof where.tenantId === 'undefined') {
              throwIsolationError();
            }
          }

          // Validate CREATE
          if (['create'].includes(action)) {
            const data = params.args?.data;
            if (!data || typeof data.tenantId === 'undefined') {
              throwIsolationError();
            }
          }

          // Validate CREATE MANY
          if (['createMany'].includes(action)) {
            const data = params.args?.data;
            if (Array.isArray(data)) {
              for (const item of data) {
                if (typeof item.tenantId === 'undefined') {
                  throwIsolationError();
                }
              }
            } else if (!data || typeof data.tenantId === 'undefined') {
              throwIsolationError();
            }
          }

          // Validate UPSERT
          if (['upsert'].includes(action)) {
            const where = params.args?.where;
            const create = params.args?.create;
            if (
              !where ||
              typeof where.tenantId === 'undefined' ||
              !create ||
              typeof create.tenantId === 'undefined'
            ) {
              throwIsolationError();
            }
          }
        }
      }
      return next(params);
    });
  }

  async onModuleInit() {
    // await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
