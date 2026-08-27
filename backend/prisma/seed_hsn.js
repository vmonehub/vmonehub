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
const XLSX = __importStar(require("xlsx"));
const path = __importStar(require("path"));
const prisma = new client_1.PrismaClient();
async function main() {
    const filePath = path.join(process.cwd(), '../HSN_SAC.xlsx');
    console.log(`Reading file from: ${filePath}`);
    const workbook = XLSX.readFile(filePath);
    const hsnSheet = workbook.Sheets['HSN_MSTR'];
    if (hsnSheet) {
        console.log("Found HSN_MSTR sheet. Importing HSN codes...");
        const hsnData = XLSX.utils.sheet_to_json(hsnSheet);
        let hsnCount = 0;
        for (const row of hsnData) {
            const code = String(row['HSN_CD'] || '').trim();
            const description = row['HSN_Description'] || '';
            const gstRate = 0;
            const type = 'GOOD';
            if (code) {
                await prisma.hSNMaster.upsert({
                    where: { code },
                    update: { description, gstRate, type },
                    create: { code, description, gstRate, type }
                });
                hsnCount++;
                if (hsnCount % 1000 === 0)
                    console.log(`Processed ${hsnCount} HSN records...`);
            }
        }
        console.log(`Finished HSN Import: ${hsnCount} records.`);
    }
    else {
        console.warn("HSN_MSTR sheet not found!");
    }
    const sacSheet = workbook.Sheets['SAC_MSTR'];
    if (sacSheet) {
        console.log(`Found SAC_MSTR sheet. Importing SAC codes...`);
        const sacData = XLSX.utils.sheet_to_json(sacSheet);
        console.log(`SAC Rows found: ${sacData.length}`);
        if (sacData.length > 0) {
            console.log('First SAC Row Keys:', Object.keys(sacData[0]));
            console.log('First SAC Row:', sacData[0]);
        }
        let sacCount = 0;
        for (const row of sacData) {
            const code = String(row['SAC_CD'] || '').trim();
            const description = row['SAC_Description'] || '';
            const gstRate = 0;
            const type = 'SERVICE';
            if (code) {
                await prisma.sACMaster.upsert({
                    where: { code },
                    update: { description, gstRate, type },
                    create: { code, description, gstRate, type }
                });
                sacCount++;
                if (sacCount % 1000 === 0)
                    console.log(`Processed ${sacCount} SAC records...`);
            }
        }
        console.log(`Finished SAC Import: ${sacCount} records.`);
    }
    else {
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
//# sourceMappingURL=seed_hsn.js.map