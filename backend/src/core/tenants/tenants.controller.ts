import {
  Controller,
  ForbiddenException,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { TenantsService } from './tenants.service';
import { AuthGuard } from '@nestjs/passport';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { GlobalRole, TenantRole } from '@prisma/client';
import { assertTenantAccess } from '../common/auth/tenant-access.util';

@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenantsService: TenantsService) {}

  private assertTenantScope(
    req: any,
    tenantId: string,
    options?: { adminOnly?: boolean },
  ) {
    assertTenantAccess(req?.user, tenantId, options);
  }

  @Post()
  @UseGuards(AuthGuard('jwt'))
  create(@Body() body: CreateTenantDto, @Req() req: any) {
    const role = req?.user?.role as GlobalRole | TenantRole | undefined;
    if (
      role !== GlobalRole.SUPER_ADMIN &&
      role !== GlobalRole.SALES_EXECUTIVE &&
      role !== TenantRole.ADMIN
    ) {
      throw new ForbiddenException(
        'Only super admin, sales executive, or tenant admin can create tenants',
      );
    }

    const defaultOnboardedBy =
      role === GlobalRole.SUPER_ADMIN
        ? 'ADMIN'
        : role === GlobalRole.SALES_EXECUTIVE
          ? 'SALES'
          : 'TENANT';

    return this.tenantsService.create(
      {
        ...body,
        onboardedBy: body.onboardedBy || defaultOnboardedBy,
        onboardedById: body.onboardedById || req?.user?.id || null,
      },
      {
        actorUserId: req?.user?.id,
        actorRole: role,
      },
    );
  }

  @Get()
  @UseGuards(AuthGuard('jwt'))
  findAll(@Req() req: any) {
    return this.tenantsService.findAll({
      actorRole: req?.user?.role,
      tenantIds: Array.isArray(req?.user?.tenantIds) ? req.user.tenantIds : [],
    });
  }

  @Get(':id')
  @UseGuards(AuthGuard('jwt'))
  findOne(
    @Param('id') id: string,
    @Query('branchId') branchId: string | undefined,
    @Req() req: any,
  ) {
    this.assertTenantScope(req, id);
    return this.tenantsService.findOne(id, branchId, {
      role: req.user?.role,
      branchId: req.user?.branchId ?? null,
    });
  }

  @Get(':id/payment-profile')
  @UseGuards(AuthGuard('jwt'))
  getPaymentProfile(
    @Param('id') id: string,
    @Query('branchId') branchId?: string,
    @Req() req?: any,
  ) {
    this.assertTenantScope(req, id);
    const isTenantUser = req?.user?.role === TenantRole.USER;
    const actorBranchId = req?.user?.branchId ?? null;
    if (
      isTenantUser &&
      branchId &&
      actorBranchId &&
      branchId !== actorBranchId
    ) {
      throw new ForbiddenException(
        'Tenant users can access only their assigned branch details',
      );
    }

    const resolvedBranchId = isTenantUser
      ? actorBranchId
      : (branchId ?? actorBranchId);
    return this.tenantsService.getResolvedPaymentProfile(id, resolvedBranchId, {
      includeTenantFallback: !isTenantUser,
    });
  }

  @Patch(':id')
  @UseGuards(AuthGuard('jwt'))
  update(@Param('id') id: string, @Body() body: any, @Req() req: any) {
    this.assertTenantScope(req, id, { adminOnly: true });
    if (body.status) {
      return this.tenantsService.updateStatus(id, body.status);
    }
    return this.tenantsService.update(id, body);
  }

  @Get(':id/delete')
  // @Delete(':id') - Using GET for easier testing, but DELETE is better REST
  // Actually user asked for "remove account to remove completely"
  // Let's use DELETE method
  @UseGuards(AuthGuard('jwt'))
  delete(@Param('id') id: string, @Req() req: any) {
    if (req?.user?.globalRole !== GlobalRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'Only super admin can permanently delete a tenant',
      );
    }
    // This is the permanent delete
    return this.tenantsService.permanentDelete(id);
  }

  @Post(':id/permanent-delete')
  @UseGuards(AuthGuard('jwt'))
  permanentDelete(@Param('id') id: string, @Req() req: any) {
    if (req?.user?.globalRole !== GlobalRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'Only super admin can permanently delete a tenant',
      );
    }
    return this.tenantsService.permanentDelete(id);
  }

  @Post(':id/upgrade/preview')
  @UseGuards(AuthGuard('jwt'))
  upgradePreview(@Param('id') id: string, @Body() body: any, @Req() req: any) {
    this.assertTenantScope(req, id, { adminOnly: true });
    return this.tenantsService.upgradePreview(body);
  }

  @Post(':id/upgrade/initiate')
  @UseGuards(AuthGuard('jwt'))
  upgradeInitiate(@Param('id') id: string, @Body() body: any, @Req() req: any) {
    this.assertTenantScope(req, id, { adminOnly: true });
    return this.tenantsService.initiateUpgrade(id, body);
  }

  @Post(':id/upgrade/migration')
  @UseGuards(AuthGuard('jwt'))
  applyUpgradeMigration(
    @Param('id') id: string,
    @Body()
    body: {
      mode: 'CONTINUE_TRIAL_DATA' | 'START_FRESH' | 'CONTINUE_EXTERNAL_SYSTEM';
      prefix?: string;
      lastInvoiceNumber?: number;
    },
    @Req() req: any,
  ) {
    this.assertTenantScope(req, id, { adminOnly: true });
    return this.tenantsService.applyUpgradeMigration(id, body, req?.user?.id);
  }

  @Post('maintenance/trials/purge-expired')
  @UseGuards(AuthGuard('jwt'))
  purgeExpiredTrials(
    @Body() body: { graceDays?: number; dryRun?: boolean },
    @Req() req: any,
  ) {
    const role = req?.user?.globalRole;
    if (role !== GlobalRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'Only super admin can purge expired trial tenants',
      );
    }
    return this.tenantsService.purgeExpiredTrials(req.user.id, body);
  }

  // ─── Enterprise Override Endpoints ─────────────────────────────────────────

  @Get(':id/overrides')
  @UseGuards(AuthGuard('jwt'))
  getOverrides(@Param('id') id: string, @Req() req: any) {
    const role = req?.user?.globalRole;
    if (role !== GlobalRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'Only super admin can view tenant overrides',
      );
    }
    return this.tenantsService.getOverrides(id);
  }

  @Patch(':id/overrides')
  @UseGuards(AuthGuard('jwt'))
  setOverrides(@Param('id') id: string, @Body() body: any, @Req() req: any) {
    const role = req?.user?.globalRole;
    if (role !== GlobalRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only super admin can set tenant overrides');
    }
    return this.tenantsService.setOverrides(id, body);
  }
}
