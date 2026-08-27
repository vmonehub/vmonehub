const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const tn = await prisma.state.findFirst({ where: { name: 'Tamil Nadu' } });
  console.log('Tamil Nadu Type:', typeof tn.gstCode, tn.gstCode);
}
main().catch(console.log).finally(() => prisma.$disconnect());
