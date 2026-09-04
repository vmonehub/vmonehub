import {
  Controller,
  Get,
  Query,
  UseGuards,
  Request,
  Param,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { AuthGuard } from '@nestjs/passport';
import { ReportsService } from './reports.service';
import { FeatureGuard } from '../../../core/common/guards/feature.guard';
import { Feature } from '../../../core/common/decorators/feature.decorator';

@Controller('reports')
@UseGuards(AuthGuard('jwt'), FeatureGuard)
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('health')
  health() {
    return {
      status: 'ok',
      version: '1.2',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('dashboard')
  @Feature('reports_basic')
  getDashboard(
    @Request() req,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.reportsService.getDashboardMetrics(
      req.user.tenantId,
      startDate,
      endDate,
    );
  }

  @Get('outstanding')
  @Feature('reports_basic')
  getOutstanding(@Request() req) {
    return this.reportsService.getOutstandingReport(req.user.tenantId);
  }

  @Get('sales')
  @Feature('reports_basic')
  getSales(
    @Request() req,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('includeDraftDocuments') includeDraftDocuments?: string,
  ) {
    return this.reportsService.getSalesSummary(
      req.user.tenantId,
      startDate,
      endDate,
      includeDraftDocuments === '1' || includeDraftDocuments === 'true',
    );
  }

  @Get('sales-register')
  @Feature('reports_basic')
  getSalesRegister(
    @Request() req,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.reportsService.getSalesRegisterSummary(
      req.user.tenantId,
      startDate,
      endDate,
    );
  }

  @Get('customer-invoices/:customerId')
  @Feature('reports_basic')
  getCustomerInvoices(@Request() req, @Param('customerId') customerId: string) {
    return this.reportsService.getCustomerInvoices(
      req.user.tenantId,
      customerId,
    );
  }

  @Get('gst')
  @Feature('reports_basic')
  getGST(
    @Request() req,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.reportsService.getGSTSummary(
      req.user.tenantId,
      startDate,
      endDate,
      req.user.branchId || undefined,
    );
  }

  @Get('profit-loss')
  @Feature('reports_advanced')
  getProfitLoss(
    @Request() req,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.reportsService.getProfitLoss(
      req.user.tenantId,
      startDate,
      endDate,
    );
  }

  @Get('sales-trend')
  @Feature('reports_advanced')
  getSalesTrend(
    @Request() req,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.reportsService.getSalesTrend(
      req.user.tenantId,
      startDate,
      endDate,
    );
  }

  @Get('payment-split')
  @Feature('reports_advanced')
  getPaymentSplit(
    @Request() req,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.reportsService.getPaymentSplit(
      req.user.tenantId,
      startDate,
      endDate,
    );
  }

  @Get('product-performance')
  @Feature('reports_advanced')
  getProductPerformance(
    @Request() req,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.reportsService.getProductPerformance(
      req.user.tenantId,
      startDate,
      endDate,
    );
  }

  @Get('outstanding-category')
  @Feature('reports_advanced')
  getOutstandingCategory(@Request() req) {
    return this.reportsService.getOutstandingCategory(req.user.tenantId);
  }

  @Get('payables-aging')
  @Feature('reports_advanced')
  getPayablesAging(@Request() req) {
    return this.reportsService.getPayablesAging(req.user.tenantId);
  }

  @Get('invoice-view/:id')
  @Feature('reports_basic')
  getInvoice(@Param('id') id: string, @Request() req) {
    return this.reportsService.getInvoiceDetail(req.user.tenantId, id);
  }

  @Get('gst-export')
  @Feature('reports_basic')
  async exportGstAudit(
    @Request() req,
    @Res() res: Response,
    @Query('month') month?: string,
    @Query('year') year?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const buffer = await this.reportsService.exportGstAuditPackage(
      req.user.tenantId,
      {
        month: month ? parseInt(month, 10) : undefined,
        year: year ? parseInt(year, 10) : undefined,
        startDate,
        endDate,
      },
    );
    const filename =
      month && year
        ? `GST_Audit_${month}_${year}.xlsx`
        : `GST_Audit_${startDate || 'all'}_to_${endDate || 'today'}.xlsx`;

    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length.toString(),
    });
    res.end(buffer);
  }

  @Get('receivables-ageing')
  @Feature('reports_basic')
  getReceivablesAgeing(@Request() req) {
    return this.reportsService.getReceivablesAgeingReport(req.user.tenantId);
  }

  @Get('gstr-1')
  @Feature('reports_basic')
  getGstr1(
    @Request() req,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.reportsService.getGstr1Report(
      req.user.tenantId,
      startDate,
      endDate,
    );
  }

  @Get('gstr-9')
  @Feature('reports_basic')
  getGstr9(
    @Request() req,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.reportsService.getGstr9Report(
      req.user.tenantId,
      startDate,
      endDate,
    );
  }

  @Get('hsn-summary')
  @Feature('reports_basic')
  getHsnSummary(
    @Request() req,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.reportsService.getHsnSummaryReport(
      req.user.tenantId,
      startDate,
      endDate,
    );
  }
}
