import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function cleanupDatabase() {
    try {
        console.log('🧹 Starting database cleanup...\n');

        // Delete in correct order to respect foreign key constraints

        // 1. Delete PaymentRequests (references SalesExecutive)
        const deletedPayments = await prisma.paymentRequest.deleteMany({});
        console.log(`✓ Deleted ${deletedPayments.count} payment requests`);

        // 2. Delete Commissions (references SalesExecutive)
        const deletedCommissions = await prisma.commission.deleteMany({});
        console.log(`✓ Deleted ${deletedCommissions.count} commissions`);

        // 3. Delete Payouts (references SalesExecutive)
        const deletedPayouts = await prisma.payout.deleteMany({});
        console.log(`✓ Deleted ${deletedPayouts.count} payouts`);

        // 4. Delete SalesActivations (references both SalesExecutive and Tenant)
        const deletedActivations = await prisma.salesActivation.deleteMany({});
        console.log(`✓ Deleted ${deletedActivations.count} sales activations`);

        // 5. Delete Invoices (references Tenant)
        const deletedInvoices = await prisma.invoice.deleteMany({});
        console.log(`✓ Deleted ${deletedInvoices.count} invoices`);

        // 6. Delete Customers (references Tenant)
        const deletedCustomers = await prisma.customer.deleteMany({});
        console.log(`✓ Deleted ${deletedCustomers.count} customers`);

        // 7. Delete Items (references Tenant)
        const deletedItems = await prisma.item.deleteMany({});
        console.log(`✓ Deleted ${deletedItems.count} items`);

        // 8. Delete SubscriptionAddOns (references Subscription)
        const deletedSubAddOns = await prisma.subscriptionAddOn.deleteMany({});
        console.log(`✓ Deleted ${deletedSubAddOns.count} subscription add-ons`);

        // 9. Delete Subscriptions (references Tenant)
        const deletedSubscriptions = await prisma.subscription.deleteMany({});
        console.log(`✓ Deleted ${deletedSubscriptions.count} subscriptions`);

        // 10. Delete Tenants
        const deletedTenants = await prisma.tenant.deleteMany({});
        console.log(`✓ Deleted ${deletedTenants.count} tenants`);

        // 11. Delete SalesExecutive profiles
        const deletedSalesProfiles = await prisma.salesExecutive.deleteMany({});
        console.log(`✓ Deleted ${deletedSalesProfiles.count} sales executive profiles`);

        // 12. Delete Users (except SUPER_ADMIN)
        const deletedUsers = await prisma.user.deleteMany({
            where: {
                role: {
                    not: 'SUPER_ADMIN'
                }
            }
        });
        console.log(`✓ Deleted ${deletedUsers.count} users (kept SUPER_ADMIN)`);

        // 13. Delete AuditLogs
        const deletedAuditLogs = await prisma.auditLog.deleteMany({});
        console.log(`✓ Deleted ${deletedAuditLogs.count} audit logs`);

        // 14. Delete App Notifications
        const deletedNotifications = await prisma.appNotification.deleteMany({});
        console.log(`✓ Deleted ${deletedNotifications.count} app notifications`);

        console.log('\n✅ Database cleanup completed successfully!');
        console.log('\n📊 Remaining data:');

        const remainingUsers = await prisma.user.findMany({
            select: {
                email: true,
                role: true
            }
        });
        console.log('Users:', JSON.stringify(remainingUsers, null, 2));

    } catch (error) {
        console.error('❌ Error during cleanup:', error);
        throw error;
    } finally {
        await prisma.$disconnect();
    }
}

cleanupDatabase()
    .then(() => {
        console.log('\n✨ Done!');
        process.exit(0);
    })
    .catch((error) => {
        console.error('Fatal error:', error);
        process.exit(1);
    });
