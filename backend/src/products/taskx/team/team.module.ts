import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../core/prisma/prisma.module';
import { TaskxAccessService } from '../taskx/taskx-access.service';
import { TeamController } from './team.controller';
import { TeamRepository } from './team.repository';
import { TeamService } from './team.service';

@Module({
  imports: [PrismaModule],
  controllers: [TeamController],
  providers: [TaskxAccessService, TeamRepository, TeamService],
  exports: [TeamRepository, TeamService],
})
export class TeamModule {}
