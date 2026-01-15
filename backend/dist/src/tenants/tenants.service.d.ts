import { PrismaService } from '../prisma/prisma.service';
export declare class TenantsService {
    private prisma;
    constructor(prisma: PrismaService);
    create(data: {
        name: string;
        businessType: string;
        address?: string;
        phone?: string;
        gstin?: string;
    }): unknown;
    findAll(): unknown;
    findOne(id: string): unknown;
}
