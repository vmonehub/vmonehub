import { Controller, Get, Post, Body } from '@nestjs/common';
import { AddOnsService } from './add-ons.service';

@Controller('add-ons')
export class AddOnsController {
    constructor(private readonly addOnsService: AddOnsService) { }

    @Get()
    findAll() {
        return this.addOnsService.findAll();
    }

    @Post()
    create(@Body() body: any) {
        return this.addOnsService.create(body);
    }
}
