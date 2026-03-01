import { Controller, Get, Param } from '@nestjs/common';
import { SalesService } from './sales.service';

@Controller('sales-public')
export class SalesPublicController {
    constructor(private salesService: SalesService) { }

    @Get('states')
    async getStates() {
        return this.salesService.getAllStates();
    }

    @Get('cities/:stateCode')
    async getCities(@Param('stateCode') stateCode: string) {
        return this.salesService.getCitiesByState(stateCode);
    }
}
