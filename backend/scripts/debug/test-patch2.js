const { PrismaClient } = require('@prisma/client'); 
const prisma = new PrismaClient(); 

async function run() {
  const updated = await prisma.tenant.update({
    where: { id: "60407705-d2e4-4721-8cfe-7f03ec3f3cdb" },
    data: { state: "TAMIL NADU", stateCode: "33" }
  });
  console.log("Reverted tenant:", updated.state, updated.stateCode);
  await prisma.$disconnect();
}
run();
