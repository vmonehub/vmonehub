const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const tn = await prisma.state.findFirst({ where: { name: 'Tamil Nadu' } });
  console.log('Tamil Nadu Master Data:', tn);
  const t = await prisma.tenant.findUnique({ where: { id: "0494df3e-b755-46aa-ac84-5f532f170f2b" } });
  console.log('Sample Store tenant:', t?.state, t?.stateCode);
}
main().catch(console.log).finally(() => prisma.$disconnect());
