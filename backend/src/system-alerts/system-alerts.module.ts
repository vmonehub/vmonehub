import { Module } from '@nestjs/common';
import { SystemAlertsService } from './system-alerts.service';
import { SystemAlertsAdminController } from './system-alerts-admin.controller';
import { SystemAlertsTenantController } from './system-alerts-tenant.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [SystemAlertsAdminController, SystemAlertsTenantController],
  providers: [SystemAlertsService],
  exports: [SystemAlertsService],
})
export class SystemAlertsModule {}
