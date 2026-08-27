const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function run() {
    const tenants = await prisma.tenant.findMany({
        where: { OR: [{ pincode: null }, { pincode: '' }] }
    });

    console.log(`Found ${tenants.length} tenants needing pincode backfill.`);

    let updatedCount = 0;
    for (const tenant of tenants) {
        let fallbackPincode = "000000"; // fallback

        // Attempt to extract 6-digit from address fields if possible
        const fullText = [tenant.street, tenant.address, tenant.city, tenant.state].join(' ');
        const pincodeMatch = fullText.match(/\b[1-9][0-9]{5}\b/);
        if (pincodeMatch) {
            fallbackPincode = pincodeMatch[0];
        }

        try {
            await prisma.tenant.update({
                where: { id: tenant.id },
                data: { pincode: fallbackPincode }
            });
            updatedCount++;
        } catch (err) {
            console.error(`Failed to update tenant ${tenant.id}:`, err);
        }
    }

    console.log(`Successfully backfilled ${updatedCount} tenants.`);
    await prisma.$disconnect();
}

run();
