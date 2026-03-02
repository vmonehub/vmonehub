const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const latestState = await prisma.state.findFirst({
    orderBy: { updatedAt: 'desc' },
  });
  console.log('Latest state row:', latestState);

  const latestTenant = await prisma.tenant.findFirst({
    orderBy: { updatedAt: 'desc' },
    select: { id: true, name: true, state: true, stateCode: true },
  });
  console.log('Latest tenant state:', latestTenant);
}
main().catch(console.log).finally(() => prisma.$disconnect());
