import {
  BadRequestException,
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Request,
  Param,
  Patch,
  UploadedFiles,
  UploadedFile,
  UseInterceptors,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { GlobalRole, TenantRole } from '@prisma/client';
import { TenantContextGuard } from '../../../core/tenants/tenant-context.guard';
import { ProductContextGuard } from '../../../core/products/product-context.guard';
import { FeatureGuard } from '../../../core/common/guards/feature.guard';
import { PermissionGuard } from '../../../core/auth/permission.guard';
import { RequireProductContext } from '../../../core/products/require-product-context.decorator';
import { RequirePermission } from '../../../core/auth/require-permission.decorator';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { extname } from 'path';
import { memoryStorage } from 'multer';
import { InvoicesService } from './invoices.service';
import { JwtAuthGuard } from '../../../core/auth/jwt-auth.guard';
import { ShareInvoiceDto } from './dto/share-invoice.dto';

import {
  invoiceAttachmentUploadConfig,
  generatedInvoiceUploadConfig,
} from '../../../core/common/config/multer.config';
import { FileSignaturePipe } from '../../../core/common/validators/file-signature.pipe';

@Controller('invoices')
@RequireProductContext('VMBILLX')
@UseGuards(
  JwtAuthGuard,
  TenantContextGuard,
  ProductContextGuard,
  FeatureGuard,
  PermissionGuard,
)
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  // Invoice create: 20 per minute — prevents bulk invoice flooding.
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Post()
  @RequirePermission('invoices.create')
  create(@Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.create(tenantId, body, req.user);
  }

  @Post('branch-stock/availability')
  @RequirePermission('invoices.read')
  getBranchStockAvailability(@Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.getBranchStockAvailability(
      tenantId,
      body || {},
    );
  }

  @Post('branch-stock/routing')
  @RequirePermission('invoices.read')
  getRoutingDecision(@Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.getInvoiceRoutingDecision(
      tenantId,
      body || {},
      req.user,
    );
  }

  @Post('create-routed')
  @RequirePermission('invoices.create')
  createRoutedInvoice(@Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.createWithRouting(
      tenantId,
      body || {},
      req.user,
    );
  }

  @Get('stock-transfers')
  @RequirePermission('invoices.read')
  listStockTransfers(@Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.listStockTransfers(tenantId, req.query || {});
  }

  @Post('stock-transfers')
  @RequirePermission('invoices.create')
  createStockTransfer(@Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.createStockTransfer(
      tenantId,
      body || {},
      req.user,
    );
  }

  @Post('stock-transfers/:id/receive')
  @RequirePermission('invoices.update')
  receiveStockTransfer(@Param('id') id: string, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.receiveStockTransfer(tenantId, id, req.user);
  }

  @Get()
  @RequirePermission('invoices.read')
  findAll(@Request() req, @Query('search') search?: string) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.findAll(tenantId, search);
  }

  @Get(':id/cancel-settlement-check')
  @RequirePermission('invoices.read')
  getCancelSettlementCheck(@Param('id') id: string, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.getCancelSettlementCheck(tenantId, id);
  }

  @Get(':id')
  @RequirePermission('invoices.read')
  findOne(@Param('id') id: string, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.findOne(tenantId, id);
  }

  @Patch(':id/convert')
  @RequirePermission('invoices.create')
  convert(@Param('id') id: string, @Request() req, @Body() body: any) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.convertQuotationToInvoice(
      tenantId,
      id,
      body,
      req.user,
    );
  }

  @Post(':id/share')
  @RequirePermission('invoices.send')
  shareInvoice(
    @Param('id') id: string,
    @Body() body: ShareInvoiceDto,
    @Request() req,
  ) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.shareInvoice(tenantId, id, body, req.user);
  }

  @Post(':id/share-link')
  @RequirePermission('invoices.send')
  createShareLink(@Param('id') id: string, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.createInvoiceShareLink(tenantId, id);
  }

  @Post('proforma')
  @RequirePermission('invoices.create')
  createProforma(@Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.createProforma(tenantId, body, req.user);
  }

  @Post('delivery-challan')
  @RequirePermission('invoices.create')
  createDeliveryChallan(@Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.createDeliveryChallan(tenantId, body, req.user);
  }

  @Post('attachments/upload')
  @RequirePermission('invoices.update')
  @UseInterceptors(FilesInterceptor('files', 10, invoiceAttachmentUploadConfig))
  uploadAttachments(
    @UploadedFiles() files: Express.Multer.File[],
    @Request() req,
  ) {
    const tenantId = req.user.tenantId;
    const validFiles = (files || []).filter(Boolean);

    return this.invoicesService.uploadInvoiceAttachments(tenantId, validFiles);
  }

  @Post(':id/generated/upload')
  @RequirePermission('invoices.update')
  @UseInterceptors(FileInterceptor('file', generatedInvoiceUploadConfig))
  uploadGeneratedInvoice(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @Request() req,
  ) {
    if (!file) {
      throw new BadRequestException('Generated invoice PDF is required.');
    }

    const tenantId = req.user.tenantId;
    return this.invoicesService.uploadGeneratedInvoiceFile(
      tenantId,
      id,
      file,
      req.user,
    );
  }

  @Post(':id/payments')
  @RequirePermission('invoices.payment')
  recordPayment(@Param('id') id: string, @Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.recordInvoicePayment(tenantId, id, body);
  }

  @Patch(':id/cancel')
  @RequirePermission('invoices.cancel')
  cancelInvoice(@Param('id') id: string, @Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.cancelInvoice(tenantId, id, body, req.user);
  }

  @Patch(':id/paid-to-credit')
  @RequirePermission('invoices.payment')
  setCancelledInvoicePaidToCredit(
    @Param('id') id: string,
    @Body() body: { amountPaid: number; paymentMode?: string },
    @Request() req,
  ) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.setCancelledInvoicePaidToCredit(
      tenantId,
      id,
      body,
    );
  }

  @Patch(':id/gstr1-status')
  @RequirePermission('invoices.update')
  setGstr1Status(
    @Param('id') id: string,
    @Body()
    body: {
      gstr1Filed?: boolean;
      gstr1_filed?: boolean;
      gstr1FiledAt?: string | null;
      gstr1_filed_at?: string | null;
    },
    @Request() req,
  ) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.setInvoiceGstr1Status(tenantId, id, body);
  }

  @Patch(':id/compliance')
  @RequirePermission('invoices.update')
  updateCompliance(@Param('id') id: string, @Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.updateManualCompliance(
      tenantId,
      id,
      body || {},
      req.user,
    );
  }

  @Patch(':id')
  @RequirePermission('invoices.update')
  update(@Param('id') id: string, @Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.update(tenantId, id, body, req.user);
  }
}
