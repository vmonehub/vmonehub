import { CustomersService } from './customers.service';
export declare class CustomersController {
    private readonly customersService;
    constructor(customersService: CustomersService);
    create(body: any, req: any): unknown;
    findAll(req: any): unknown;
    delete(id: string, req: any): unknown;
}
