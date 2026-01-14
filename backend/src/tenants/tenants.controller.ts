import { Controller, Get, Post, Body, Param, UseGuards } from '@nestjs/common';
import { TenantsService } from './tenants.service';
import { AuthGuard } from '@nestjs/passport';

@Controller('tenants')
export class TenantsController {
    constructor(private readonly tenantsService: TenantsService) { }

    @Post()
    create(@Body() body: any) {
        // In production, add a Guard to checking if user is SALES_EXECUTIVE or ADMIN
        return this.tenantsService.create(body);
    }

    @Get()
    //@UseGuards(AuthGuard('jwt')) 
    findAll() {
        return this.tenantsService.findAll();
    }

    @Get(':id')
    findOne(@Param('id') id: string) {
        return this.tenantsService.findOne(id);
    }
}
