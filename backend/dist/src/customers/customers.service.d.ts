import { PrismaService } from '../prisma/prisma.service';
export declare class CustomersService {
    private prisma;
    constructor(prisma: PrismaService);
    create(data: any, tenantId: string): unknown;
    findAll(tenantId: string): unknown;
    delete(id: string, tenantId: string): unknown;
}
