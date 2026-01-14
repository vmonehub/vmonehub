import { SalesService } from './sales.service';
export declare class SalesController {
    private readonly salesService;
    constructor(salesService: SalesService);
    registerTenant(body: any): Promise<{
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
    createProfile(body: {
        userId: string;
    }): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        name: string;
        status: string;
        totalEarnings: import("@prisma/client/runtime/library").Decimal;
        pendingPayout: import("@prisma/client/runtime/library").Decimal;
        userId: string;
    }>;
    getDashboard(id: string): Promise<({
        activations: ({
            tenant: {
                id: string;
                phone: string | null;
                createdAt: Date;
                updatedAt: Date;
                name: string;
                businessType: string | null;
                address: string | null;
                gstin: string | null;
                businessConfig: import("@prisma/client/runtime/library").JsonValue | null;
            };
        } & {
            id: string;
            tenantId: string;
            status: string;
            activatedAt: Date;
            salesId: string;
        })[];
        commissions: {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            tenantId: string | null;
            status: import(".prisma/client").$Enums.CommissionStatus;
            salesId: string;
            amount: import("@prisma/client/runtime/library").Decimal;
            type: import(".prisma/client").$Enums.CommissionType;
            description: string | null;
            approvedAt: Date | null;
        }[];
    } & {
        id: string;
        createdAt: Date;
        updatedAt: Date;
        name: string;
        status: string;
        totalEarnings: import("@prisma/client/runtime/library").Decimal;
        pendingPayout: import("@prisma/client/runtime/library").Decimal;
        userId: string;
    }) | null>;
    createExecutive(body: any): Promise<{
        user: {
            id: string;
            email: string;
            phone: string | null;
            passwordHash: string | null;
            role: import(".prisma/client").$Enums.UserRole;
            createdAt: Date;
            updatedAt: Date;
            tenantId: string | null;
        };
        profile: {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            name: string;
            status: string;
            totalEarnings: import("@prisma/client/runtime/library").Decimal;
            pendingPayout: import("@prisma/client/runtime/library").Decimal;
            userId: string;
        };
    }>;
    findAll(): Promise<({
        user: {
            id: string;
            email: string;
            phone: string | null;
            passwordHash: string | null;
            role: import(".prisma/client").$Enums.UserRole;
            createdAt: Date;
            updatedAt: Date;
            tenantId: string | null;
        };
    } & {
        id: string;
        createdAt: Date;
        updatedAt: Date;
        name: string;
        status: string;
        totalEarnings: import("@prisma/client/runtime/library").Decimal;
        pendingPayout: import("@prisma/client/runtime/library").Decimal;
        userId: string;
    })[]>;
}
