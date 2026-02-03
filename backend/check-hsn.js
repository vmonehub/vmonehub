
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkHSN() {
    const code = '1011010';
    console.log(`Checking HSN Master for code: "${code}"`);

    const hsn = await prisma.hSNMaster.findFirst({
        where: { code: code }
    });

    if (hsn) {
        console.log('✅ Found HSN:', hsn);
    } else {
        console.log('❌ HSN not found with exact match.');

        // Try searching with contains
        const potential = await prisma.hSNMaster.findMany({
            where: { code: { contains: code } },
            take: 5
        });
        console.log('Potential matches:', potential);
    }

    await prisma.$disconnect();
}

checkHSN();
