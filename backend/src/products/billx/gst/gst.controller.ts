import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Request,
  Param,
  Query,
  Res,
  BadRequestException,
} from '@nestjs/common';
import type { Response } from 'express';
import { GstService } from './gst.service';
import { Gstr1Service } from './gstr1.service';
import { AuthGuard } from '@nestjs/passport';

@Controller('gst')
@UseGuards(AuthGuard('jwt'))
export class GstController {
  constructor(
    private readonly gstService: GstService,
    private readonly gstr1Service: Gstr1Service,
  ) {}

  @Post('reconcile-gstr2b')
  async reconcileGstr2b(
    @Request() req: any,
    @Body() body: { portalInvoices: any[] },
  ) {
    return this.gstService.reconcileGstr2b(
      req.user.tenantId,
      body.portalInvoices,
    );
  }

  @Post('invoices/:id/generate-irn')
  async generateIrn(
    @Request() req: any,
    @Param('id') id: string,
    @Body() body?: any,
  ) {
    return this.gstService.generateIrn(req.user.tenantId, id, body);
  }

  @Post('invoices/:id/generate-ewaybill')
  async generateEwayBill(@Request() req: any, @Param('id') id: string) {
    return this.gstService.generateEwayBill(req.user.tenantId, id);
  }

  @Get('invoices')
  async getInvoices(
    @Request() req: any,
    @Query('type') type: 'E_INVOICE' | 'E_WAY_BILL',
    @Query('status') status: string,
  ) {
    return this.gstService.getInvoicesForCompliance(
      req.user.tenantId,
      type,
      status,
    );
  }

  @Get('summary')
  async getSummary(@Request() req: any) {
    return this.gstService.getSummary(req.user.tenantId);
  }

  @Post('invoices/:id/sync-irn')
  async syncIrn(
    @Request() req: any,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.gstService.syncIrn(req.user.tenantId, id, body);
  }

  @Get('validate/:gstin')
  async validateGstin(@Param('gstin') gstin: string) {
    return this.gstService.validateGstin(gstin);
  }

  // ─── GSTR-1 Endpoints ────────────────────────────────────────────────────

  /**
   * GET /gst/gstr1/preview?month=4&year=2024
   * Returns a human-readable summary of GSTR-1 data for the selected period.
   */
  @Get('gstr1/preview')
  async getGstr1Preview(
    @Request() req: any,
    @Query('month') month: string,
    @Query('year') year: string,
  ) {
    const m = parseInt(month, 10);
    const y = parseInt(year, 10);
    if (!m || !y)
      throw new BadRequestException(
        'month and year query params are required.',
      );
    return this.gstr1Service.getGstr1Preview(req.user.tenantId, m, y);
  }

  /**
   * GET /gst/gstr1/download?month=4&year=2024
   * Downloads the GSTR-1 JSON payload compatible with the Government's Offline Tool.
   */
  @Get('gstr1/download')
  async downloadGstr1Json(
    @Request() req: any,
    @Query('month') month: string,
    @Query('year') year: string,
    @Res() res: Response,
  ) {
    const m = parseInt(month, 10);
    const y = parseInt(year, 10);
    if (!m || !y)
      throw new BadRequestException(
        'month and year query params are required.',
      );
    const payload = await this.gstr1Service.generateGstr1Json(
      req.user.tenantId,
      m,
      y,
    );
    const filename = `GSTR1_${String(m).padStart(2, '0')}_${y}.json`;
    res.set({
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="${filename}"`,
    });
    res.json(payload);
  }
}
