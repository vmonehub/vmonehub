const { PrismaClient } = require('@prisma/client'); 
const prisma = new PrismaClient(); 

async function run() {
  const service = {
    prisma,
    async update(id, data) {
      const updateData = {};
      if (data.state !== undefined) updateData.state = data.state;
      if (data.stateCode !== undefined) updateData.stateCode = data.stateCode;
      return prisma.tenant.update({ where: { id }, data: updateData });
    }
  };
  
  const updated = await service.update("60407705-d2e4-4721-8cfe-7f03ec3f3cdb", {
    state: "Tamil Nadu",
    stateCode: "33"
  });
  console.log("Updated tenant:", updated.state, updated.stateCode);
  await prisma.$disconnect();
}
run();
