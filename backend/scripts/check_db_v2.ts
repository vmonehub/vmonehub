
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const setting = await prisma.platformSetting.findUnique({
    where: {
      scope_section: {
        scope: 'ADMIN',
        section: 'admin-controls',
      },
    },
  });
  console.log('admin-controls:', JSON.stringify(setting?.data, null, 2));

  // Also check for trial plans
  const trialPlans = await prisma.plan.findMany({
    where: { name: { equals: 'Trial', mode: 'insensitive' } }
  });
  console.log('Trial plans count:', trialPlans.length);
  if (trialPlans.length > 0) {
    console.log('Trial plans:', JSON.stringify(trialPlans.map(p => ({ id: p.id, name: p.name, config: p.config })), null, 2));
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
