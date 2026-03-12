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
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { existsSync, mkdirSync } from 'fs';
import { extname, join } from 'path';
import { diskStorage } from 'multer';
import { InvoicesService } from './invoices.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ShareInvoiceDto } from './dto/share-invoice.dto';

const INVOICE_UPLOAD_ROOT = join(process.cwd(), 'uploads', 'invoices');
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

const invoiceAttachmentUploadConfig = {
  storage: diskStorage({
    destination: (req, _file, callback) => {
      const rawTenantId = String((req as any)?.user?.tenantId || 'common');
      const safeTenantId = rawTenantId.replace(/[^a-zA-Z0-9_-]/g, '') || 'common';
      const targetDir = join(INVOICE_UPLOAD_ROOT, safeTenantId);
      if (!existsSync(targetDir)) {
        mkdirSync(targetDir, { recursive: true });
      }
      callback(null, targetDir);
    },
    filename: (_req, file, callback) => {
      const extension = extname(String(file.originalname || '')).toLowerCase();
      const normalizedExtension = ALLOWED_ATTACHMENT_EXTENSIONS.has(extension)
        ? extension
        : '.bin';
      callback(null, `${randomUUID()}${normalizedExtension}`);
    },
  }),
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

@Controller('invoices')
@UseGuards(JwtAuthGuard)
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Post()
  create(@Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.create(tenantId, body, req.user);
  }

  @Post('branch-stock/availability')
  getBranchStockAvailability(@Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.getBranchStockAvailability(
      tenantId,
      body || {},
    );
  }

  @Post('branch-stock/routing')
  getRoutingDecision(@Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.getInvoiceRoutingDecision(
      tenantId,
      body || {},
      req.user,
    );
  }

  @Post('create-routed')
  createRoutedInvoice(@Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.createWithRouting(
      tenantId,
      body || {},
      req.user,
    );
  }

  @Get('stock-transfers')
  listStockTransfers(@Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.listStockTransfers(tenantId, req.query || {});
  }

  @Post('stock-transfers')
  createStockTransfer(@Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.createStockTransfer(
      tenantId,
      body || {},
      req.user,
    );
  }

  @Post('stock-transfers/:id/receive')
  receiveStockTransfer(@Param('id') id: string, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.receiveStockTransfer(tenantId, id, req.user);
  }

  @Get()
  findAll(@Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.findAll(tenantId);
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
  createProforma(@Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.createProforma(tenantId, body, req.user);
  }

  @Post('delivery-challan')
  createDeliveryChallan(@Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.createDeliveryChallan(tenantId, body, req.user);
  }

  @Post('attachments/upload')
  @UseInterceptors(FilesInterceptor('files', 10, invoiceAttachmentUploadConfig))
  uploadAttachments(@UploadedFiles() files: Express.Multer.File[], @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.uploadInvoiceAttachments(tenantId, files || []);
  }

  @Post(':id/payments')
  recordPayment(@Param('id') id: string, @Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.recordInvoicePayment(tenantId, id, body);
  }

  @Patch(':id/cancel')
  cancelInvoice(@Param('id') id: string, @Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.cancelInvoice(tenantId, id, body, req.user);
  }

  @Patch(':id/paid-to-credit')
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

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: any, @Request() req) {
    const tenantId = req.user.tenantId;
    return this.invoicesService.update(tenantId, id, body, req.user);
  }
}
