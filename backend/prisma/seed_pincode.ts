
// @ts-nocheck
import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import { XMLParser } from 'fast-xml-parser';
import * as path from 'path';

const prisma = new PrismaClient();

const XML_FILE_PATH = '/Users/balamurugan/Downloads/response_1769833952189.xml';

async function main() {
    console.log('Starting Pincode Master Seed...');

    if (!fs.existsSync(XML_FILE_PATH)) {
        console.error(`File not found: ${XML_FILE_PATH}`);
        process.exit(1);
    }

    const xmlData = fs.readFileSync(XML_FILE_PATH, 'utf8');

    const parser = new XMLParser({
        ignoreAttributes: true,
        parseTagValue: true,
        trimValues: true,
    });

    console.log('Parsing XML...');
    const result = parser.parse(xmlData);

    // Structure seems to be <result><records><item>...</item>...</records></result>
    const items = result?.result?.records?.item;

    if (!items || !Array.isArray(items)) {
        console.error('Invalid XML structure or no records found.');
        console.log('Parsed partial:', JSON.stringify(result?.result?.records));
        return;
    }

    console.log(`Found ${items.length} records. Processing...`);

    // Process in batches
    const BATCH_SIZE = 1000;
    let processed = 0;

    // Clear existing data? Maybe better to upsert or just insertMany. 
    // Since IDs are UUIDs, insertMany is efficient but duplicates might be an issue if re-running.
    // For now, let's delete all and re-seed to ensure consistency as per request "store in table".
    // Or we can just use createMany. skip duplicates is usually not available for UUID PKs unless we check first.
    // Given the volume (165k), createMany is faster.

    // Let's clear the table first for this specific task
    console.log('Clearing existing Pincode data...');
    // @ts-ignore
    await prisma.pincodeMaster.deleteMany({});
    console.log('Cleared.');

    const chunks = [];
    for (let i = 0; i < items.length; i += BATCH_SIZE) {
        chunks.push(items.slice(i, i + BATCH_SIZE));
    }

    for (const chunk of chunks) {
        const data = chunk.map((item: any) => {
            return {
                pincode: String(item.pincode || ''),
                circleName: item.circlename ? String(item.circlename) : null,
                regionName: item.regionname ? String(item.regionname) : null,
                divisionName: item.divisionname ? String(item.divisionname) : null,
                officeName: item.officename ? String(item.officename) : null,
                officeType: item.officetype ? String(item.officetype) : null,
                deliveryStatus: item.delivery ? String(item.delivery) : null,
                district: item.district ? String(item.district) : null,
                stateName: item.statename ? String(item.statename) : null,
                latitude: (item.latitude && item.latitude !== 'NA') ? String(item.latitude) : null,
                longitude: (item.longitude && item.longitude !== 'NA') ? String(item.longitude) : null,
            };
        });

        // @ts-ignore
        await prisma.pincodeMaster.createMany({
            data: data as any // Force cast to avoid strict type checks on bulk insert if mismatch slightly
        });
        processed += data.length;
        process.stdout.write(`\rImported ${processed} / ${items.length}`);
    }

    console.log('\nSeed completed successfully.');
}

main()
    .catch((e) => {
        console.error('\nError seeding pincodes:', e);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
