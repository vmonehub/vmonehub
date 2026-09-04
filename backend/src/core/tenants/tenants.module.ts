import { Module } from '@nestjs/common';
import { TenantsService } from './tenants.service';
import { TenantsController } from './tenants.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { SalesModule } from '../../products/billx/sales/sales.module';
import { TrialMaintenanceService } from './trial-maintenance.service';

@Module({
  imports: [PrismaModule, SalesModule],
  controllers: [TenantsController],
  providers: [TenantsService, TrialMaintenanceService],
  exports: [TenantsService],
})
export class TenantsModule {}
