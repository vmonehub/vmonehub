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
    }): Promise<{
        id: string;
        phone: string | null;
        createdAt: Date;
        updatedAt: Date;
        name: string;
        businessType: string | null;
        address: string | null;
        gstin: string | null;
        businessConfig: import("@prisma/client/runtime/library").JsonValue | null;
    }>;
    findAll(): Promise<({
        subscription: {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            tenantId: string;
            planId: string;
            status: import(".prisma/client").$Enums.SubscriptionStatus;
            startDate: Date;
            endDate: Date;
        } | null;
    } & {
        id: string;
        phone: string | null;
        createdAt: Date;
        updatedAt: Date;
        name: string;
        businessType: string | null;
        address: string | null;
        gstin: string | null;
        businessConfig: import("@prisma/client/runtime/library").JsonValue | null;
    })[]>;
    findOne(id: string): Promise<({
        subscription: {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            tenantId: string;
            planId: string;
            status: import(".prisma/client").$Enums.SubscriptionStatus;
            startDate: Date;
            endDate: Date;
        } | null;
        users: {
            id: string;
            email: string;
            phone: string | null;
            passwordHash: string | null;
            role: import(".prisma/client").$Enums.UserRole;
            createdAt: Date;
            updatedAt: Date;
            tenantId: string | null;
        }[];
    } & {
        id: string;
        phone: string | null;
        createdAt: Date;
        updatedAt: Date;
        name: string;
        businessType: string | null;
        address: string | null;
        gstin: string | null;
        businessConfig: import("@prisma/client/runtime/library").JsonValue | null;
    }) | null>;
}
