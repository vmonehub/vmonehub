import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../core/prisma/prisma.module';
import { TaskxAccessService } from '../taskx/taskx-access.service';
import { TaskController } from './task.controller';
import { TaskRepository } from './task.repository';
import { TaskService } from './task.service';

@Module({
  imports: [PrismaModule],
  controllers: [TaskController],
  providers: [TaskxAccessService, TaskRepository, TaskService],
  exports: [TaskRepository, TaskService],
})
export class TaskModule {}
