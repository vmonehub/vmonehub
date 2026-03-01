import {
  Controller,
  ForbiddenException,
  Get,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AppService } from './app.service';
import { JwtAuthGuard } from './auth/jwt-auth.guard';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('health')
  getHealth() {
    return this.appService.getHealth();
  }

  @Get('health/routes')
  @UseGuards(JwtAuthGuard)
  getRouteHealth(@Req() req: any) {
    const role = req.user?.role;
    const debugOpen = process.env.ENABLE_ROUTES_DEBUG === 'true';
    if (!debugOpen && role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Route diagnostics is restricted');
    }
    return this.appService.getRouteHealth(req);
  }
}
