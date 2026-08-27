import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function listAllTenants() {
    console.log('📋 Listing all tenants in the database...\n');

    const tenants = await prisma.tenant.findMany({
        include: {
            users: true,
            subscription: {
                include: {
                    plan: true
                }
            },
            activation: {
                include: {
                    salesExecutive: {
                        include: {
                            user: true
                        }
                    }
                }
            },
            _count: {
                select: {
                    customers: true,
                    items: true,
                    invoices: true
                }
            }
        }
    });

    if (tenants.length === 0) {
        console.log('❌ No tenants found in the database.');
        return;
    }

    console.log(`✅ Found ${tenants.length} tenant(s):\n`);

    tenants.forEach((tenant, index) => {
        console.log(`${index + 1}. ${tenant.name}`);
        console.log(`   ID: ${tenant.id}`);
        console.log(`   Business Type: ${tenant.businessType || 'N/A'}`);
        console.log(`   Phone: ${tenant.phone || 'N/A'}`);
        console.log(`   GSTIN: ${tenant.gstin || 'N/A'}`);
        console.log(`   Users: ${tenant.users.length}`);
        console.log(`   Customers: ${tenant._count.customers}`);
        console.log(`   Items: ${tenant._count.items}`);
        console.log(`   Invoices: ${tenant._count.invoices}`);

        if (tenant.subscription) {
            console.log(`   Subscription: ${tenant.subscription.plan.name} (${tenant.subscription.status})`);
        } else {
            console.log(`   Subscription: None`);
        }

        if (tenant.activation) {
            console.log(`   Activated by: ${tenant.activation.salesExecutive.name}`);
        }

        console.log(`   Created: ${tenant.createdAt.toLocaleString()}`);
        console.log('');
    });
}

listAllTenants()
    .catch((e) => {
        console.error('❌ Error:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
