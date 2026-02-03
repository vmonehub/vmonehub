import { Module } from '@nestjs/common';
import { SalesService } from './sales.service';
import { SalesController } from './sales.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { PaymentService } from './payment.service';

@Module({
    imports: [PrismaModule],
    controllers: [SalesController],
    providers: [SalesService, PaymentService],
    exports: [SalesService],
})
export class SalesModule { }
