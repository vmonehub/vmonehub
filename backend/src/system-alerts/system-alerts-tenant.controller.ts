import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SystemAlertsService } from './system-alerts.service';

@UseGuards(JwtAuthGuard)
@Controller('system-alerts')
export class SystemAlertsTenantController {
  constructor(private readonly service: SystemAlertsService) {}

  @Get('active')
  getActive(@Request() req: any, @Query('product') product?: string) {
    const tenantId: string = req.user?.tenantId || '';
    return this.service.getActiveForTenant(tenantId, product || 'vmbillx');
  }

  @Post(':id/read')
  markRead(@Request() req: any, @Param('id') id: string) {
    const tenantId: string = req.user?.tenantId || '';
    return this.service.markRead(id, tenantId);
  }
}
