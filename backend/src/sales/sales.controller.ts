import { Controller, Get, Post, Patch, Param, Body, UploadedFile, UseInterceptors, Req } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { SalesService } from './sales.service';
import { salesImageUploadConfig } from '../common/config/multer.config';

@Controller('sales')
export class SalesController {
    constructor(private salesService: SalesService) { }

    @Post('register-tenant')
    // @UseGuards(AuthGuard('jwt')) // Ensure we can access req.user if authenticated
    async registerTenant(@Body() body: any, @Req() req: any) {
        // If salesId is provided in body, use it (Sales App Flow)
        // If not (Admin Flow), createdById serves as the record creator
        // req.user should be populated if AuthGuard is used globally or here
        const userId = req.user?.id || body.createdById;

        return this.salesService.registerTenant(body.salesId || null, {
            ...body,
            createdById: userId
        });
    }

    @Post('profile')
    async createProfile(@Body() body: { userId: string }) {
        return this.salesService.createProfile(body.userId);
    }

    @Get('commissions/all')
    async getAllCommissions() {
        return this.salesService.getAllCommissions();
    }

    @Get(':id/dashboard')
    async getDashboard(@Param('id') id: string) {
        return this.salesService.getDashboard(id);
    }

    @Post('executive')
    @UseInterceptors(FileInterceptor('profileImage', salesImageUploadConfig))
    async createExecutive(
        @Body() body: any,
        @UploadedFile() file: Express.Multer.File
    ) {
        // Add file path to data if file was uploaded
        if (file) {
            body.profileImage = `/uploads/sales-profiles/${file.filename}`;
        }
        return this.salesService.createExecutive(body);
    }

    @Get('executives')
    async findAll() {
        return this.salesService.findAll();
    }

    @Post('quotation/preview')
    async previewQuotation(@Body() body: {
        planId: string;
        region: 'RURAL' | 'SEMI_URBAN' | 'URBAN';
        addOnIds?: string[];
        hasGST: boolean;
    }) {
        return this.salesService.calculatePricing(body);
    }

    @Post('quotation/generate')
    async generateQuotation(@Body() body: {
        businessName: string;
        contactPerson: string;
        email: string;
        phone: string;
        address?: string;
        gstin?: string;
        planId: string;
        region: 'RURAL' | 'SEMI_URBAN' | 'URBAN';
        addOnIds?: string[];
        hasGST: boolean;
    }) {
        return this.salesService.generateQuotation(body);
    }

    @Get(':id/tenants')
    async getTenants(@Param('id') salesId: string) {
        return this.salesService.getTenantsBySales(salesId);
    }

    // Payment endpoints
    @Post('payment/create')
    async createPayment(@Body() body: {
        quotationNumber: string;
        businessName: string;
        contactEmail: string;
        contactPhone: string;
        amount: number;
        gstAmount?: number;
        totalAmount: number;
        salesId: string;
        metadata?: any;
    }) {
        return this.salesService.createPaymentRequest(body);
    }

    @Get('payment/:id')
    async getPayment(@Param('id') id: string) {
        return this.salesService.getPaymentRequest(id);
    }

    @Get('payment/quotation/:quotationNumber')
    async getPaymentByQuotation(@Param('quotationNumber') quotationNumber: string) {
        return this.salesService.getPaymentByQuotation(quotationNumber);
    }

    @Post('payment/:id/mark-paid')
    async markPaymentPaid(@Param('id') id: string, @Body() body: { transactionId?: string }) {
        return this.salesService.markPaymentAsPaid(id, body.transactionId);
    }

    @Post('payment/:id/verify')
    async verifyPayment(@Param('id') id: string, @Body() body: { verifiedBy: string; paymentMethod?: string }) {
        return this.salesService.verifyPayment(id, body.verifiedBy, body.paymentMethod);
    }

    @Get('payments/pending')
    async getPendingPayments() {
        return this.salesService.getPendingPayments();
    }

    // ========================================
    // Sales Executive Status Management
    // ========================================

    @Patch('executive/:id/status')
    async updateExecutiveStatus(
        @Param('id') id: string,
        @Body() body: { status: 'ACTIVE' | 'INACTIVE' | 'REMOVED'; adminId: string; reason?: string }
    ) {
        return this.salesService.updateSalesStatus(id, body.status as any, body.adminId, body.reason);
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
