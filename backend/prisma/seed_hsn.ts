
import { PrismaClient } from '@prisma/client';
import * as XLSX from 'xlsx';
import * as path from 'path';

const prisma = new PrismaClient();

async function main() {
    // process.cwd() is /.../backend
    const filePath = path.join(process.cwd(), '../HSN_SAC.xlsx');
    console.log(`Reading file from: ${filePath}`);

    const workbook = XLSX.readFile(filePath);

    // --- Import HSN ---
    const hsnSheet = workbook.Sheets['HSN_MSTR'];
    if (hsnSheet) {
        console.log("Found HSN_MSTR sheet. Importing HSN codes...");
        const hsnData = XLSX.utils.sheet_to_json(hsnSheet);
        let hsnCount = 0;

        for (const row of hsnData as any[]) {
            const code = String(row['HSN_CD'] || '').trim();
            const description = row['HSN_Description'] || '';
            const gstRate = 0; // Default
            const type = 'GOOD';

            if (code) {
                await prisma.hSNMaster.upsert({
                    where: { code },
                    update: { description, gstRate, type },
                    create: { code, description, gstRate, type }
                });
                hsnCount++;
                if (hsnCount % 1000 === 0) console.log(`Processed ${hsnCount} HSN records...`);
            }
        }
        console.log(`Finished HSN Import: ${hsnCount} records.`);
    } else {
        console.warn("HSN_MSTR sheet not found!");
    }

    // --- Import SAC ---
    const sacSheet = workbook.Sheets['SAC_MSTR'];
    if (sacSheet) {
        console.log(`Found SAC_MSTR sheet. Importing SAC codes...`);
        const sacData = XLSX.utils.sheet_to_json(sacSheet);
        console.log(`SAC Rows found: ${sacData.length}`);
        if (sacData.length > 0) {
            console.log('First SAC Row Keys:', Object.keys(sacData[0] as object));
            console.log('First SAC Row:', sacData[0]);
        }

        let sacCount = 0;

        for (const row of sacData as any[]) {
            const code = String(row['SAC_CD'] || '').trim();
            const description = row['SAC_Description'] || '';
            const gstRate = 0; // Default
            const type = 'SERVICE';

            if (code) {
                await prisma.sACMaster.upsert({
                    where: { code },
                    update: { description, gstRate, type },
                    create: { code, description, gstRate, type }
                });
                sacCount++;
                if (sacCount % 1000 === 0) console.log(`Processed ${sacCount} SAC records...`);
            }
        }
        console.log(`Finished SAC Import: ${sacCount} records.`);
    } else {
        console.warn("SAC_MSTR sheet not found!");
    }
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
