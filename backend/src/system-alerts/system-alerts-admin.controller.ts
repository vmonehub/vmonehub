import {
  Controller,
  Post,
  Put,
  Patch,
  Delete,
  Get,
  Param,
  Body,
  Query,
  UseGuards,
  Request,
  ForbiddenException,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SystemAlertsService } from './system-alerts.service';
import { CreateSystemAlertDto } from './dto/create-system-alert.dto';
import { UpdateSystemAlertDto } from './dto/update-system-alert.dto';

@UseGuards(JwtAuthGuard)
@Controller('admin/system-alerts')
export class SystemAlertsAdminController {
  constructor(private readonly service: SystemAlertsService) {}

  private guardAdmin(req: any) {
    if (req.user?.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException(
        'Only SUPER_ADMIN can manage system alerts.',
      );
    }
  }

  @Get()
  list(@Request() req: any, @Query('status') status?: string) {
    this.guardAdmin(req);
    return this.service.listAdmin(status);
  }

  @Post()
  create(@Request() req: any, @Body() dto: CreateSystemAlertDto) {
    this.guardAdmin(req);
    return this.service.create(dto, req.user.id);
  }

  @Put(':id')
  update(
    @Request() req: any,
    @Param('id') id: string,
    @Body() dto: UpdateSystemAlertDto,
  ) {
    this.guardAdmin(req);
    return this.service.update(id, dto);
  }

  @Patch(':id/activate')
  activate(@Request() req: any, @Param('id') id: string) {
    this.guardAdmin(req);
    return this.service.activate(id);
  }

  @Patch(':id/deactivate')
  deactivate(@Request() req: any, @Param('id') id: string) {
    this.guardAdmin(req);
    return this.service.deactivate(id);
  }

  @Delete(':id')
  remove(@Request() req: any, @Param('id') id: string) {
    this.guardAdmin(req);
    return this.service.softDelete(id);
  }
}
