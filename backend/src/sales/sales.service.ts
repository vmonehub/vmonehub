import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CommissionType, CommissionStatus, UserRole, SalesStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PaymentService } from './payment.service';

@Injectable()
export class SalesService {
    constructor(
        private prisma: PrismaService,
        private paymentService: PaymentService
    ) { }

    // Used by Admin to creating a Sales Exec profile for a User
    // Used by Admin to creating a Sales Exec profile for a User
    async createProfile(userId: string) {
        return this.prisma.salesExecutive.create({
            data: { userId, name: "Sales Executive" },
        });
    }

    // Create User + Profile in one go
    async createExecutive(data: {
        name: string;
        email: string;
        phone: string;
        password: string;
        street?: string;
        location?: string;
        state?: string;
        pincode?: string;
        profileImage?: string;
    }) {
        // Check if email already exists
        const existingEmail = await this.prisma.user.findUnique({
            where: { email: data.email }
        });
        if (existingEmail) {
            throw new BadRequestException('Email already exists');
        }

        // Check if phone already exists
        const existingPhone = await this.prisma.user.findUnique({
            where: { phone: data.phone }
        });
        if (existingPhone) {
            throw new BadRequestException('Phone number already exists');
        }

        const hash = await bcrypt.hash(data.password, 10);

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
                    name: data.name,
                    email: data.email, // Synced
                    phone: data.phone, // Synced
                    street: data.street,
                    location: data.location,
                    state: data.state,
                    profileImage: data.profileImage,
                    status: 'ACTIVE' // Explicitly set active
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

    // Activate 7-Day Trial for a Tenant
    async activateTrial(tenantId: string) {
        const date = new Date();
        const endDate = new Date(date);
        endDate.setDate(date.getDate() + 7);

        return this.prisma.tenant.update({
            where: { id: tenantId },
            data: {
                isTrial: true,
                trialStartDate: date,
                trialEndDate: endDate,
                onboardingChoice: 'TRIAL',
                status: 'ACTIVE',
                canCreateInvoice: true
            }
        });
    }

    // Sales Exec registers a new business on-site
    // Sales Exec or Admin registers a new business on-site
    async registerTenant(salesId: string | null | undefined, data: {
        name: string;
        businessType: string;
        phone: string;
        planId: string;
        email: string;
        password?: string;
        region?: 'RURAL' | 'SEMI_URBAN' | 'URBAN';
        addOnIds?: string[];
        createdById?: string;
        // Address fields
        street?: string;
        city?: string;
        state?: string;
        stateCode?: string;
        gstin?: string;
    }) {
        // Validate GST state code if both GSTIN and state code are provided
        if (data.gstin && data.stateCode) {
            // Inline GST validation
            const gstin = data.gstin.trim();

            // GSTIN should be 15 characters
            if (gstin.length !== 15) {
                throw new BadRequestException('GSTIN must be 15 characters long');
            }

            // Extract first 2 digits from GSTIN
            const gstinStateCode = gstin.substring(0, 2);

            // Check if it matches the selected state's GST code
            if (gstinStateCode !== data.stateCode) {
                throw new BadRequestException(
                    `GSTIN state code (${gstinStateCode}) doesn't match selected state (${data.stateCode})`
                );
            }
        }

        // Check for existing user email/phone to prevent 500 errors
        if (data.email) {
            const existingEmail = await this.prisma.user.findUnique({
                where: { email: data.email }
            });
            if (existingEmail) {
                throw new BadRequestException(`Email '${data.email}' is already registered`);
            }
        }

        if (data.phone) {
            const existingPhone = await this.prisma.user.findUnique({
                where: { phone: data.phone }
            });
            if (existingPhone) {
                throw new BadRequestException(`Phone number '${data.phone}' is already registered`);
            }
        }

        const hash = data.password ? await bcrypt.hash(data.password, 10) : null;
        const region = data.region || 'RURAL'; // Default to Rural if not specified

        return this.prisma.$transaction(async (tx) => {
            // 0. Verify Pricing & Plan
            const pricing = await this.prisma.planPricing.findFirst({
                where: { planId: data.planId, region: region as any }
            });
            if (!pricing) throw new NotFoundException('Pricing not found');

            // Calculate total for Admin Payment Confirmation
            let totalAmount = Number(pricing.price);
            if (data.addOnIds && data.addOnIds.length > 0) {
                const addOns = await this.prisma.addOn.findMany({ where: { id: { in: data.addOnIds } } });
                totalAmount += addOns.reduce((sum, a) => sum + Number(a.price), 0);
            }
            // Add GST if needed (simplified calculation here, ideally reuse calculatePricing logic but we are inside transaction block possibility)
            // Assuming simplified for "Money Flow" tracking: Record what they successfully paid.

            const isAdminOnboarding = !salesId;

            // 1. Create Tenant
            const tenant = await tx.tenant.create({
                data: {
                    name: data.name,
                    businessType: data.businessType,
                    phone: data.phone,
                    street: data.street,
                    city: data.city,
                    state: data.state,
                    stateCode: data.stateCode,
                    gstin: data.gstin,
                    email: data.email,
                    createdById: data.createdById,
                    onboardedBy: isAdminOnboarding ? 'ADMIN' : (salesId ? 'SALES' : 'TENANT'),
                    status: 'ACTIVE', // Admin created = Active usually
                    onboardingChoice: 'SUBSCRIPTION',
                    isTrial: false, // Paid immediately
                    businessConfig: {
                        "onboardingStatus": "COMPLETED"
                    }
                }
            });

            // 1.1 Create Tenant Admin User ... (unchanged logic below)
            if (data.email && hash) {
                await tx.user.create({
                    data: {
                        email: data.email,
                        passwordHash: hash,
                        role: UserRole.TENANT_ADMIN,
                        phone: data.phone,
                        tenantId: tenant.id,
                        createdById: data.createdById
                    }
                });
            }

            // 2. Record Activation ... (unchanged)
            if (salesId) {
                await tx.salesActivation.create({
                    data: { salesId, tenantId: tenant.id, status: 'COMPLETED' }
                });
            }

            // 3. Create Subscription Record
            const startDate = new Date();
            const endDate = new Date();
            endDate.setDate(startDate.getDate() + 365);

            const subscription = await tx.subscription.create({
                data: {
                    tenantId: tenant.id,
                    planId: data.planId,
                    region: region as any,
                    status: 'ACTIVE',
                    startDate,
                    endDate,
                    // Payment Flow Tracking for Admin
                    paymentStatus: isAdminOnboarding ? 'PAID' : 'PENDING',
                    amountPaid: isAdminOnboarding ? totalAmount : 0,
                    paymentMethod: isAdminOnboarding ? 'ADMIN_MANUAL' : null,
                    autoRenew: false
                }
            });

            // 3.1 Link Add-ons
            if (data.addOnIds && data.addOnIds.length > 0) {
                const addOns = await tx.addOn.findMany({
                    where: { id: { in: data.addOnIds } }
                });

                for (const addon of addOns) {
                    await tx.subscriptionAddOn.create({
                        data: {
                            subscriptionId: subscription.id,
                            addOnId: addon.id,
                            priceAtSubscription: addon.price
                        }
                    });
                }
            }

            // 4. Create PENDING Commission (Only if Sales Exec involved)
            if (salesId) {
                const rule = await tx.commissionRule.findUnique({
                    where: { region_action: { region: region as any, action: 'ACTIVATION' } }
                });
                const commissionAmount = rule ? Number(rule.amount) : 0;

                await tx.commission.create({
                    data: {
                        salesId,
                        tenantId: tenant.id,
                        amount: commissionAmount,
                        type: CommissionType.ACTIVATION,
                        status: CommissionStatus.PENDING,
                        description: `Activation bonus (${region}) for ${data.name}`
                    }
                });
            }

            return tenant;
        });
    }

    async getDashboard(idOrUserId: string) {
        console.log(`Getting dashboard for: ${idOrUserId}`);

        // Try finding by ID (SalesExecutive PK) first (Admin View)
        let profile = await this.prisma.salesExecutive.findUnique({
            where: { id: idOrUserId },
            include: {
                activations: { include: { tenant: true } },
                commissions: true
            }
        });

        // If not found, try by User ID (Sales App View)
        if (!profile) {
            profile = await this.prisma.salesExecutive.findUnique({
                where: { userId: idOrUserId },
                include: {
                    activations: { include: { tenant: true } },
                    commissions: true
                }
            });
        }

        if (!profile) {
            throw new NotFoundException(`Sales Executive not found for id: ${idOrUserId}`);
        }

        return profile;
    }

    async getAllCommissions() {
        return this.prisma.commission.findMany({
            include: { salesExecutive: true },
            orderBy: { createdAt: 'desc' }
        });
    }

    async calculatePricing(data: {
        planId: string;
        region: 'RURAL' | 'SEMI_URBAN' | 'URBAN';
        addOnIds?: string[];
        hasGST: boolean;
        gstInclusive?: boolean; // New parameter
    }) {
        const GST_RATE = 0.18; // 18%

        // Get plan pricing for region
        const planPricing = await this.prisma.planPricing.findFirst({
            where: {
                planId: data.planId,
                region: data.region
            },
            include: {
                plan: true
            }
        });

        if (!planPricing) {
            throw new NotFoundException(`Plan pricing not found for region ${data.region}`);
        }

        let basePrice = Number(planPricing.price);
        let addOnsTotal = 0;
        const addOnsDetails: Array<{ id: string; name: string; price: number }> = [];

        // Calculate add-ons
        if (data.addOnIds && data.addOnIds.length > 0) {
            const addOns = await this.prisma.addOn.findMany({
                where: { id: { in: data.addOnIds } }
            });

            for (const addon of addOns) {
                const price = Number(addon.price);
                addOnsTotal += price;
                addOnsDetails.push({
                    id: addon.id,
                    name: addon.name,
                    price: price
                });
            }
        }

        // Calculate pricing based on GST mode
        const gstInclusive = data.gstInclusive || false;
        let subtotal: number;
        let gst: number;
        let total: number;
        let baseWithoutGst: number;
        let addOnsWithoutGst: number;

        if (gstInclusive && data.hasGST) {
            // Prices include GST - need to extract GST amount
            total = basePrice + addOnsTotal;
            subtotal = total / (1 + GST_RATE); // Remove GST to get base
            gst = total - subtotal;
            baseWithoutGst = basePrice / (1 + GST_RATE);
            addOnsWithoutGst = addOnsTotal / (1 + GST_RATE);
        } else {
            // Prices exclude GST - add GST on top
            subtotal = basePrice + addOnsTotal;
            gst = data.hasGST ? subtotal * GST_RATE : 0;
            total = subtotal + gst;
            baseWithoutGst = basePrice;
            addOnsWithoutGst = addOnsTotal;
        }

        return {
            plan: {
                id: planPricing.plan.id,
                name: planPricing.plan.name,
                price: basePrice,
                priceWithoutGst: baseWithoutGst
            },
            addOns: addOnsDetails,
            region: data.region,
            basePrice,
            addOnsTotal,
            subtotal,
            gst,
            total,
            gstRate: data.hasGST ? GST_RATE * 100 : 0,
            gstInclusive,
            hasGST: data.hasGST
        };
    }

    async generateQuotation(data: {
        businessName: string;
        contactPerson: string;
        email: string;
        phone: string;
        address?: string;
        gstin?: string;
        planId: string;
        region: 'RURAL' | 'SEMI_URBAN' | 'URBAN';
        addOnIds?: string[];
        hasGST: boolean;
        gstInclusive?: boolean;
    }) {
        // Calculate pricing
        const pricing = await this.calculatePricing({
            planId: data.planId,
            region: data.region,
            addOnIds: data.addOnIds,
            hasGST: data.hasGST,
            gstInclusive: data.gstInclusive
        });

        // Generate quotation number
        const quotationNumber = `QT-${Date.now()}`;
        const quotationDate = new Date().toISOString();

        return {
            quotationNumber,
            quotationDate,
            businessDetails: {
                name: data.businessName,
                contactPerson: data.contactPerson,
                email: data.email,
                phone: data.phone,
                address: data.address,
                gstin: data.gstin
            },
            pricing,
            validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString() // 30 days
        };
    }

    async getTenantsBySales(salesId: string) {
        const activations = await this.prisma.salesActivation.findMany({
            where: { salesId },
            include: {
                tenant: {
                    include: {
                        subscription: {
                            include: {
                                plan: true
                            }
                        },
                        users: {
                            where: { role: 'TENANT_ADMIN' },
                            take: 1
                        }
                    }
                }
            },
            orderBy: { activatedAt: 'desc' }
        });

        return activations.map(activation => ({
            id: activation.tenant.id,
            name: activation.tenant.name,
            businessType: activation.tenant.businessType,
            phone: activation.tenant.phone,
            plan: activation.tenant.subscription?.plan.name || 'N/A',
            status: activation.tenant.subscription?.status || 'INACTIVE',
            onboardedAt: activation.activatedAt,
            adminEmail: activation.tenant.users[0]?.email || 'N/A'
        }));
    }

    // ============================================
    // Payment Methods (delegate to PaymentService)
    // ============================================

    async createPaymentRequest(data: any) {
        return this.paymentService.createPaymentRequest(data);
    }

    async getPaymentRequest(id: string) {
        return this.paymentService.getPaymentRequest(id);
    }

    async getPaymentByQuotation(quotationNumber: string) {
        return this.paymentService.getPaymentByQuotation(quotationNumber);
    }

    async markPaymentAsPaid(id: string, transactionId?: string) {
        return this.paymentService.markAsPaid(id, transactionId);
    }

    async verifyPayment(id: string, verifiedBy: string, paymentMethod?: string) {
        return this.paymentService.verifyPayment(id, verifiedBy, paymentMethod);
    }

    async getPendingPayments() {
        return this.paymentService.getPendingPayments();
    }

    // ========================================
    // Sales Executive Status Management
    // ========================================

    /**
     * Update sales executive status
     */
    async updateSalesStatus(
        salesId: string,
        status: SalesStatus,
        adminId: string,
        reason?: string
    ) {
        if (status === SalesStatus.REMOVED) {
            return this.removeSalesExecutive(salesId, adminId, reason);
        }

        return this.prisma.salesExecutive.update({
            where: { id: salesId },
            data: {
                status,
                inactivatedAt: status === SalesStatus.INACTIVE ? new Date() : null,
                inactivatedBy: status === SalesStatus.INACTIVE ? adminId : null,
                inactiveReason: reason
            },
            include: {
                user: {
                    select: {
                        email: true,
                        phone: true
                    }
                }
            }
        });
    }

    /**
     * Remove and archive sales executive
     */
    async removeSalesExecutive(
        salesId: string,
        adminId: string,
        reason?: string
    ) {
        const sales = await this.prisma.salesExecutive.findUnique({
            where: { id: salesId },
            include: {
                user: true, // Includes passwordHash
                activations: true,
                commissions: true,
                payouts: true
            }
        });

        if (!sales) {
            throw new NotFoundException('Sales executive not found');
        }

        // Calculate total commissions
        const totalCommissions = sales.commissions.reduce(
            (sum, c) => sum + Number(c.amount),
            0
        );

        // Delete profile image file if exists
        if (sales.profileImage) {
            try {
                const fs = require('fs');
                const path = require('path');
                const filePath = path.join(process.cwd(), sales.profileImage);
                if (fs.existsSync(filePath)) {
                    fs.unlinkSync(filePath);
                    console.log(`✅ Deleted profile image: ${filePath}`);
                }
            } catch (error) {
                console.error('❌ Failed to delete profile image:', error);
                // Continue with removal even if file deletion fails
            }
        }

        // Archive to RemovedSalesExecutive
        await this.prisma.removedSalesExecutive.create({
            data: {
                originalId: sales.id,
                userId: sales.userId,
                name: sales.name,
                email: sales.user.email,
                phone: sales.user.phone,
                passwordHash: sales.user.passwordHash, // Backup hash

                totalEarnings: sales.totalEarnings,
                pendingPayout: sales.pendingPayout,
                totalActivations: sales.activations.length,
                totalCommissions,
                removedBy: adminId,
                removalReason: reason,
                activationsData: sales.activations as any, // Cast to any for JSON if strict
                commissionsData: sales.commissions as any,
                payoutsData: sales.payouts as any
            }
        });

        // Mark as REMOVED (don't delete)
        return this.prisma.salesExecutive.update({
            where: { id: salesId },
            data: {
                status: SalesStatus.REMOVED,
                inactivatedAt: new Date(),
                inactivatedBy: adminId,
                inactiveReason: reason
            }
        });
    }

    /**
     * Get all removed sales executives
     */
    async getRemovedExecutives() {
        return this.prisma.removedSalesExecutive.findMany({
            orderBy: { removedAt: 'desc' }
        });
    }

    /**
     * Get removed executive details
     */
    async getRemovedExecutiveDetails(id: string) {
        return this.prisma.removedSalesExecutive.findUnique({
            where: { id }
        });
    }

    // ========================================
    // States and Cities
    // ========================================

    /**
     * Get all Indian states with GST codes from database
     */
    async getAllStates() {
        return this.prisma.state.findMany({
            select: {
                id: true,
                name: true,
                code: true,
                gstCode: true
            },
            orderBy: {
                name: 'asc'
            }
        });
    }

    /**
     * Get cities by state GST code from database
     */
    async getCitiesByState(stateCode: string) {
        const state = await this.prisma.state.findUnique({
            where: { gstCode: stateCode },
            include: {
                cities: {
                    select: {
                        id: true,
                        name: true,
                        regionType: true  // Include regionType for auto-detection
                    },
                    orderBy: {
                        name: 'asc'
                    }
                }
            }
        });

        if (!state) {
            throw new NotFoundException(`State with GST code ${stateCode} not found`);
        }

        return {
            stateCode: state.gstCode,
            stateName: state.name,
            cities: state.cities  // Return full city objects with regionType
        };
    }
}
