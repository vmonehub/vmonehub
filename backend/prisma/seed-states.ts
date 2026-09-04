import { PrismaClient } from '@prisma/client';
import { INDIAN_STATES } from '../src/core/common/constants/indian-states.constant';

const prisma = new PrismaClient();

async function seedStatesAndCities() {
    console.log('🌍 Starting states and cities seeding...\n');

    try {
        // Check if states already exist
        const existingStates = await prisma.state.count();
        if (existingStates > 0) {
            console.log(`⚠️  Found ${existingStates} existing states. Skipping seed.`);
            console.log('   To re-seed, delete all states and cities first.\n');
            return;
        }

        // Seed all states and their cities
        for (const stateData of INDIAN_STATES) {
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

        // Summary
        const totalStates = await prisma.state.count();
        const totalCities = await prisma.city.count();

        console.log('\n✅ Seeding completed successfully!');
        console.log(`📊 Summary:`);
        console.log(`   - States: ${totalStates}`);
        console.log(`   - Cities: ${totalCities}`);

    } catch (error) {
        console.error('❌ Error seeding states and cities:', error);
        throw error;
    } finally {
        await prisma.$disconnect();
    }
}

// Run the seed
seedStatesAndCities()
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
