
import { PrismaClient, UserRole, TenantStatus, SubscriptionStatus, PaymentStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const email = 'audit_admin@vmbillx.com';
  const password = 'Password@123';
  const hashedPassword = await bcrypt.hash(password, 10);

  // 1. Check if user already exists
  const existingUser = await prisma.user.findUnique({
    where: { email }
  });

  if (existingUser) {
    console.log('Audit user already exists. Updating password...');
    await prisma.user.update({
      where: { id: existingUser.id },
      data: { passwordHash: hashedPassword }
    });
    console.log('Password updated.');
    return;
  }

  // 2. Create Audit Tenant
  const tenant = await prisma.tenant.create({
    data: {
      name: 'Audit Store',
      businessType: 'RETAIL',
      phone: '9876543210',
      email: email,
      status: TenantStatus.ACTIVE,
      onboardingChoice: 'TRIAL',
      isTrial: true,
      trialStartDate: new Date(),
      trialEndDate: new Date(new Date().setDate(new Date().getDate() + 30)),
      businessConfig: {
        onboardingStatus: 'COMPLETED',
        selectedPlanName: 'Audit Plan',
        inventoryCostingMethod: 'MOVING_AVERAGE',
        gstRates: [0, 5, 12, 18, 28],
        defaultGstRate: 18,
      }
    }
  });

  console.log('Created Tenant:', tenant.id);

  // 3. Create Main Branch
  const branch = await prisma.branch.create({
    data: {
      tenantId: tenant.id,
      name: 'Main Branch',
      isMain: true,
      code: 'MAIN'
    }
  });

  console.log('Created Branch:', branch.id);

  // 4. Create Admin User
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: hashedPassword,
      role: UserRole.TENANT_ADMIN,
      tenantId: tenant.id,
      phone: '9876543210',
      branchId: branch.id
    }
  });

  console.log('Created Admin User:', user.id);

  // 5. Create Subscription
  await prisma.subscription.create({
    data: {
      tenantId: tenant.id,
      planId: '2dce23c7-43ca-4f51-8664-df8f44d8ed2a', // Trial Plan
      productCode: 'VMBILLX',
      status: SubscriptionStatus.ACTIVE,
      startDate: new Date(),
      endDate: new Date(new Date().setFullYear(new Date().getFullYear() + 1)),
      paymentStatus: PaymentStatus.VERIFIED,
      amountPaid: 0,
      billingCycle: 'YEARLY'
    }
  });

  console.log('Created Subscription.');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
