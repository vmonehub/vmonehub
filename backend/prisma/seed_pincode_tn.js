"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const fs = __importStar(require("fs"));
const xlsx = __importStar(require("xlsx"));
const prisma = new client_1.PrismaClient();
const XLSX_FILE_PATH = '/Users/balamurugan/Workspace/vmark-ledger/Pin Codes of Tamil Nadu_number.xlsx';
async function main() {
    console.log('Found file at:', XLSX_FILE_PATH);
    const buffer = fs.readFileSync(XLSX_FILE_PATH);
    console.log('[Import] Reading Workbook...');
    const workbook = xlsx.read(buffer, { type: 'buffer' });
    let targetSheet = null;
    let sheetNameFound = '';
    for (const sheetName of workbook.SheetNames) {
        const sheet = workbook.Sheets[sheetName];
        const jsonData = xlsx.utils.sheet_to_json(sheet, { header: 1 });
        if (jsonData.length > 0) {
            const headers = jsonData[0].map(h => String(h).toUpperCase());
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
    const data = xlsx.utils.sheet_to_json(targetSheet);
    console.log(`[Import] Loaded ${data.length} rows.`);
    const validRecords = data.map(row => {
        const getVal = (keys) => {
            for (const k of keys) {
                if (row[k] !== undefined)
                    return row[k];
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
            deliveryStatus: getVal(['DeliveryStatus', 'Delivery Status']),
            district: getVal(['District', 'DISTRICT']),
            stateName: getVal(['StateName', 'State Name', 'State', 'STATE/U.T.']),
            latitude: null,
            longitude: null,
        };
    }).filter(r => r.pincode && r.pincode.length === 6 && r.stateName);
    console.log(`[Import] Found ${validRecords.length} valid records to insert.`);
    const BATCH_SIZE = 1000;
    let created = 0;
    for (let i = 0; i < validRecords.length; i += BATCH_SIZE) {
        const batch = validRecords.slice(i, i + BATCH_SIZE);
        const res = await prisma.pincodeMaster.createMany({
            data: batch,
            skipDuplicates: true
        });
        created += res.count;
        if (created % 5000 === 0)
            console.log(`[Import] Imported ${created} pincodes...`);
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
//# sourceMappingURL=seed_pincode_tn.js.map