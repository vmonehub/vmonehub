import { Module } from '@nestjs/common';
import { ImportsController } from './imports.controller';
import { ImportsService } from './imports.service';
import { PrismaModule } from '../../../core/prisma/prisma.module';
import { SubscriptionsModule } from '../../../core/subscriptions/subscriptions.module';


@Module({
  imports: [PrismaModule, SubscriptionsModule],
  controllers: [ImportsController],
  providers: [ImportsService],
  exports: [ImportsService],
})
export class ImportsModule {}
