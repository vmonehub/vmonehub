import { Controller, Get, Post, Body } from '@nestjs/common';
import { PlansService } from './plans.service';

@Controller('plans')
export class PlansController {
    constructor(private readonly plansService: PlansService) { }

    @Post()
    async create(@Body() body: any) {
        // body: { name, price, interval, description }
        return this.plansService.create(body);
    }

    @Get()
    async findAll() {
        return this.plansService.findAll();
    }
}
