import { Module } from '@nestjs/common';
import { PurchasesService } from './purchases.service';
import { PurchasesController } from './purchases.controller';
import { PrismaModule } from '../../../core/prisma/prisma.module';
import { BranchInventoryModule } from '../branch-inventory/branch-inventory.module';
import { ObjectStorageModule } from '../../../core/common/storage/object-storage.module';

@Module({
  imports: [PrismaModule, BranchInventoryModule, ObjectStorageModule],
  controllers: [PurchasesController],
  providers: [PurchasesService],
})
export class PurchasesModule {}
