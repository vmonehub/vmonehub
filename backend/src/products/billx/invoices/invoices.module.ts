import { Module } from '@nestjs/common';
import { InvoicesService } from './invoices.service';
import { InvoicesController } from './invoices.controller';
import { InvoicesPublicController } from './invoices-public.controller';
import { PrismaModule } from '../../../core/prisma/prisma.module';
import { LedgerModule } from '../ledger/ledger.module';

import { SubscriptionsModule } from '../../../core/subscriptions/subscriptions.module';
import { TenantAccountsModule } from '../../../core/tenant-accounts/tenant-accounts.module';
import { AccountingModule } from '../accounting/accounting.module';
import { BranchInventoryModule } from '../branch-inventory/branch-inventory.module';
import { ObjectStorageModule } from '../../../core/common/storage/object-storage.module';

@Module({
  imports: [
    PrismaModule,
    LedgerModule,
    SubscriptionsModule,
    TenantAccountsModule,
    AccountingModule,
    BranchInventoryModule,
    ObjectStorageModule,
  ],
  controllers: [InvoicesController, InvoicesPublicController],
  providers: [InvoicesService],
})
export class InvoicesModule {}
