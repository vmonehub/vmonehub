import { Controller, Get, Query, UseGuards, Request } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ReportsService } from './reports.service';

@Controller('reports')
@UseGuards(AuthGuard('jwt'))
export class ReportsController {
    constructor(private readonly reportsService: ReportsService) { }

    @Get('dashboard')
    getDashboard(
        @Request() req,
        @Query('startDate') startDate?: string,
        @Query('endDate') endDate?: string
    ) {
        return this.reportsService.getDashboardMetrics(req.user.tenantId, startDate, endDate);
    }

    @Get('outstanding')
    getOutstanding(@Request() req) {
        return this.reportsService.getOutstandingReport(req.user.tenantId);
    }

    @Get('sales')
    getSales(
        @Request() req,
        @Query('startDate') startDate?: string,
        @Query('endDate') endDate?: string
    ) {
        return this.reportsService.getSalesSummary(req.user.tenantId, startDate, endDate);
    }

    @Get('gst')
    getGST(
        @Request() req,
        @Query('startDate') startDate?: string,
        @Query('endDate') endDate?: string
    ) {
        return this.reportsService.getGSTSummary(req.user.tenantId, startDate, endDate);
    }

    @Get('profit-loss')
    getProfitLoss(
        @Request() req,
        @Query('startDate') startDate?: string,
        @Query('endDate') endDate?: string
    ) {
        return this.reportsService.getProfitLoss(req.user.tenantId, startDate, endDate);
    }
}
