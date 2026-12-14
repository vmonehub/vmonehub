import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
import * as crypto from 'crypto';

async function main() {
  const tenantA = `tenant_${crypto.randomUUID()}`;
  
  // Create Tenant
  await prisma.tenant.create({
    data: { id: tenantA, name: 'Tenant A' }
  });
  
  // Create Custom Role with arbitrary string
  const customRoleId = `role_${crypto.randomUUID()}`;
  await prisma.taskCustomRole.create({
    data: {
      id: customRoleId,
      tenantId: tenantA,
      name: 'Hacker Role',
      permissions: ['SOME_ARBITRARY_ESCALATED_PERMISSION_STRING', 'PLATFORM_ADMIN'],
      updatedAt: new Date()
    }
  });
  
  // Verify what was stored
  const storedRole = await (prisma as any).taskCustomRole.findUnique({ where: { id: customRoleId } });
  console.log("Stored Custom Role:", storedRole);
}

main().catch(console.error).finally(() => prisma.$disconnect());
