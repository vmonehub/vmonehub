const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('Fetching all states from master table...');
  const states = await prisma.state.findMany();
  const stateMap = new Map();
  // Map normalized lowercase state names to their GST code
  states.forEach(s => {
    stateMap.set(s.name.toLowerCase().trim(), s.gstCode);
  });

  console.log('Fetching all tenants...');
  const tenants = await prisma.tenant.findMany({
    where: {
      OR: [
        { stateCode: null },
        { stateCode: '' }
      ],
      state: { not: null, not: '' }
    }
  });

  console.log(`Found ${tenants.length} tenants missing stateCode but having a state name.`);

  let updatedCount = 0;
  for (const t of tenants) {
    if (!t.state) continue;
    const normalizedState = t.state.toLowerCase().trim();
    const matchCode = stateMap.get(normalizedState);
    if (matchCode) {
      await prisma.tenant.update({
        where: { id: t.id },
        data: { stateCode: matchCode }
      });
      updatedCount++;
      console.log(`Updated Tenant "${t.name}" (${t.state}) -> State Code: ${matchCode}`);
    } else {
      console.log(`Could not find a matching state code for Tenant "${t.name}" state "${t.state}"`);
    }
  }

  console.log(`Successfully backfilled ${updatedCount} out of ${tenants.length} tenants.`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
