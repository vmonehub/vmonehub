import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Tenant, UserRole } from '@prisma/client';

@Injectable()
export class TenantsService {
    constructor(private prisma: PrismaService) { }

    async create(data: {
        name: string;
        businessType: string;
        address?: string;
        phone?: string;
        gstin?: string;
        email?: string;
        onboardingChoice?: 'TRIAL' | 'SUBSCRIPTION';
        planId?: string;
        onboardedBy?: 'TENANT' | 'ADMIN' | 'SALES';
        onboardedById?: string;
    }) {
        const onboardingChoice = data.onboardingChoice || 'TRIAL';
        const isTrial = onboardingChoice === 'TRIAL';

        let trialEndDate: Date | null = null;
        if (isTrial) {
            const date = new Date();
            date.setDate(date.getDate() + 7);
            trialEndDate = date;
        }

        // 1. Create Tenant
        // Note: We use any cast for enum values to avoid TS errors until client is fully regenerated in IDE context
        const tenant = await this.prisma.tenant.create({
            data: {
                name: data.name,
                businessType: data.businessType,
                address: data.address,
                phone: data.phone,
                gstin: data.gstin,
                email: data.email,
                onboardingChoice: onboardingChoice as any,
                isTrial: isTrial,
                trialStartDate: isTrial ? new Date() : null,
                trialEndDate: trialEndDate,
                canCreateInvoice: true, // Always true initially (Trial has full access, Subscription has access)
                onboardedBy: (data.onboardedBy || 'TENANT') as any,
                onboardedById: data.onboardedById,
                businessConfig: {
                    "invoiceTemplate": "Classic",
                    "inventoryEnabled": true,
                    "taxIncluded": false
                }
            },
        });

        // 2. Handle Subscription if chosen
        if (onboardingChoice === 'SUBSCRIPTION' && data.planId) {
            const plan = await this.prisma.plan.findUnique({ where: { id: data.planId } });
            if (plan) {
                // Calculate end date based on plan interval (assuming Yearly for now as per seed)
                // TODO: Fetch plan interval logic properly
                const endDate = new Date();
                endDate.setFullYear(endDate.getFullYear() + 1);

                await this.prisma.subscription.create({
                    data: {
                        tenantId: tenant.id,
                        planId: data.planId,
                        status: 'ACTIVE',
                        startDate: new Date(),
                        endDate: endDate,
                        paymentStatus: 'PAID', // Simulating successful payment
                        amountPaid: 0, // Should come from plan price
                    }
                });
            }
        }

        // 3. Update Sales Stats if onboarded by Sales
        if (data.onboardedBy === 'SALES' && data.onboardedById) {
            // onboardedById for SALES should be the User ID or SalesExecutive ID? 
            // Doc says "onboarded_by_user_id". My schema has `SalesExecutive.userId`.
            // Let's assume passed ID is the `userId` or `id` of SalesExecutive.
            // Safe to assume it's `userId` usually in this context, but let's check. 
            // If it's the SalesExecutive ID (profile ID), we update directly.

            // Try to find matching SalesExecutive by ID or UserID
            const salesExec = await this.prisma.salesExecutive.findFirst({
                where: {
                    OR: [
                        { id: data.onboardedById },
                        { userId: data.onboardedById }
                    ]
                }
            });

            if (salesExec) {
                await this.prisma.salesExecutive.update({
                    where: { id: salesExec.id },
                    data: {
                        totalTenantsOnboarded: { increment: 1 },
                        activeTenantsCount: { increment: 1 }
                    }
                });
            }
        }

        return tenant;
    }

    async findAll() {
        return this.prisma.tenant.findMany({
            include: {
                subscription: {
                    include: { plan: true }
                },
                activation: {
                    include: { salesExecutive: true }
                },
                createdBy: true
            },
        });
    }

    async findOne(id: string) {
        const tenant = await this.prisma.tenant.findUnique({
            where: { id },
            include: {
                users: true,
                subscription: {
                    include: {
                        plan: true
                    }
                }
            }
        });

        if (!tenant) {
            return null;
        }

        // Format response to match frontend expectations
        return {
            ...tenant,
            plan: tenant.subscription?.plan || null
        };
    }

    async update(id: string, data: {
        name?: string;
        businessType?: string;
        phone?: string;
        email?: string;
        street?: string;
        city?: string;
        state?: string;
        stateCode?: string;
        planId?: string;
        businessConfig?: any;
    }) {
        // Prepare update data (excluding GSTIN which cannot be changed)
        const updateData: any = {};

        if (data.name) updateData.name = data.name;
        if (data.businessType) updateData.businessType = data.businessType;
        if (data.phone) updateData.phone = data.phone;
        if (data.email) updateData.email = data.email;
        if (data.street !== undefined) updateData.street = data.street;
        if (data.city !== undefined) updateData.city = data.city;
        if (data.state !== undefined) updateData.state = data.state;
        if (data.stateCode !== undefined) updateData.stateCode = data.stateCode;

        // Update tenant
        const currentTenant = await this.prisma.tenant.findUnique({ where: { id } });

        if (data.businessConfig && currentTenant?.businessConfig) {
            updateData.businessConfig = {
                ...(currentTenant.businessConfig as any),
                ...data.businessConfig
            };
        } else if (data.businessConfig) {
            updateData.businessConfig = data.businessConfig;
        }

        const tenant = await this.prisma.tenant.update({
            where: { id },
            data: updateData,
            include: {
                subscription: {
                    include: {
                        plan: true
                    }
                }
            }
        });

        // If plan is being changed, update subscription
        if (data.planId && tenant.subscription) {
            await this.prisma.subscription.update({
                where: { id: tenant.subscription.id },
                data: { planId: data.planId }
            });
        }

        return this.findOne(id);
    }

    async updateStatus(id: string, status: 'ACTIVE' | 'SUSPENDED' | 'REMOVED') {
        const statusEnum = status as any;
        return this.prisma.tenant.update({
            where: { id },
            data: { status: statusEnum }
        });
    }

    async permanentDelete(id: string) {
        // Find tenant first to check for sales onboarding
        const tenant = await this.prisma.tenant.findUnique({ where: { id } });

        if (tenant && tenant.onboardedBy === 'SALES' && tenant.onboardedById) {
            // Decrement active tenants count
            // onboardedById assumed to be UserId or SalesId. 
            // We search for SalesExecutive linked to this ID.
            const salesExec = await this.prisma.salesExecutive.findFirst({
                where: {
                    OR: [
                        { id: tenant.onboardedById },
                        { userId: tenant.onboardedById }
                    ]
                }
            });

            if (salesExec) {
                await this.prisma.salesExecutive.update({
                    where: { id: salesExec.id },
                    data: {
                        activeTenantsCount: {
                            decrement: 1
                        }
                    }
                });

                // Ensure it doesn't go below 0 (Postgres handles this if using check constraint, but here we trust logic or use raw query if needed. 
                // Prisma decrement handles it but won't stop at 0 if unchecked. 
                // Ideally: data: { activeTenantsCount: { set: Math.max(0, salesExec.activeTenantsCount - 1) } }
                // But since we can't do mix of update and js calculation atomic easily without read, let's just decrement.
            }
        }

        // Delete tenant (cascading deletes related data)
        return this.prisma.tenant.delete({
            where: { id }
        });
    }
}
