import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { TenantAccountsController } from './tenant-accounts.controller';
import { TenantAccountsService } from './tenant-accounts.service';

@Module({
  imports: [PrismaModule, SubscriptionsModule],
  controllers: [TenantAccountsController],
  providers: [TenantAccountsService],
  exports: [TenantAccountsService],
})
export class TenantAccountsModule {}
