const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const tenants = await prisma.tenant.findMany({ select: { name: true, state: true, stateCode: true } });
  console.log('Tenants in DB:');
  console.log(JSON.stringify(tenants, null, 2));
}
main().catch(console.error).finally(() => prisma.$disconnect());
