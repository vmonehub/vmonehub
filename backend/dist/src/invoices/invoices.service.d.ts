import { PrismaService } from '../prisma/prisma.service';
export declare class InvoicesService {
    private prisma;
    constructor(prisma: PrismaService);
    create(tenantId: string, data: any): unknown;
    findAll(tenantId: string): unknown;
}
