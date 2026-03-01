import { Module, Global } from '@nestjs/common';
import { SubscriptionsService } from './subscriptions.service';
import { SubscriptionsController } from './subscriptions.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { FeatureGuard } from '../common/guards/feature.guard';

@Global()
@Module({
  imports: [PrismaModule],
  controllers: [SubscriptionsController],
  providers: [SubscriptionsService, FeatureGuard],
  exports: [SubscriptionsService, FeatureGuard],
})
export class SubscriptionsModule {}
