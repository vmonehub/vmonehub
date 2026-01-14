import { PrismaService } from '../prisma/prisma.service';
export declare class CustomersService {
    private prisma;
    constructor(prisma: PrismaService);
    create(data: any, tenantId: string): Promise<{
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
    findAll(tenantId: string): Promise<{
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
    delete(id: string, tenantId: string): Promise<{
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
