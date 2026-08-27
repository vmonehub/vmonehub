const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const tenantId = '7c904c06-54e8-4a16-82e3-d03ead5ff78a';
  
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    include: { subscription: true }
  });
  
  if (!tenant) {
    console.log('Tenant not found');
    return;
  }
  
  console.log('Current Tenant:', JSON.stringify(tenant, null, 2));
  
  // Update Tenant
  await prisma.tenant.update({
    where: { id: tenantId },
    data: { productCode: 'VMTASKX' }
  });
  
  // Update Subscription
  if (tenant.subscription) {
     await prisma.subscription.update({
       where: { id: tenant.subscription.id },
       data: { productCode: 'VMTASKX' }
     });
  }
  
  console.log('Successfully updated productCode to VMTASKX');
}

main()
  .catch(e => console.error(e))
  .finally(() => prisma.$disconnect());
