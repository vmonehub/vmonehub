import { PrismaService } from '../prisma/prisma.service';
export declare class SalesService {
    private prisma;
    constructor(prisma: PrismaService);
    createProfile(userId: string): unknown;
    createExecutive(data: any): unknown;
    findAll(): unknown;
    registerTenant(salesId: string, data: {
        name: string;
        businessType: string;
        phone: string;
        planId: string;
    }): unknown;
    getDashboard(salesId: string): unknown;
}
