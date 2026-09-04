import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('stats')
  @UseGuards(JwtAuthGuard)
  async getStats(@Request() req: any) {
    // If it doesn't need tenantId, just return stats
    return this.dashboardService.getStats();
  }

  @Get('tenant-stats')
  @UseGuards(JwtAuthGuard)
  async getTenantStats(@Request() req) {
    return this.dashboardService.getTenantStats(req.user.tenantId);
  }
}
