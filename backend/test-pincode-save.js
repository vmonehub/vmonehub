const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
    const result = await prisma.tenant.create({
        data: {
            name: 'Test Tenant Pincode',
            businessType: 'Retail',
            phone: '9999999999',
            email: 'pincodetest@example.com',
            street: '123 Fake Street',
            city: 'TEST CITY',
            state: 'TEST STATE',
            stateCode: '99',
            pincode: '999999'
        }
    });
    console.log('Created tenant:', result);
    await prisma.tenant.delete({ where: { id: result.id } });
}
main().catch(console.error).finally(() => prisma.$disconnect());
