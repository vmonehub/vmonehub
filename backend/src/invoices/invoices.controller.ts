import { Controller, Post, Get, Body, Param } from '@nestjs/common';
import { InvoicesService } from './invoices.service';

@Controller('invoices')
export class InvoicesController {
    constructor(private readonly invoicesService: InvoicesService) { }

    @Post()
    create(@Body() body: any) {
        // Expected: { tenantId: "...", items: [...] }
        const { tenantId, ...data } = body;
        return this.invoicesService.create(tenantId, data);
    }

    @Get(':tenantId')
    findAll(@Param('tenantId') tenantId: string) {
        return this.invoicesService.findAll(tenantId);
    }
}
