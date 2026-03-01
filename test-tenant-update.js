const { PrismaClient } = require('./backend/node_modules/@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const t = await prisma.tenant.findFirst();
  if(!t) return console.log("No tenant");
  console.log("Tenant before:", t.id, t.state, t.stateCode);
  
  const updated = await prisma.tenant.update({
    where: { id: t.id },
    data: { state: "Tamil Nadu", stateCode: "33" }
  });
  console.log("Tenant after:", updated.state, updated.stateCode);
}
main().catch(console.error).finally(() => prisma.$disconnect());
