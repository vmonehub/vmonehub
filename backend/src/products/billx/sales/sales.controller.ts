import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  UploadedFile,
  UseInterceptors,
  Req,
  BadRequestException,
  NotFoundException,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { FileInterceptor } from '@nestjs/platform-express';
import { SalesService } from './sales.service';
import { salesImageUploadConfig } from '../../../core/common/config/multer.config';
import {
  CommissionCalcType,
  CommissionStatus,
  CommissionType,
} from '@prisma/client';
import {
  CreateSalesExecutiveDto,
  UpdateSalesExecutiveProfileDto,
} from './dto/sales-executive.dto';
import { RegisterTenantDto } from './dto/register-tenant.dto';
import { SettingsService } from '../../../core/settings/settings.service';
import { ObjectStorageService } from '../../../core/common/storage/object-storage.service';

@Controller('sales')
@UseGuards(AuthGuard('jwt'))
export class SalesController {
  constructor(
    private salesService: SalesService,
    private settingsService: SettingsService,
    private objectStorageService: ObjectStorageService,
  ) {}

  private async assertSalesOnboardingEnabled() {
    const [allowSalesOnboarding, readOnlyMode] = await Promise.all([
      this.settingsService.isAdminFlagEnabled('allowSalesOnboarding'),
      this.settingsService.isAdminFlagEnabled('readOnlyMode'),
    ]);

    if (!allowSalesOnboarding) {
      throw new ForbiddenException('Sales onboarding is disabled by admin');
    }
    if (readOnlyMode) {
      throw new ForbiddenException('System is in read-only mode');
    }
  }

  private async assertCommissionEngineEnabled() {
    const enabled = await this.settingsService.isAdminFlagEnabled(
      'enableCommissionEngine',
    );
    if (!enabled) {
      throw new ForbiddenException('Commission engine is disabled by admin');
    }
  }

  @Post('register-tenant')
  // @UseGuards(AuthGuard('jwt')) // Already secured at class level
  async registerTenant(@Body() body: RegisterTenantDto, @Req() req: any) {
    await this.assertSalesOnboardingEnabled();

    const userId = req.user?.id;
    if (!userId) {
      throw new ForbiddenException('Invalid authentication context');
    }

    return this.salesService.registerTenant(body.salesId || null, {
      ...body,
      createdById: userId,
      createdByRole: req.user?.role,
    });
  }

  @Get('tenants/:tenantId/payments')
  async getTenantPayments(@Param('tenantId') tenantId: string) {
    console.log(`[SalesController] getTenantPayments for: ${tenantId}`);
    return this.salesService.getPaymentsForTenant(tenantId);
  }

  @Post('profile')
  async createProfile(@Body() body: { userId: string }) {
    return this.salesService.createProfile(body.userId);
  }

  @Get('commissions/all')
  async getAllCommissions() {
    await this.assertCommissionEngineEnabled();
    return this.salesService.getAllCommissions();
  }

  @Patch('commissions/:id/status')
  async updateCommissionStatus(
    @Req() req: any,
    @Param('id') id: string,
    @Body()
    body: {
      status: 'APPROVED' | 'REVERSED';
      reason?: string;
    },
  ) {
    await this.assertCommissionEngineEnabled();
    if (req.user?.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException(
        'Only super admin can approve or reject commissions',
      );
    }
    return this.salesService.updateCommissionStatus(
      id,
      body.status,
      req.user.id,
      body.reason,
    );
  }

  @Patch('commissions/:id/settle')
  async settleCommissionPayout(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: { transactionRef?: string },
  ) {
    await this.assertCommissionEngineEnabled();
    if (req.user?.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException(
        'Only super admin can mark commission payout as paid',
      );
    }
    return this.salesService.settleCommissionPayout(
      id,
      req.user.id,
      body?.transactionRef,
    );
  }

  @Post('commissions/:id/settle')
  async settleCommissionPayoutPost(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: { transactionRef?: string },
  ) {
    return this.settleCommissionPayout(req, id, body);
  }

  @Get('commission-rules')
  async getCommissionRules() {
    await this.assertCommissionEngineEnabled();
    return this.salesService.getCommissionRules();
  }

  @Get('commission-rules/global')
  async getGlobalCommissionRules() {
    await this.assertCommissionEngineEnabled();
    return this.salesService.getGlobalCommissionRules();
  }

  @Post('commission-rules')
  async upsertCommissionRule(
    @Body()
    body: {
      salesId: string;
      action: CommissionType;
      amount: number;
      calcType?: string;
      isPercentage?: boolean;
      isActive?: boolean;
    },
  ) {
    await this.assertCommissionEngineEnabled();
    return this.salesService.upsertCommissionRule({
      salesId: body.salesId,
      action: body.action,
      amount: Number(body.amount),
      calcType: body.isPercentage
        ? CommissionCalcType.PERCENTAGE
        : body.calcType,
      isActive: body.isActive,
    });
  }

  @Get(':id/dashboard')
  async getDashboard(@Param('id') id: string) {
    return this.salesService.getDashboard(id);
  }

