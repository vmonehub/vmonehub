const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log("Checking customer data...");
    const customers = await prisma.customer.findMany({
        take: 5,
        select: { id: true, name: true, billing: true, delivery: true }
    });
    console.log("Customers:", JSON.stringify(customers, null, 2));
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
