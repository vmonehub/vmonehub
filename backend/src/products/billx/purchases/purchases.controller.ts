import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Req,
  Query,
  UseGuards,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { PurchasesService } from './purchases.service';
import { JwtAuthGuard } from '../../../core/auth/jwt-auth.guard';
import { FeatureGuard } from '../../../core/common/guards/feature.guard';
import { Feature } from '../../../core/common/decorators/feature.decorator';
import { GlobalRole, TenantRole } from '@prisma/client';
import { Roles } from '../../../core/auth/roles.decorator';
import { RolesGuard } from '../../../core/auth/roles.guard';
import { purchaseInvoiceUploadConfig } from '../../../core/common/config/multer.config';
import { FileSignaturePipe } from '../../../core/common/validators/file-signature.pipe';

@UseGuards(JwtAuthGuard, FeatureGuard)
@Controller('purchases')
export class PurchasesController {
  constructor(private readonly purchasesService: PurchasesService) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles(TenantRole.ADMIN, TenantRole.USER)
  @Feature('purchases_basic')
  create(@Body() createPurchaseDto: any, @Req() req) {
    // Enforce tenantId from the logged-in user
    const tenantId = req.user.tenantId;
    return this.purchasesService.create({ ...createPurchaseDto, tenantId });
  }

  @Post('extract-invoice')
  @UseGuards(RolesGuard)
  @Roles(TenantRole.ADMIN, TenantRole.USER)
  @Feature('purchases_basic')
  @UseInterceptors(FileInterceptor('file', purchaseInvoiceUploadConfig))
  extractInvoiceDraft(@UploadedFile() file: Express.Multer.File, @Req() req) {
    if (!file) {
      throw new BadRequestException('Invoice file is required');
    }
    const tenantId = req.user.tenantId;
    return this.purchasesService.extractInvoiceDraft(file, tenantId);
  }

  @Post('upload-invoice')
  @UseGuards(RolesGuard)
  @Roles(TenantRole.ADMIN, TenantRole.USER)
  @Feature('purchases_basic')
  @UseInterceptors(FileInterceptor('file', purchaseInvoiceUploadConfig))
  uploadInvoiceOnly(@UploadedFile() file: Express.Multer.File, @Req() req) {
    if (!file) {
      throw new BadRequestException('Invoice file is required');
    }
    const tenantId = req.user.tenantId;
    return this.purchasesService.uploadInvoiceOnly(file, tenantId);
  }

  @Get()
  @Feature('purchases_basic')
  findAll(@Req() req, @Query('search') search?: string) {
    // Extract tenantId from the authenticated user
    const tenantId = req.user.tenantId;
    return this.purchasesService.findAll(tenantId, search);
  }

  @Get('advanced/insights')
  @Feature('purchases_advanced')
  getAdvancedInsights(@Req() req) {
    const tenantId = req.user.tenantId;
    return this.purchasesService.getAdvancedInsights(tenantId);
  }

  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles(TenantRole.ADMIN, TenantRole.USER)
  @Feature('purchases_basic')
  update(@Param('id') id: string, @Body() updatePurchaseDto: any, @Req() req) {
    const tenantId = req.user.tenantId;
    return this.purchasesService.update(id, { ...updatePurchaseDto, tenantId });
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(TenantRole.ADMIN, TenantRole.USER)
  @Feature('purchases_basic')
  remove(@Param('id') id: string, @Req() req) {
    const tenantId = req.user.tenantId;
    return this.purchasesService.remove(id, tenantId);
  }
}
