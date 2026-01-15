import { TenantsService } from './tenants.service';
export declare class TenantsController {
    private readonly tenantsService;
    constructor(tenantsService: TenantsService);
    create(body: any): unknown;
    findAll(): unknown;
    findOne(id: string): unknown;
}
