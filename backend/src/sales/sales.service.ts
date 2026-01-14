import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CommissionType, CommissionStatus } from '@prisma/client';

@Injectable()
export class SalesService {
    constructor(private prisma: PrismaService) { }

    // Used by Admin to creating a Sales Exec profile for a User
    // Used by Admin to creating a Sales Exec profile for a User
    async createProfile(userId: string) {
        return this.prisma.salesExecutive.create({
            data: { userId, name: "Sales Executive" },
        });
    }

    // Create User + Profile in one go
    async createExecutive(data: any) {
        const hash = await import('bcrypt').then(m => m.hash(data.password, 10));

        return this.prisma.$transaction(async (tx) => {
            const user = await tx.user.create({
                data: {
                    email: data.email,
                    passwordHash: hash,
                    role: 'SALES_EXECUTIVE',
                    phone: data.phone,
                }
            });

            const profile = await tx.salesExecutive.create({
                data: {
                    userId: user.id,
                    name: data.name
                }
            });

            return { user, profile };
        });
    }

    async findAll() {
        return this.prisma.salesExecutive.findMany({
            include: { user: true }
        });
    }

    // Sales Exec registers a new business on-site
    async registerTenant(salesId: string, data: { name: string; businessType: string; phone: string; planId: string }) {
        // 1. Create Tenant
        const tenant = await this.prisma.tenant.create({
            data: {
                name: data.name,
                businessType: data.businessType,
                phone: data.phone,
                businessConfig: {
                    "onboardingStatus": "PENDING_PAYMENT"
                }
            }
        });

        // 2. Record Activation
        await this.prisma.salesActivation.create({
            data: {
                salesId,
                tenantId: tenant.id,
                status: 'COMPLETED'
            }
        });

        // 3. Create Subscription Record (Pending Payment)
        const startDate = new Date();
        const endDate = new Date();
        endDate.setDate(startDate.getDate() + 30); // Default 30 days

        await this.prisma.subscription.create({
            data: {
                tenantId: tenant.id,
                planId: data.planId,
                status: 'ACTIVE', // Or PENDING based on flow
                startDate,
                endDate
            }
        });

        // 4. Create PENDING Commission (Activation Bonus)
        // Activation Bonus rule: e.g. 500 INR
        await this.prisma.commission.create({
            data: {
                salesId,
                tenantId: tenant.id,
                amount: 500.0,
                type: CommissionType.ACTIVATION,
                status: CommissionStatus.PENDING,
                description: `Activation bonus for ${data.name}`
            }
        });

        return tenant;
    }

    async getDashboard(salesId: string) {
        const profile = await this.prisma.salesExecutive.findUnique({
            where: { id: salesId },
            include: {
                activations: { include: { tenant: true } },
                commissions: true
            }
        });
        return profile;
    }
}
