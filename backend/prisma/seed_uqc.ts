
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const uqcData = [
    { code: 'BAG', description: 'BAGS', type: 'MEASURE' },
    { code: 'BAL', description: 'BALE', type: 'MEASURE' },
    { code: 'BDL', description: 'BUNDLES', type: 'MEASURE' },
    { code: 'BKL', description: 'BUCKLES', type: 'MEASURE' },
    { code: 'BOU', description: 'BILLIONS OF UNITS', type: 'MEASURE' },
    { code: 'BOX', description: 'BOX', type: 'MEASURE' },
    { code: 'BTL', description: 'BOTTLES', type: 'MEASURE' },
    { code: 'BUN', description: 'BUNCHES', type: 'MEASURE' },
    { code: 'CAN', description: 'CANS', type: 'MEASURE' },
    { code: 'CBM', description: 'CUBIC METER', type: 'VOLUME' },
    { code: 'CCM', description: 'CUBIC CENTIMETER', type: 'VOLUME' },
    { code: 'CMS', description: 'CENTIMETER', type: 'LENGTH' },
    { code: 'CTN', description: 'CARTONS', type: 'MEASURE' },
    { code: 'DOZ', description: 'DOZEN', type: 'MEASURE' },
    { code: 'DRM', description: 'DRUM', type: 'MEASURE' },
    { code: 'GGR', description: 'GREAT GROSS', type: 'MEASURE' },
    { code: 'GMS', description: 'GRAMS', type: 'WEIGHT' },
    { code: 'GRS', description: 'GROSS', type: 'MEASURE' },
    { code: 'GYD', description: 'GROSS YARDS', type: 'LENGTH' },
    { code: 'KGS', description: 'KILOGRAMS', type: 'WEIGHT' },
    { code: 'KLR', description: 'KILOLITER', type: 'VOLUME' },
    { code: 'KME', description: 'KILOMETRE', type: 'LENGTH' },
    { code: 'MLT', description: 'MILLILITRE', type: 'VOLUME' },
    { code: 'MTR', description: 'METERS', type: 'LENGTH' },
    { code: 'MTS', description: 'METRIC TONS', type: 'WEIGHT' },
    { code: 'NOS', description: 'NUMBERS', type: 'MEASURE' },
    { code: 'PAC', description: 'PACKS', type: 'MEASURE' },
    { code: 'PCS', description: 'PIECES', type: 'MEASURE' },
    { code: 'PRS', description: 'PAIRS', type: 'MEASURE' },
    { code: 'QTL', description: 'QUINTAL', type: 'WEIGHT' },
    { code: 'ROL', description: 'ROLLS', type: 'MEASURE' },
    { code: 'SET', description: 'SETS', type: 'MEASURE' }, // Note: Code is SET in list, description SETS
    { code: 'SQF', description: 'SQUARE FEET', type: 'AREA' },
    { code: 'SQM', description: 'SQUARE METERS', type: 'AREA' },
    { code: 'SQY', description: 'SQUARE YARDS', type: 'AREA' },
    { code: 'TBS', description: 'TABLETS', type: 'MEASURE' },
    { code: 'TGM', description: 'TEN GROSS', type: 'MEASURE' },
    { code: 'THD', description: 'THOUSANDS', type: 'MEASURE' },
    { code: 'TON', description: 'TONNES', type: 'WEIGHT' },
    { code: 'TUB', description: 'TUBES', type: 'MEASURE' },
    { code: 'UGS', description: 'US GALLONS', type: 'VOLUME' },
    { code: 'UNT', description: 'UNITS', type: 'MEASURE' },
    { code: 'YDS', description: 'YARDS', type: 'LENGTH' },
    { code: 'OTH', description: 'OTHERS', type: 'OTHERS' },

    // Explicitly requested
    { code: 'LTR', description: 'LITRES', type: 'VOLUME' },
];

async function main() {
    console.log('Seeding UQC Master...');

    for (const item of uqcData) {
        await prisma.uQCMaster.upsert({
            where: { code: item.code },
            update: {
                description: item.description,
                type: item.type,
            },
            create: {
                code: item.code,
                description: item.description,
                type: item.type,
            },
        });
        // Console log less frequently to reduce noise if needed, but for 45 items it's fine.
        console.log(`Upserted UQC: ${item.code} - ${item.description}`);
    }

    console.log(`UQC Seeding Completed. Total ${uqcData.length} records.`);
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
