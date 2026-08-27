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
const fast_xml_parser_1 = require("fast-xml-parser");
const prisma = new client_1.PrismaClient();
const XML_FILE_PATH = '/Users/balamurugan/Downloads/response_1769833952189.xml';
async function main() {
    console.log('Starting Pincode Master Seed...');
    if (!fs.existsSync(XML_FILE_PATH)) {
        console.error(`File not found: ${XML_FILE_PATH}`);
        process.exit(1);
    }
    const xmlData = fs.readFileSync(XML_FILE_PATH, 'utf8');
    const parser = new fast_xml_parser_1.XMLParser({
        ignoreAttributes: true,
        parseTagValue: true,
        trimValues: true,
    });
    console.log('Parsing XML...');
    const result = parser.parse(xmlData);
    const items = result?.result?.records?.item;
    if (!items || !Array.isArray(items)) {
        console.error('Invalid XML structure or no records found.');
        console.log('Parsed partial:', JSON.stringify(result?.result?.records));
        return;
    }
    console.log(`Found ${items.length} records. Processing...`);
    const BATCH_SIZE = 1000;
    let processed = 0;
    console.log('Clearing existing Pincode data...');
    await prisma.pincodeMaster.deleteMany({});
    console.log('Cleared.');
    const chunks = [];
    for (let i = 0; i < items.length; i += BATCH_SIZE) {
        chunks.push(items.slice(i, i + BATCH_SIZE));
    }
    for (const chunk of chunks) {
        const data = chunk.map((item) => {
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
        await prisma.pincodeMaster.createMany({
            data: data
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
//# sourceMappingURL=seed_pincode.js.map