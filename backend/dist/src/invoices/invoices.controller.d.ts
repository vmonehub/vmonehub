import { InvoicesService } from './invoices.service';
export declare class InvoicesController {
    private readonly invoicesService;
    constructor(invoicesService: InvoicesService);
    create(body: any): unknown;
    findAll(tenantId: string): unknown;
}
