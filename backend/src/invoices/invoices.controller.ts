import { Controller, Post, Get, Body, UseGuards, Request } from '@nestjs/common';
import { InvoicesService } from './invoices.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('invoices')
@UseGuards(JwtAuthGuard)
export class InvoicesController {
    constructor(private readonly invoicesService: InvoicesService) { }

    @Post()
    create(@Body() body: any, @Request() req) {
        const tenantId = req.user.tenantId;
        return this.invoicesService.create(tenantId, body);
    }

    @Get()
    findAll(@Request() req) {
        const tenantId = req.user.tenantId;
        return this.invoicesService.findAll(tenantId);
    }
}
