import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const email = 'bala@gmail.com';
  console.log('--- Searching for PaymentRequests for email:', email, '---');
  
  const payments = await prisma.paymentRequest.findMany({
    where: {
      OR: [
        { contactEmail: { contains: email, mode: 'insensitive' } },
        { contactEmail: { contains: 'bala7s16@gmail.com', mode: 'insensitive' } }
      ]
    },
    orderBy: { createdAt: 'desc' }
  });

  console.log('Found', payments.length, 'payments:');
  payments.forEach((p, i) => {
    console.log([`${i+1}. [${p.status}] ID: ${p.id}`,
      `   Quotation: ${p.quotationNumber}`,
      `   Email: ${p.contactEmail}`,
      `   Phone: ${p.contactPhone}`,
      `   Amount: ${p.totalAmount}`,
      `   Metadata: ${JSON.stringify(p.metadata)}`
    ].join('\n'));
  });

  const tenant = await prisma.tenant.findFirst({
    where: {
      OR: [
        { email: { contains: email, mode: 'insensitive' } },
        { email: { contains: 'bala7s16@gmail.com', mode: 'insensitive' } }
      ]
    },
    include: {
      overrides: true
    }
  });

  if (tenant) {
    console.log('\n--- Tenant Details ---');
    console.log('ID:', tenant.id);
    console.log('Email:', tenant.email);
    console.log('Phone:', tenant.phone);
    console.log('Overrides:', JSON.stringify(tenant.overrides));
  } else {
    console.log('\n--- Tenant not found for email ---');
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
