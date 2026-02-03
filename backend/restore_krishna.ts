import { PrismaClient, RegionType, AddOnType, TenantStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
    console.log('🔄 Restoring Data...');

    // 1. Restore Admin & Sales (if missing)
    console.log('Checking Super Admin & Sales Executive...');

    // Admin
    const adminEmail = 'admin@vmark.in';
    const adminHash = await bcrypt.hash('admin123', 10);
    await prisma.user.upsert({
        where: { email: adminEmail },
        update: {},
        create: {
            email: adminEmail,
            passwordHash: adminHash,
            role: 'SUPER_ADMIN',
            phone: '9999999999'
        }
    });

    // Sales
    const salesEmail = 'sales@vmark.in';
    const salesHash = await bcrypt.hash('sales123', 10);
    const salesUser = await prisma.user.upsert({
        where: { email: salesEmail },
        update: {},
        create: {
            email: salesEmail,
            passwordHash: salesHash,
            role: 'SALES_EXECUTIVE',
            phone: '8888888888'
        }
    });

    if (salesUser) {
        await prisma.salesExecutive.upsert({
            where: { userId: salesUser.id },
            update: {},
            create: {
                userId: salesUser.id,
                name: 'Balamurugan Sales',
                status: 'ACTIVE'
            }
        });
    }

    // 2. Restore Krishna Provisions (Tenant)
    console.log('Restoring Krishna Provisions Tenant...');

    // Find Plan (Standard)
    const plan = await prisma.plan.findFirst({ where: { name: 'Standard' } });
    if (!plan) {
        console.error('❌ Standard Plan not found. Please run "npx prisma db seed" first.');
        return;
    }

    const tenantEmail = 'krishna@vmark.in';
    const tenantHash = await bcrypt.hash('krishna123', 10);

    // Create/Upsert Tenant
    // Note: We can't easily upsert tenant by name, so we check if email user exists, or just create if missing.
    // Let's try to find user first.
    let tenantUser = await prisma.user.findUnique({ where: { email: tenantEmail } });
    let tenantId = tenantUser?.tenantId;

    if (!tenantId) {
        // Create new Tenant
        const newTenant = await prisma.tenant.create({
            data: {
                name: 'Krishna Provisions',
                businessType: 'RETAIL',
                email: 'info@krishnaprovisions.com',
                phone: '9876543210',
                address: '123, Market Street',
                city: 'Chennai',
                state: 'Tamil Nadu',
                stateCode: '33',
                gstin: '33ABCDE1234F1Z5',
                status: TenantStatus.ACTIVE, // Ensure new status is set
                businessConfig: {
                    inventoryEnabled: true,
                    taxIncluded: false,
                    lowStockThreshold: 10
                }
            }
        });
        tenantId = newTenant.id;
        console.log(`Created Tenant: ${newTenant.name}`);

        // Create Subscription
        await prisma.subscription.create({
            data: {
                tenantId: newTenant.id,
                planId: plan.id,
                status: 'ACTIVE',
                startDate: new Date(),
                endDate: new Date(new Date().setFullYear(new Date().getFullYear() + 1)),
                region: RegionType.SEMI_URBAN
            }
        });

        // Create Tenant Admin User
        await prisma.user.create({
            data: {
                email: tenantEmail,
                passwordHash: tenantHash,
                role: 'TENANT_ADMIN',
                phone: '9876543210',
                tenantId: newTenant.id
            }
        });
        console.log(`Created Tenant User: ${tenantEmail} / krishna123`);

        // Connect Sales Activation (optional but good for tracking)
        if (salesUser) {
            const salesProfile = await prisma.salesExecutive.findUnique({ where: { userId: salesUser.id } });
            if (salesProfile) {
                await prisma.salesActivation.create({
                    data: {
                        salesId: salesProfile.id,
                        tenantId: newTenant.id,
                        status: 'COMPLETED'
                    }
                });
            }
        }
    } else {
        console.log('Krishna Provisions already exists.');
        // Update status just in case
        await prisma.tenant.update({
            where: { id: tenantId },
            data: { status: TenantStatus.ACTIVE }
        });
    }

    console.log('\n✅ Restore Completed!');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
