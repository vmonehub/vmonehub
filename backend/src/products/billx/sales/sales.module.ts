import { Module, forwardRef } from '@nestjs/common';
import { SalesService } from './sales.service';
import { SalesController } from './sales.controller';
import { SalesPublicController } from './sales-public.controller';
import { PrismaModule } from '../../../core/prisma/prisma.module';
import { PaymentService } from './payment.service';
import { SettingsModule } from '../../../core/settings/settings.module';
import { TenantAccountsModule } from '../../../core/tenant-accounts/tenant-accounts.module';
import { SubscriptionsModule } from '../../../core/subscriptions/subscriptions.module';
import { NotificationsModule } from '../../../core/notifications/notifications.module';
import { ObjectStorageModule } from '../../../core/common/storage/object-storage.module';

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