  @Patch('executive/:id/profile')
  async updateProfile(
    @Param('id') id: string,
    @Body() body: UpdateSalesExecutiveProfileDto,
  ) {
    return this.salesService.updateProfile(id, body);
  }

  @Patch('executive/:id/password')
  async changePassword(
    @Param('id') id: string,
    @Body() body: { password: string },
  ) {
    return this.salesService.changePassword(id, body.password);
  }

  @Patch('executive/:id/image')
  @UseInterceptors(FileInterceptor('profileImage', salesImageUploadConfig))
  async updateProfileImage(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('No file uploaded');
    if (!file.buffer?.length) {
      throw new BadRequestException('Uploaded image is empty');
    }
    const uploaded = await this.objectStorageService.uploadBuffer({
      buffer: file.buffer,
      originalName: file.originalname,
      contentType: file.mimetype,
      scope: 'sales/profiles',
      tenantId: id,
    });
    const imageUrl = uploaded.url;
    return this.salesService.updateProfileImage(id, imageUrl);
  }

  @Post('executive')
  @UseInterceptors(FileInterceptor('profileImage', salesImageUploadConfig))
  async createExecutive(
    @Body() body: CreateSalesExecutiveDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    await this.assertSalesOnboardingEnabled();
    // Add file path to data if file was uploaded
    if (file?.buffer?.length) {
      const uploaded = await this.objectStorageService.uploadBuffer({
        buffer: file.buffer,
        originalName: file.originalname,
        contentType: file.mimetype,
        scope: 'sales/profiles',
        tenantId: body?.email || 'common',
      });
      body.profileImage = uploaded.url;
    }
    return this.salesService.createExecutive(body);
  }

  @Get('executives')
  async findAll() {
    return this.salesService.findAll();
  }

  @Post('quotation/preview')
  async previewQuotation(
    @Body()
    body: {
      planId: string;
      productCode?: string;
      region: 'RURAL' | 'SEMI_URBAN' | 'URBAN';
      addOnIds?: string[];
      hasGST: boolean;
      email?: string;
      termYears?: number;
    },
  ) {
    return this.salesService.calculatePricing(body);
  }

  @Post('quotation/generate')
  async generateQuotation(
    @Body()
    body: {
      businessName: string;
      contactPerson: string;
      email: string;
      phone: string;
      address?: string;
      gstin?: string;
      planId: string;
      productCode?: string;
      region: 'RURAL' | 'SEMI_URBAN' | 'URBAN';
      addOnIds?: string[];
      hasGST: boolean;
      termYears?: number;
    },
  ) {
    return this.salesService.generateQuotation(body);
  }

  @Get(':id/tenants')
  async getTenants(@Param('id') salesId: string) {
    return this.salesService.getTenantsBySales(salesId);
  }

  @Post('payouts/request')
  async requestPayout(@Req() req: any, @Body() body?: { amount?: number }) {
    await this.assertCommissionEngineEnabled();
    if (req.user?.role !== 'SALES_EXECUTIVE') {
      throw new ForbiddenException('Only sales executives can request payout');
    }
    return this.salesService.requestPayoutByUserId(
      req.user.id,
      body?.amount !== undefined ? Number(body.amount) : undefined,
    );
  }

  @Get('payouts/requests')
  async getPendingPayoutRequests(@Req() req: any) {
    await this.assertCommissionEngineEnabled();
    if (req.user?.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only super admin can view payout requests');
    }
    return this.salesService.getPendingPayoutRequests();
  }

  // Payment endpoints
  @Post('payment/create')
  async createPayment(
    @Req() req: any,
    @Body()
    body: {
      quotationNumber: string;
      businessName: string;
      contactEmail: string;
      contactPhone: string;
      amount: number;
      gstAmount?: number;
      totalAmount: number;
      salesId: string;
      metadata?: any;
    },
  ) {
    const metadata =
      body?.metadata && typeof body.metadata === 'object'
        ? { ...(body.metadata as Record<string, unknown>) }
        : {};

    if (String(metadata.type || '').toUpperCase() === 'TENANT_ONBOARDING') {
      const role = String(req?.user?.role || '').toUpperCase();
      const source =
        role === 'SUPER_ADMIN'
          ? 'ADMIN'
          : role === 'SALES_EXECUTIVE' || Boolean(body?.salesId)
            ? 'SALES'
            : 'SELF';

      metadata.onboardingSource = source;
      metadata.createdByRole = role || null;
    }

    return this.salesService.createPaymentRequest({
      ...body,
      metadata,
    });
  }

  @Get('payment/:id')
  async getPayment(@Param('id') id: string) {
    return this.salesService.getPaymentRequest(id);
  }

  @Get('payment/quotation/:quotationNumber')
  async getPaymentByQuotation(
    @Param('quotationNumber') quotationNumber: string,
  ) {
    return this.salesService.getPaymentByQuotation(quotationNumber);
  }

  @Get('onboarding/gstin-status/:gstin')
  async getOnboardingGstinStatus(@Param('gstin') gstin: string) {
    return this.salesService.getOnboardingGstinStatus(gstin);
  }

