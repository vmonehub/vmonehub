import { Controller, Get, Param, UseGuards, Request } from '@nestjs/common';
import { SubscriptionsService } from './subscriptions.service';
import { AuthGuard } from '@nestjs/passport';
import { assertTenantAccess as assertTenantMembershipAccess } from '../common/auth/tenant-access.util';

@Controller('subscriptions')
@UseGuards(AuthGuard('jwt'))
export class SubscriptionsController {
  constructor(private readonly subscriptionsService: SubscriptionsService) {}

  private assertTenantAccess(req: any, tenantId: string) {
    assertTenantMembershipAccess(req?.user, tenantId);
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
    const caLimit = await this.subscriptionsService.getLimit(
      tenantId,
      'ca',
    );

    return {
      userLimit,
      branchLimit,
      invoiceLimit,
      caLimit,
    };
  }

  @Get(':tenantId/capabilities')
  async getCapabilities(
    @Request() req: any,
    @Param('tenantId') tenantId: string,
  ) {
    this.assertTenantAccess(req, tenantId);
    return this.subscriptionsService.getCapabilities(tenantId);
  }

  @Get(':tenantId/resolved')
  async getResolved(@Request() req: any, @Param('tenantId') tenantId: string) {
    this.assertTenantAccess(req, tenantId);
    return this.subscriptionsService.resolveTenantSubscription(tenantId);
  }

  @Get(':tenantId/quotas')
  async getQuotas(@Request() req: any, @Param('tenantId') tenantId: string) {
    this.assertTenantAccess(req, tenantId);
    const [einvoiceLimit, ewayLimit, einvoiceUsed, ewayUsed] =
      await Promise.all([
        this.subscriptionsService.getQuotaLimit(tenantId, 'einvoice'),
        this.subscriptionsService.getQuotaLimit(tenantId, 'eway'),
        this.subscriptionsService.getQuotaUsage(tenantId, 'einvoice'),
        this.subscriptionsService.getQuotaUsage(tenantId, 'eway'),
      ]);

    return {
      einvoice: {
        limit: einvoiceLimit,
        used: einvoiceUsed,
        remaining: Math.max(0, einvoiceLimit - einvoiceUsed),
      },
      eway: {
        limit: ewayLimit,
        used: ewayUsed,
        remaining: Math.max(0, ewayLimit - ewayUsed),
      },
    };
  }
}
