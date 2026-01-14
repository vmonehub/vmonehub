import { Controller, Post, Get, Body, Param, UseGuards, Request } from '@nestjs/common';
import { SalesService } from './sales.service';
import { AuthGuard } from '@nestjs/passport';

@Controller('sales')
export class SalesController {
    constructor(private readonly salesService: SalesService) { }

    @Post('register-tenant')
    //@UseGuards(AuthGuard('jwt'))
    async registerTenant(@Body() body: any) {
        // Expected body: { salesId: "uuid", name: "Shop", ... }
        // In real app, get salesId from JWT User
        return this.salesService.registerTenant(body.salesId, body);
    }

    @Post('profile')
    async createProfile(@Body() body: { userId: string }) {
        return this.salesService.createProfile(body.userId);
    }

    @Get(':id/dashboard')
    async getDashboard(@Param('id') id: string) {
        return this.salesService.getDashboard(id);
    }

    @Post('executive')
    async createExecutive(@Body() body: any) {
        return this.salesService.createExecutive(body);
    }

    @Get('executives')
    async findAll() {
        return this.salesService.findAll();
    }
}
