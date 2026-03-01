import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SettingsService } from './settings.service';

@Controller('settings')
@UseGuards(JwtAuthGuard)
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  private assertAdminScopeAccess(scope: string, req?: any) {
    const normalizedScope = String(scope || '').toUpperCase();
    if (normalizedScope !== 'ADMIN') return;
    if (req?.user?.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'Only super admin can access admin settings',
      );
    }
  }

  @Get(':scope/:section/audit-logs')
  async getAuditLogs(
    @Param('scope') scope: string,
    @Param('section') section: string,
    @Query('limit') limit?: string,
    @Req() req?: any,
  ) {
    this.assertAdminScopeAccess(scope, req);
    const normalizedScope = String(scope || '').toUpperCase();
    if (normalizedScope !== 'ADMIN' || section !== 'gst-master') {
      return [];
    }

    const parsedLimit = Number(limit);
    return this.settingsService.getGstMasterAuditLogs(
      Number.isFinite(parsedLimit) ? parsedLimit : 20,
    );
  }

  @Get(':scope/:section')
  async getSection(
    @Param('scope') scope: string,
    @Param('section') section: string,
    @Req() req: any,
  ) {
    this.assertAdminScopeAccess(scope, req);
    return this.settingsService.getSection(scope, section);
  }

  @Put(':scope/:section')
  async saveSection(
    @Param('scope') scope: string,
    @Param('section') section: string,
    @Body() body: { data: Record<string, any> },
    @Req() req: any,
  ) {
    this.assertAdminScopeAccess(scope, req);
    return this.settingsService.saveSection(
      scope,
      section,
      body?.data || {},
      req.user?.id,
    );
  }
}
