import { Module } from '@nestjs/common';
import { ImportsController } from './imports.controller';
import { ImportsService } from './imports.service';
import { PrismaModule } from '../../../core/prisma/prisma.module';
import { SubscriptionsModule } from '../../../core/subscriptions/subscriptions.module';
import { ObjectStorageModule } from '../../../core/common/storage/object-storage.module';

@Module({
  imports: [PrismaModule, SubscriptionsModule, ObjectStorageModule],
  controllers: [ImportsController],
  providers: [ImportsService],
  exports: [ImportsService],
})
export class ImportsModule {}
