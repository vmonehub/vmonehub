import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Tenant, UserRole } from '@prisma/client';

@Injectable()
export class TenantsService {
    constructor(private prisma: PrismaService) { }

    async create(data: { name: string; businessType: string; address?: string; phone?: string; gstin?: string }) {
        // 1. Create Tenant
        const tenant = await this.prisma.tenant.create({
            data: {
                name: data.name,
                businessType: data.businessType,
                address: data.address,
                phone: data.phone,
                gstin: data.gstin,
                businessConfig: {
                    "invoiceTemplate": "Classic",
                    "inventoryEnabled": true,
                    "taxIncluded": false
                }
            },
        });

        return tenant;
    }

    async findAll() {
        return this.prisma.tenant.findMany({
            include: {
                subscription: true,
            },
        });
    }

    async findOne(id: string) {
        return this.prisma.tenant.findUnique({
            where: { id },
            include: {
                users: true,
                subscription: true,
            }
        });
    }
}
