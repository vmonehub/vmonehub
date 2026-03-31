
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const setting = await prisma.platformSetting.findFirst({
    where: {
      scope: 'ADMIN',
      section: 'SYSTEM_FLAGS',
    },
  });
  console.log('SYSTEM_FLAGS:', JSON.stringify(setting?.data, null, 2));

  // Also check if we have any tenants
  const tenantCount = await prisma.tenant.count();
  console.log('Tenant count:', tenantCount);

  // Check for users
  const userCount = await prisma.user.count();
  console.log('User count:', userCount);

  if (userCount > 0) {
    const users = await prisma.user.findMany({
      take: 5,
      select: { email: true, role: true, tenantId: true }
    });
    console.log('Sample users:', JSON.stringify(users, null, 2));
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
