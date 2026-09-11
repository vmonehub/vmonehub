import { Module } from '@nestjs/common';
import { PurchasesService } from './purchases.service';
import { PurchasesController } from './purchases.controller';
import { PrismaModule } from '../../../core/prisma/prisma.module';
import { BranchInventoryModule } from '../branch-inventory/branch-inventory.module';


@Module({
  imports: [PrismaModule, BranchInventoryModule],
  controllers: [PurchasesController],
  providers: [PurchasesService],
})
export class PurchasesModule {}
