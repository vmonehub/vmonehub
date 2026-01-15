import { PrismaService } from '../prisma/prisma.service';
export declare class InvoicesService {
    private prisma;
    constructor(prisma: PrismaService);
    create(tenantId: string, data: any): Promise<{
        customer: {
            id: string;
            email: string | null;
            phone: string | null;
            createdAt: Date;
            updatedAt: Date;
            tenantId: string;
            name: string;
            address: string | null;
            gstin: string | null;
        } | null;
        items: {
            id: string;
            description: string;
            hsnCode: string | null;
            quantity: import("@prisma/client/runtime/library").Decimal;
            unit: string | null;
            unitPrice: import("@prisma/client/runtime/library").Decimal;
            taxRate: import("@prisma/client/runtime/library").Decimal;
            total: import("@prisma/client/runtime/library").Decimal;
            itemId: string | null;
            invoiceId: string;
        }[];
    } & {
        number: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        tenantId: string;
        status: string;
        date: Date;
        dueDate: Date | null;
        poNumber: string | null;
        poDate: Date | null;
        deliveryNote: string | null;
        deliveryDate: Date | null;
        ewayBillNo: string | null;
        vehicleNumber: string | null;
        transportMode: string | null;
        placeOfSupply: string | null;
        paymentTerms: string | null;
        subtotal: import("@prisma/client/runtime/library").Decimal;
        taxTotal: import("@prisma/client/runtime/library").Decimal;
        grandTotal: import("@prisma/client/runtime/library").Decimal;
        paymentStatus: string;
        customerId: string | null;
    }>;
    findAll(tenantId: string): Promise<({
        customer: {
            id: string;
            email: string | null;
            phone: string | null;
            createdAt: Date;
            updatedAt: Date;
            tenantId: string;
            name: string;
            address: string | null;
            gstin: string | null;
        } | null;
        items: {
            id: string;
            description: string;
            hsnCode: string | null;
            quantity: import("@prisma/client/runtime/library").Decimal;
            unit: string | null;
            unitPrice: import("@prisma/client/runtime/library").Decimal;
            taxRate: import("@prisma/client/runtime/library").Decimal;
            total: import("@prisma/client/runtime/library").Decimal;
            itemId: string | null;
            invoiceId: string;
        }[];
    } & {
        number: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        tenantId: string;
        status: string;
        date: Date;
        dueDate: Date | null;
        poNumber: string | null;
        poDate: Date | null;
        deliveryNote: string | null;
        deliveryDate: Date | null;
        ewayBillNo: string | null;
        vehicleNumber: string | null;
        transportMode: string | null;
        placeOfSupply: string | null;
        paymentTerms: string | null;
        subtotal: import("@prisma/client/runtime/library").Decimal;
        taxTotal: import("@prisma/client/runtime/library").Decimal;
        grandTotal: import("@prisma/client/runtime/library").Decimal;
        paymentStatus: string;
        customerId: string | null;
    })[]>;
}
