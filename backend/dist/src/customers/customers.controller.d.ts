import { CustomersService } from './customers.service';
export declare class CustomersController {
    private readonly customersService;
    constructor(customersService: CustomersService);
    create(body: any, req: any): Promise<{
        id: string;
        email: string | null;
        phone: string | null;
        createdAt: Date;
        updatedAt: Date;
        tenantId: string;
        name: string;
        address: string | null;
        gstin: string | null;
    }>;
    findAll(req: any): Promise<{
        id: string;
        email: string | null;
        phone: string | null;
        createdAt: Date;
        updatedAt: Date;
        tenantId: string;
        name: string;
        address: string | null;
        gstin: string | null;
    }[]>;
    delete(id: string, req: any): Promise<{
        id: string;
        email: string | null;
        phone: string | null;
        createdAt: Date;
        updatedAt: Date;
        tenantId: string;
        name: string;
        address: string | null;
        gstin: string | null;
    }>;
}
