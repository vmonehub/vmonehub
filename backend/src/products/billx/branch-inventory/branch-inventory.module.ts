import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../core/prisma/prisma.module';
import { BranchInventoryService } from './branch-inventory.service';

@Module({
  imports: [PrismaModule],
  providers: [BranchInventoryService],
  exports: [BranchInventoryService],
})
export class BranchInventoryModule {}
