import {
  Controller,
  Get,
  Param,
  UseGuards,
  Request,
  ForbiddenException,
} from '@nestjs/common';
import { SubscriptionsService } from './subscriptions.service';
import { AuthGuard } from '@nestjs/passport';

@Controller('subscriptions')
@UseGuards(AuthGuard('jwt'))
export class SubscriptionsController {
  constructor(private readonly subscriptionsService: SubscriptionsService) {}

  private assertTenantAccess(req: any, tenantId: string) {
    const role = req.user?.role;
    if (role === 'SUPER_ADMIN') return;
    if (!req.user?.tenantId || req.user.tenantId !== tenantId) {
      throw new ForbiddenException('You are not allowed to access this tenant');
    }
  }

  @Get(':tenantId/access/:featureKey')
  async checkAccess(
    @Request() req: any,
    @Param('tenantId') tenantId: string,
    @Param('featureKey') featureKey: string,
  ) {
    this.assertTenantAccess(req, tenantId);
    const hasAccess = await this.subscriptionsService.checkFeatureAccess(
      tenantId,
      featureKey,
    );
    return { hasAccess };
  }

  @Get(':tenantId/limits')
  async getLimits(@Request() req: any, @Param('tenantId') tenantId: string) {
    this.assertTenantAccess(req, tenantId);
    const userLimit = await this.subscriptionsService.getLimit(
      tenantId,
      'user',
    );
    const branchLimit = await this.subscriptionsService.getLimit(
      tenantId,
      'branch',
    );
    const invoiceLimit = await this.subscriptionsService.getLimit(
      tenantId,
      'invoice',
    );

    return {
      userLimit,
      branchLimit,
      invoiceLimit,
    };
  }

  @Get(':tenantId/capabilities')
  async getCapabilities(@Request() req: any, @Param('tenantId') tenantId: string) {
    this.assertTenantAccess(req, tenantId);
    return this.subscriptionsService.getCapabilities(tenantId);
  }
}
