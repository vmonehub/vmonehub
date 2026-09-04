import { Module } from '@nestjs/common';
import { GstService } from './gst.service';
import { GstCalculationService } from './gst-calculation.service';
import { GstController } from './gst.controller';
import { Gstr1Service } from './gstr1.service';
import { PrismaModule } from '../../../core/prisma/prisma.module';
import { AuthModule } from '../../../core/auth/auth.module';

@Module({
  imports: [PrismaModule, AuthModule],
  providers: [GstService, GstCalculationService, Gstr1Service],
  controllers: [GstController],
  exports: [GstCalculationService, Gstr1Service],
})
export class GstModule {}