  @Post('payment/:id/mark-paid')
  async markPaymentPaid(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: { transactionId?: string; paymentMethod?: string },
  ) {
    const paymentMethod = String(body?.paymentMethod || '')
      .trim()
      .toUpperCase();
    const isManualCollectionMethod =
      paymentMethod === 'CASH' ||
      paymentMethod === 'UPI_QR' ||
      paymentMethod === 'UPI' ||
      paymentMethod === 'QR' ||
      paymentMethod === 'UPI/QR';
    if (isManualCollectionMethod) {
      const role = String(req?.user?.role || '');
      if (role !== 'SUPER_ADMIN' && role !== 'SALES_EXECUTIVE') {
        throw new ForbiddenException(
          'Manual payment modes are allowed only for admin or sales users',
        );
      }
    }
    return this.salesService.markPaymentAsPaid(
      id,
      body.transactionId,
      paymentMethod || undefined,
    );
  }

  @Post('payment/:id/gateway/order')
  async createGatewayOrder(@Param('id') id: string) {
    return this.salesService.createGatewayOrder(id);
  }

  @Post('payment/:id/gateway/confirm')
  async confirmGatewayPayment(
    @Req() req: any,
    @Param('id') id: string,
    @Body()
    body: {
      razorpayOrderId: string;
      razorpayPaymentId: string;
      razorpaySignature: string;
    },
  ) {
    return this.salesService.confirmGatewayPayment(id, {
      razorpayOrderId: body.razorpayOrderId,
      razorpayPaymentId: body.razorpayPaymentId,
      razorpaySignature: body.razorpaySignature,
      verifiedBy: req?.user?.id,
    });
  }

  @Post('payment/:id/mark-failed')
  async markPaymentFailed(
    @Param('id') id: string,
    @Body()
    body?: {
      reason?: string;
      code?: string;
      source?: string;
    },
  ) {
    return this.salesService.markPaymentFailed(id, body);
  }

  @Post('payment/:id/mark-refunded')
  async markPaymentRefunded(
    @Req() req: any,
    @Param('id') id: string,
    @Body()
    body: {
      reason?: string;
      transactionId?: string;
    },
  ) {
    if (req.user?.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only super admin can refund payments');
    }
    return this.salesService.markAsRefunded(id, {
      reason: body.reason,
      transactionId: body.transactionId,
      refundedBy: req.user.id,
    });
  }

  @Post('payment/:id/verify')
  async verifyPayment(
    @Param('id') id: string,
    @Body()
    body: {
      verifiedBy: string;
      paymentMethod?: string;
      transactionId?: string;
    },
  ) {
    return this.salesService.verifyPayment(
      id,
      body.verifiedBy,
      body.paymentMethod,
      body.transactionId,
    );
  }

  @Get('payments/pending')
  async getPendingPayments() {
    return this.salesService.getPendingPayments();
  }

  @Post('payments/cleanup-onboarding-duplicates')
  async cleanupDuplicateOnboardingPayments(
    @Req() req: any,
    @Body() body?: { dryRun?: boolean },
  ) {
    if (req.user?.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException(
        'Only super admin can run duplicate payment cleanup',
      );
    }

    return this.salesService.cleanupDuplicateOnboardingPayments(
      req.user.id,
      Boolean(body?.dryRun),
    );
  }

  @Post('trials/backfill-plan')
  async backfillTrialPlanAssignments(@Req() req: any) {
    if (req.user?.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException(
        'Only super admin can run trial plan backfill',
      );
    }
    return this.salesService.backfillTrialPlanAssignments();
  }

  @Post('tenants/:tenantId/reconcile-payment-status')
  async reconcileTenantPaymentStatus(
    @Req() req: any,
    @Param('tenantId') tenantId: string,
  ) {
    if (req.user?.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException(
        'Only super admin can reconcile tenant payment status',
      );
    }
    return this.salesService.reconcileTenantPaymentStatus(tenantId);
  }

  // ========================================
  // Sales Executive Status Management
  // ========================================

  @Patch('executive/:id/status')
  async updateExecutiveStatus(
    @Param('id') id: string,
    @Body()
    body: {
      status: 'ACTIVE' | 'INACTIVE' | 'REMOVED';
      adminId: string;
      reason?: string;
    },
  ) {
    return this.salesService.updateSalesStatus(
      id,
      body.status,
      body.adminId,
      body.reason,
    );
  }

  @Get('executives/removed')
  async getRemovedExecutives() {
    return this.salesService.getRemovedExecutives();
  }

  @Get('executives/removed/:id')
  async getRemovedExecutiveDetails(@Param('id') id: string) {
    return this.salesService.getRemovedExecutiveDetails(id);
  }

  // ========================================
  // States and Cities Endpoints
  // ========================================

  @Get('states')
  async getStates() {
    return this.salesService.getAllStates();
  }

  @Get('cities/:stateCode')
  async getCities(@Param('stateCode') stateCode: string) {
    return this.salesService.getCitiesByState(stateCode);
  }
}
