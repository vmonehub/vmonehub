import { PrismaClient, TenantStatus } from '@prisma/client';

const prisma = new PrismaClient();

function parseCsv(value: string | undefined) {
  return String(value || '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
}

async function main() {
  const tenantNames = parseCsv(process.env.CLEANUP_TENANT_NAMES);
  const tenantEmails = parseCsv(process.env.CLEANUP_TENANT_EMAILS);
  const clearNotifications = process.env.CLEANUP_NOTIFICATIONS !== 'false';

  if (clearNotifications) {
    const removed = await prisma.appNotification.deleteMany({});
    console.log(`✓ Cleared app notifications: ${removed.count}`);
  }

  if (tenantNames.length > 0 || tenantEmails.length > 0) {
    const nameFilters = tenantNames.map((name) => ({
      name: { equals: name, mode: 'insensitive' as const },
    }));
    const emailFilters = tenantEmails.map((email) => ({
      email: { equals: email, mode: 'insensitive' as const },
    }));

    const where = {
      OR: [...nameFilters, ...emailFilters],
    };

    const affected = await prisma.tenant.updateMany({
      where,
      data: {
        status: TenantStatus.REMOVED,
      },
    });
    console.log(`✓ Marked tenants as REMOVED: ${affected.count}`);
  }

  if (!clearNotifications && tenantNames.length === 0 && tenantEmails.length === 0) {
    console.log(
      'No cleanup actions requested. Set CLEANUP_NOTIFICATIONS and/or CLEANUP_TENANT_NAMES/CLEANUP_TENANT_EMAILS.',
    );
  }
}

main()
  .catch((error) => {
    console.error('Cleanup failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
