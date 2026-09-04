import { Module } from '@nestjs/common';
import { StockAdjustmentService } from './stock-adjustment.service';
import { StockAdjustmentController } from './stock-adjustment.controller';
import { PrismaModule } from '../../../core/prisma/prisma.module';
import { BranchInventoryModule } from '../branch-inventory/branch-inventory.module';

@Module({
  imports: [PrismaModule, BranchInventoryModule],
  controllers: [StockAdjustmentController],
  providers: [StockAdjustmentService],
  exports: [StockAdjustmentService],
})
export class StockAdjustmentModule {}
