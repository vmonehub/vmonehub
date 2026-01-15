import { SalesService } from './sales.service';
export declare class SalesController {
    private readonly salesService;
    constructor(salesService: SalesService);
    registerTenant(body: any): unknown;
    createProfile(body: {
        userId: string;
    }): unknown;
    getDashboard(id: string): unknown;
    createExecutive(body: any): unknown;
    findAll(): unknown;
}
