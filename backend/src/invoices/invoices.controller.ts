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
import { UserRole } from '@prisma/client';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { extname } from 'path';
import { memoryStorage } from 'multer';
import { InvoicesService } from './invoices.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ShareInvoiceDto } from './dto/share-invoice.dto';

const ALLOWED_ATTACHMENT_EXTENSIONS = new Set([
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.txt',
  '.csv',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
]);

/** Maps file extension to its expected magic bytes (hex prefix). */
const MAGIC_BYTES: Record<string, Buffer> = {
  '.pdf': Buffer.from([0x25, 0x50, 0x44, 0x46]), // %PDF
  '.png': Buffer.from([0x89, 0x50, 0x4e, 0x47]), // .PNG
  '.jpg': Buffer.from([0xff, 0xd8, 0xff]),         // JFIF / EXIF
  '.jpeg': Buffer.from([0xff, 0xd8, 0xff]),
  '.webp': Buffer.from([0x52, 0x49, 0x46, 0x46]), // RIFF (WebP container)
};

/**
 * Validates that an uploaded file's actual content matches the declared extension.
 * Throws BadRequestException if the content-type doesn't match magic bytes.
 * Only validates extensions that have a known magic signature; others are accepted as-is.
 */
function validateFileMagicBytes(
  buffer: Buffer,
  extension: string,
): void {
  const expectedMagic = MAGIC_BYTES[extension.toLowerCase()];
  if (!expectedMagic) return; // No magic byte check for this type (doc, xlsx, txt, csv)

  const fileMagic = buffer.slice(0, expectedMagic.length);
  if (!fileMagic.equals(expectedMagic)) {
    throw new BadRequestException(
      `File content does not match its extension (${extension}). Upload rejected to prevent malicious files.`,
    );
  }
}

const invoiceAttachmentUploadConfig = {
  storage: memoryStorage(),
  fileFilter: (_req, file, callback) => {
    const extension = extname(String(file.originalname || '')).toLowerCase();
    if (ALLOWED_ATTACHMENT_EXTENSIONS.has(extension)) {
      callback(null, true);
      return;
    }
    callback(
      new BadRequestException(
        'Unsupported attachment format. Allowed: PDF, images, doc, xls, txt, csv.',
      ),
      false,
    );
  },
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 10,
  },
};

const generatedInvoiceUploadConfig = {
  storage: memoryStorage(),
  fileFilter: (_req, file, callback) => {
    const extension = extname(String(file.originalname || '')).toLowerCase();
    const mimeType = String(file.mimetype || '').toLowerCase();
    const isPdf = extension === '.pdf' || mimeType === 'application/pdf';
    if (isPdf) {
      callback(null, true);
      return;
    }
    callback(
      new BadRequestException(
        'Generated invoice upload supports PDF files only.',
      ),
      false,
    );
  },
  limits: {
    fileSize: 20 * 1024 * 1024,
    files: 1,
  },
};

@Controller('invoices')
@UseGuards(JwtAuthGuard)
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  // Invoice create: 20 per minute — prevents bulk invoice flooding.
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Post()
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  create(@Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.create(tenantId, body, req.user);
  }

  @Post('branch-stock/availability')
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  getBranchStockAvailability(@Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.getBranchStockAvailability(
      tenantId,
      body || {},
    );
  }

  @Post('branch-stock/routing')
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  getRoutingDecision(@Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.getInvoiceRoutingDecision(
      tenantId,
      body || {},
      req.user,
    );
  }

  @Post('create-routed')
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  createRoutedInvoice(@Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.createWithRouting(
      tenantId,
      body || {},
      req.user,
    );
  }

  @Get('stock-transfers')
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  listStockTransfers(@Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.listStockTransfers(tenantId, req.query || {});
  }

  @Post('stock-transfers')
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  createStockTransfer(@Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.createStockTransfer(
      tenantId,
      body || {},
      req.user,
    );
  }

  @Post('stock-transfers/:id/receive')
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  receiveStockTransfer(@Param('id') id: string, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.receiveStockTransfer(tenantId, id, req.user);
  }

  @Get()
  findAll(@Request() req, @Query('search') search?: string) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.findAll(tenantId, search);
  }

  @Get(':id/cancel-settlement-check')
  getCancelSettlementCheck(@Param('id') id: string, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.getCancelSettlementCheck(tenantId, id);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.findOne(tenantId, id);
  }

  @Patch(':id/convert')
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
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
  shareInvoice(
    @Param('id') id: string,
    @Body() body: ShareInvoiceDto,
    @Request() req,
  ) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.shareInvoice(tenantId, id, body, req.user);
  }

  @Post(':id/share-link')
  createShareLink(@Param('id') id: string, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.createInvoiceShareLink(tenantId, id);
  }

  @Post('proforma')
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  createProforma(@Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.createProforma(tenantId, body, req.user);
  }

  @Post('delivery-challan')
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  createDeliveryChallan(@Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.createDeliveryChallan(tenantId, body, req.user);
  }

  @Post('attachments/upload')
  @UseInterceptors(FilesInterceptor('files', 10, invoiceAttachmentUploadConfig))
  uploadAttachments(
    @UploadedFiles() files: Express.Multer.File[],
    @Request() req,
  ) {
    const tenantId = req.user.tenantId;
    const validFiles = (files || []).filter(Boolean);

    // Validate each file's actual content against its declared extension.
    for (const file of validFiles) {
      const ext = extname(String(file.originalname || '')).toLowerCase();
      validateFileMagicBytes(file.buffer, ext);
    }

    return this.invoicesService.uploadInvoiceAttachments(tenantId, validFiles);
  }

  @Post(':id/generated/upload')
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  @UseInterceptors(FileInterceptor('file', generatedInvoiceUploadConfig))
  uploadGeneratedInvoice(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @Request() req,
  ) {
    if (!file) {
      throw new BadRequestException('Generated invoice PDF is required.');
    }
    // Validate actual PDF magic bytes — blocks renamed non-PDF files.
    validateFileMagicBytes(file.buffer, '.pdf');
    const tenantId = req.user.tenantId;
    return this.invoicesService.uploadGeneratedInvoiceFile(
      tenantId,
      id,
      file,
      req.user,
    );
  }

  @Post(':id/payments')
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  recordPayment(@Param('id') id: string, @Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.recordInvoicePayment(tenantId, id, body);
  }

  @Patch(':id/cancel')
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  cancelInvoice(@Param('id') id: string, @Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.cancelInvoice(tenantId, id, body, req.user);
  }

  @Patch(':id/paid-to-credit')
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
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
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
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
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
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
  @UseGuards(RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
  update(@Param('id') id: string, @Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.update(tenantId, id, body, req.user);
  }
}
