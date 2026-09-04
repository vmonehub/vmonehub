import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../core/auth/jwt-auth.guard';
import { TaskCustomRoleService } from './task-custom-role.service';
import {
  CreateCustomRoleDto,
  UpdateCustomRoleDto,
} from './dto/custom-role.dto';

@ApiTags('task-custom-roles')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('task-custom-roles')
export class TaskCustomRoleController {
  constructor(private readonly service: TaskCustomRoleService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new custom role for the tenant' })
  create(@Req() req: any, @Body() dto: CreateCustomRoleDto) {
    return this.service.create(req.user, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all custom roles in the tenant' })
  findAll(@Req() req: any) {
    return this.service.findAll(req.user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a specific custom role' })
  findOne(@Req() req: any, @Param('id') id: string) {
    return this.service.findOne(req.user, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a custom role' })
  update(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: UpdateCustomRoleDto,
  ) {
    return this.service.update(req.user, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a custom role' })
  remove(@Req() req: any, @Param('id') id: string) {
    return this.service.remove(req.user, id);
  }
}
