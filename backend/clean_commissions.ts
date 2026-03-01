import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function clean() {
  const commissions = await prisma.commission.findMany();
  for (const c of commissions) {
    if (c.description) {
      let newDesc = c.description;
      // Replace " | Approved by [uuid]" with " | Approved"
      // Note the uuid might be followed by ": reason"
      newDesc = newDesc.replace(/ \| Approved by [a-f0-9\-]+(:?)/gi, ' | Approved$1');
      newDesc = newDesc.replace(/ \| Rejected by [a-f0-9\-]+(:?)/gi, ' | Rejected$1');
      // Replace " | Paid by [uuid]" with " | Paid"
      newDesc = newDesc.replace(/ \| Paid by [a-f0-9\-]+/gi, ' | Paid');
      
      if (newDesc !== c.description) {
        await prisma.commission.update({
          where: { id: c.id },
          data: { description: newDesc }
        });
        console.log(`Updated commission ${c.id}`);
      }
    }
  }
  console.log('Cleanup complete.');
}
clean().finally(() => prisma.$disconnect());
