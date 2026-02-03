
import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';
import * as xlsx from 'xlsx';

const prisma = new PrismaClient();

const XLSX_FILE_PATH = '/Users/balamurugan/Workspace/vmark-ledger/Pin Codes of Tamil Nadu_number.xlsx';

async function main() {
    console.log('Found file at:', XLSX_FILE_PATH);
    const buffer = fs.readFileSync(XLSX_FILE_PATH);

    // We can reuse the logic we just verified manually since we can't easily import the Service here without Nest context
    // Implementing the specific logic for this file:

    console.log('[Import] Reading Workbook...');
    const workbook = xlsx.read(buffer, { type: 'buffer' });

    // Find Sheet1 (or iterate logic from service)
    let targetSheet: any = null;
    let sheetNameFound = '';

    for (const sheetName of workbook.SheetNames) {
        const sheet = workbook.Sheets[sheetName];
        const jsonData = xlsx.utils.sheet_to_json(sheet, { header: 1 });
        if (jsonData.length > 0) {
            const headers = (jsonData[0] as string[]).map(h => String(h).toUpperCase());
            if (headers.includes('PINCODE')) {
                targetSheet = sheet;
                sheetNameFound = sheetName;
                break;
            }
        }
    }

    if (!targetSheet) {
        console.log('[Import] Could not find sheet with PINCODE header. Exiting.');
        return;
    }

    console.log(`[Import] Found data in sheet: ${sheetNameFound}`);
    const data: any[] = xlsx.utils.sheet_to_json(targetSheet);
    console.log(`[Import] Loaded ${data.length} rows.`);

    const validRecords = data.map(row => {
        const getVal = (keys: string[]) => {
            for (const k of keys) {
                if (row[k] !== undefined) return row[k];
            }
            return null;
        };

        return {
            pincode: String(getVal(['Pincode', 'pincode', 'PINCODE']) || '').trim(),
            circleName: getVal(['CircleName', 'Circle Name', 'POSTAL CIRCLE']),
            regionName: getVal(['RegionName', 'Region Name', 'POSTAL REGION']),
            divisionName: getVal(['DivisionName', 'Division Name', 'POSTAL DIVISION']),
            officeName: getVal(['OfficeName', 'Office Name', 'OFFICE NAME']),
            officeType: getVal(['OfficeType', 'Office Type', 'OFFICE STATUS']),
            // DeliveryStatus often not in this specific file, default to null
            deliveryStatus: getVal(['DeliveryStatus', 'Delivery Status']),
            district: getVal(['District', 'DISTRICT']),
            stateName: getVal(['StateName', 'State Name', 'State', 'STATE/U.T.']),
            latitude: null,
            longitude: null,
        };
    }).filter(r => r.pincode && r.pincode.length === 6 && r.stateName);

    console.log(`[Import] Found ${validRecords.length} valid records to insert.`);

    // Batch Insert
    const BATCH_SIZE = 1000;
    let created = 0;
    for (let i = 0; i < validRecords.length; i += BATCH_SIZE) {
        const batch = validRecords.slice(i, i + BATCH_SIZE);
        // @ts-ignore
        const res = await prisma.pincodeMaster.createMany({
            data: batch,
            skipDuplicates: true
        });
        created += res.count;
        if (created % 5000 === 0) console.log(`[Import] Imported ${created} pincodes...`);
    }

    console.log('------------------------------------------------');
    console.log(`Successfully imported ${created} Pincodes from TN file.`);
    console.log('------------------------------------------------');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
