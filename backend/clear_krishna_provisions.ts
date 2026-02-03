import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function clearKrishnaProvisions() {
    console.log('🔍 Searching for Krishna Provisions tenant...');

    // Find the tenant by name (case-insensitive search)
    const tenant = await prisma.tenant.findFirst({
        where: {
            name: {
                contains: 'Krishna Provisions',
                mode: 'insensitive'
            }
        },
        include: {
            users: true,
            subscription: true,
            activation: true,
            customers: true,
            items: true,
            invoices: {
                include: {
                    items: true,
                    payments: true
                }
            }
        }
    });

    if (!tenant) {
        console.log('❌ No tenant found with name containing "Krishna Provisions"');
        return;
    }

    console.log(`✅ Found tenant: ${tenant.name} (ID: ${tenant.id})`);
    console.log(`   - Users: ${tenant.users.length}`);
    console.log(`   - Customers: ${tenant.customers.length}`);
    console.log(`   - Items: ${tenant.items.length}`);
    console.log(`   - Invoices: ${tenant.invoices.length}`);

    console.log('\n🗑️  Starting deletion process...\n');

    // Delete in proper order to respect foreign key constraints

    // 1. Delete invoice-related data
    for (const invoice of tenant.invoices) {
        console.log(`   Deleting invoice items for invoice ${invoice.number}...`);
        await prisma.invoiceItem.deleteMany({
            where: { invoiceId: invoice.id }
        });

        console.log(`   Deleting payments for invoice ${invoice.number}...`);
        await prisma.payment.deleteMany({
            where: { invoiceId: invoice.id }
        });
    }

    console.log(`   Deleting ${tenant.invoices.length} invoices...`);
    await prisma.invoice.deleteMany({
        where: { tenantId: tenant.id }
    });

    // 2. Delete customers
    console.log(`   Deleting ${tenant.customers.length} customers...`);
    await prisma.customer.deleteMany({
        where: { tenantId: tenant.id }
    });

    // 3. Delete items
    console.log(`   Deleting ${tenant.items.length} items...`);
    await prisma.item.deleteMany({
        where: { tenantId: tenant.id }
    });

    // 4. Delete subscription add-ons if subscription exists
    if (tenant.subscription) {
        console.log(`   Deleting subscription add-ons...`);
        await prisma.subscriptionAddOn.deleteMany({
            where: { subscriptionId: tenant.subscription.id }
        });

        console.log(`   Deleting subscription...`);
        await prisma.subscription.delete({
            where: { id: tenant.subscription.id }
        });
    }

    // 5. Delete sales activation if exists
    if (tenant.activation) {
        console.log(`   Deleting sales activation...`);
        await prisma.salesActivation.delete({
            where: { id: tenant.activation.id }
        });
    }

    // 6. Delete commissions related to this tenant
    const commissions = await prisma.commission.findMany({
        where: { tenantId: tenant.id }
    });
    if (commissions.length > 0) {
        console.log(`   Deleting ${commissions.length} commissions...`);
        await prisma.commission.deleteMany({
            where: { tenantId: tenant.id }
        });
    }

    // 7. Delete audit logs for tenant users
    for (const user of tenant.users) {
        console.log(`   Deleting audit logs for user ${user.email}...`);
        await prisma.auditLog.deleteMany({
            where: { userId: user.id }
        });
    }

    // 8. Delete users
    console.log(`   Deleting ${tenant.users.length} users...`);
    await prisma.user.deleteMany({
        where: { tenantId: tenant.id }
    });

    // 9. Finally, delete the tenant
    console.log(`   Deleting tenant ${tenant.name}...`);
    await prisma.tenant.delete({
        where: { id: tenant.id }
    });

    console.log('\n✅ Successfully deleted Krishna Provisions and all related records!');
}

clearKrishnaProvisions()
    .catch((e) => {
        console.error('❌ Error:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
