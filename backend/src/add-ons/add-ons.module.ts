import { Module } from '@nestjs/common';
import { AddOnsService } from './add-ons.service';
import { AddOnsController } from './add-ons.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
    imports: [PrismaModule],
    controllers: [AddOnsController],
    providers: [AddOnsService],
    exports: [AddOnsService],
})
export class AddOnsModule { }
