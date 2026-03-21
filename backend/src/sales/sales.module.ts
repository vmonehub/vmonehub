import { Module, forwardRef } from '@nestjs/common';
import { SalesService } from './sales.service';
import { SalesController } from './sales.controller';
import { SalesPublicController } from './sales-public.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { PaymentService } from './payment.service';
import { SettingsModule } from '../settings/settings.module';
import { TenantAccountsModule } from '../tenant-accounts/tenant-accounts.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ObjectStorageModule } from '../common/storage/object-storage.module';

@Module({
  imports: [
    PrismaModule,
    forwardRef(() => SettingsModule),
    TenantAccountsModule,
    SubscriptionsModule,
    NotificationsModule,
    ObjectStorageModule,
  ],
  controllers: [SalesController, SalesPublicController],
  providers: [SalesService, PaymentService],
  exports: [SalesService],
})
export class SalesModule {}
