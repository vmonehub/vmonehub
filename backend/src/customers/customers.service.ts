import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CustomersService {
    constructor(private prisma: PrismaService) { }

    async create(data: any, tenantId: string) {
        return this.prisma.customer.create({
            data: {
                ...data,
                tenantId,
            },
        });
    }

    async createBulk(customers: any[], tenantId: string) {
        const data = customers.map(c => ({
            ...c,
            tenantId,
        }));

        return this.prisma.customer.createMany({
            data,
        });
    }

    async findAll(tenantId: string) {
        return this.prisma.customer.findMany({
            where: { tenantId },
            orderBy: { createdAt: 'desc' },
        });
    }

    async delete(id: string, tenantId: string) {
        // Ensure the customer belongs to the tenant
        const customer = await this.prisma.customer.findFirst({
            where: { id, tenantId }
        });
        if (!customer) throw new Error("Customer not found");

        return this.prisma.customer.delete({
            where: { id },
        });
    }

    async deleteBulk(ids: string[], tenantId: string) {
        return this.prisma.customer.deleteMany({
            where: {
                id: { in: ids },
                tenantId,
            }
        });
    }
}
