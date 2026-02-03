import { Controller, Get, Post, Delete, Body, Param, UseGuards, Request } from '@nestjs/common';
import { CustomersService } from './customers.service';
import { AuthGuard } from '@nestjs/passport';

@Controller('customers')
export class CustomersController {
    constructor(private readonly customersService: CustomersService) { }

    @UseGuards(AuthGuard('jwt'))
    @Post()
    create(@Body() body: any, @Request() req: any) {
        const tenantId = req.user.tenantId;
        if (!tenantId) throw new Error("User not associated with a tenant");
        return this.customersService.create(body, tenantId);
    }

    @UseGuards(AuthGuard('jwt'))
    @Post('bulk')
    createBulk(@Body() bulkCustomers: any[], @Request() req: any) {
        const tenantId = req.user.tenantId;
        return this.customersService.createBulk(bulkCustomers, tenantId);
    }

    @UseGuards(AuthGuard('jwt'))
    @Get()
    findAll(@Request() req: any) {
        const tenantId = req.user.tenantId;
        if (!tenantId) return [];
        return this.customersService.findAll(tenantId);
    }

    @UseGuards(AuthGuard('jwt'))
    @Delete(':id')
    delete(@Param('id') id: string, @Request() req: any) {
        const tenantId = req.user.tenantId;
        return this.customersService.delete(id, tenantId);
    }

    @UseGuards(AuthGuard('jwt'))
    @Post('bulk-delete')
    deleteBulk(@Body() body: { ids: string[] }, @Request() req: any) {
        const tenantId = req.user.tenantId;
        return this.customersService.deleteBulk(body.ids, tenantId);
    }
}
