
import { Module } from '@nestjs/common';
import { MasterDataController } from './master-data.controller';
import { MasterDataService } from './master-data.service';
import { PrismaService } from '../prisma/prisma.service';

import { AuthModule } from '../auth/auth.module';

@Module({
    imports: [AuthModule],
    controllers: [MasterDataController],
    providers: [MasterDataService, PrismaService],
})
export class MasterDataModule { }
