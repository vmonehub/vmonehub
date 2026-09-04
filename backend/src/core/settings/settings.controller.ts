import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  BadRequestException,
  Param,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { GlobalRole, TenantRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SettingsService } from './settings.service';
import { TenantsService } from '../tenants/tenants.service';

@Controller('settings')
@UseGuards(JwtAuthGuard)
export class SettingsController {
  constructor(
    private readonly settingsService: SettingsService,
    private readonly tenantsService: TenantsService,
  ) {}

  private assertAdminScopeAccess(scope: string, req?: any) {
    const normalizedScope = String(scope || '').toUpperCase();
    if (normalizedScope !== 'ADMIN') return;
    if (req?.user?.role !== GlobalRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'Only super admin can access admin settings',
      );
    }
  }

  @Get('payment-profile')
  async getPaymentProfile(
    @Query('tenantId') tenantIdQuery: string | undefined,
    @Query('branchId') branchIdQuery: string | undefined,
    @Req() req: any,
  ) {
    const role = req?.user?.role;
    const isTenantUser = role === TenantRole.USER;
    const canCrossTenantLookup =
      role === GlobalRole.SUPER_ADMIN || role === GlobalRole.SALES_EXECUTIVE;
    const tenantId = canCrossTenantLookup
      ? tenantIdQuery || req?.user?.tenantId
      : req?.user?.tenantId;

    if (!tenantId) {
      throw new BadRequestException('tenantId is required for this request');
    }

    const actorBranchId = req?.user?.branchId ?? null;
    if (
      isTenantUser &&
      branchIdQuery &&
      actorBranchId &&
      branchIdQuery !== actorBranchId
    ) {
      throw new ForbiddenException(
        'Tenant users can access only their assigned branch payment profile',
      );
    }

    const branchId = isTenantUser
      ? actorBranchId
      : (branchIdQuery ?? actorBranchId);
    return this.tenantsService.getResolvedPaymentProfile(tenantId, branchId, {
      includeTenantFallback: !isTenantUser,
    });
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
