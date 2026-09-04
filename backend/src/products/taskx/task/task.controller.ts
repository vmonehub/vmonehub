import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../../core/auth/jwt-auth.guard';
import { CreateTaskDto } from './dto/create-task.dto';
import { ListTaskActivityDto } from './dto/list-task-activity.dto';
import { ListTasksDto } from './dto/list-tasks.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { TaskService } from './task.service';

@Controller('tasks')
@UseGuards(JwtAuthGuard)
export class TaskController {
  constructor(private readonly taskService: TaskService) {}

  @Post()
  create(@Req() req: any, @Body() dto: CreateTaskDto) {
    return this.taskService.createTask(req.user, dto);
  }

  @Get()
  list(@Req() req: any, @Query() query: ListTasksDto) {
    return this.taskService.listTasks(req.user, query);
  }

  @Patch(':id')
  update(@Req() req: any, @Param('id') id: string, @Body() dto: UpdateTaskDto) {
    return this.taskService.updateTask(req.user, id, dto);
  }

  @Get(':id/activity')
  listActivity(
    @Req() req: any,
    @Param('id') id: string,
    @Query() query: ListTaskActivityDto,
  ) {
    return this.taskService.listTaskActivity(req.user, id, query);
  }
}
