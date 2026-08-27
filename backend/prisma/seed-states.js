"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const indian_states_constant_1 = require("../src/common/constants/indian-states.constant");
const prisma = new client_1.PrismaClient();
async function seedStatesAndCities() {
    console.log('🌍 Starting states and cities seeding...\n');
    try {
        const existingStates = await prisma.state.count();
        if (existingStates > 0) {
            console.log(`⚠️  Found ${existingStates} existing states. Skipping seed.`);
            console.log('   To re-seed, delete all states and cities first.\n');
            return;
        }
        for (const stateData of indian_states_constant_1.INDIAN_STATES) {
            console.log(`📍 Seeding ${stateData.name}...`);
            await prisma.state.create({
                data: {
                    name: stateData.name,
                    code: stateData.code,
                    gstCode: stateData.gstCode,
                    cities: {
                        create: stateData.cities.map(cityName => ({
                            name: cityName
                        }))
                    }
                }
            });
            console.log(`   ✓ Added ${stateData.cities.length} cities`);
        }
        const totalStates = await prisma.state.count();
        const totalCities = await prisma.city.count();
        console.log('\n✅ Seeding completed successfully!');
        console.log(`📊 Summary:`);
        console.log(`   - States: ${totalStates}`);
        console.log(`   - Cities: ${totalCities}`);
    }
    catch (error) {
        console.error('❌ Error seeding states and cities:', error);
        throw error;
    }
    finally {
        await prisma.$disconnect();
    }
}
seedStatesAndCities()
    .catch((error) => {
    console.error(error);
    process.exit(1);
});
//# sourceMappingURL=seed-states.js.map