const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const t = await prisma.tenant.findFirst({
    include: { businessConfig: false }
  });
  console.log("Database fetch First Tenant:", { name: t.name, state: t.state, stateCode: t.stateCode });
}
main().catch(console.error).finally(() => prisma.$disconnect());
