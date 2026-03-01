const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
    const requests = await prisma.paymentRequest.findMany({ select: { id: true, businessName: true, metadata: true } });
    console.log(JSON.stringify(requests, null, 2));
}
main().catch(console.error).finally(() => prisma.$disconnect());
