const { PrismaClient } = require('./backend/node_modules/@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const states = await prisma.state.findMany();
  console.log("Total states in DB:", states.length);
}
main().catch(console.error).finally(() => prisma.$disconnect());
