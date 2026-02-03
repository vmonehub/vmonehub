
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

import * as xlsx from 'xlsx';

@Injectable()
export class MasterDataService {
    constructor(private prisma: PrismaService) { }

    async searchMaster(query: string, type: 'GOOD' | 'SERVICE' = 'GOOD') {
        if (!query || query.length < 2) return [];

        // First, try exact match (most efficient with index)
        const exactMatch = await this.getHSNDetails(query, type);

        if (type === 'SERVICE') {
            // If exact match found, return it first
            if (exactMatch) {
                const prefixMatches = await this.prisma.sACMaster.findMany({
                    where: {
                        AND: [
                            { code: { not: query } }, // Exclude exact match (already have it)
                            {
                                OR: [
                                    { code: { startsWith: query } },
                                    { description: { contains: query, mode: 'insensitive' } }
                                ]
                            }
                        ]
                    },
                    take: 19,
                    select: {
                        code: true,
                        description: true,
                        gstRate: true,
                        type: true
                    }
                });
                return [exactMatch, ...prefixMatches];
            }

            // No exact match, do regular search
            return this.prisma.sACMaster.findMany({
                where: {
                    OR: [
                        { code: { startsWith: query } },
                        { description: { contains: query, mode: 'insensitive' } }
                    ]
                },
                take: 20,
                select: {
                    code: true,
                    description: true,
                    gstRate: true,
                    type: true
                }
            });
        }

        // Default to HSN (GOOD) - same logic
        if (exactMatch) {
            const prefixMatches = await this.prisma.hSNMaster.findMany({
                where: {
                    AND: [
                        { code: { not: query } }, // Exclude exact match
                        {
                            OR: [
                                { code: { startsWith: query } },
                                { description: { contains: query, mode: 'insensitive' } }
                            ]
                        }
                    ]
                },
                take: 19,
                select: {
                    code: true,
                    description: true,
                    gstRate: true,
                    type: true
                }
            });
            return [exactMatch, ...prefixMatches];
        }

        return this.prisma.hSNMaster.findMany({
            where: {
                OR: [
                    { code: { startsWith: query } },
                    { description: { contains: query, mode: 'insensitive' } }
                ]
            },
            take: 20,
            select: {
                code: true,
                description: true,
                gstRate: true,
                type: true
            }
        });
    }

    async getHSNDetails(code: string, type: 'GOOD' | 'SERVICE' = 'GOOD') {
        if (type === 'SERVICE') {
            return this.prisma.sACMaster.findFirst({
                where: { code: code },
                select: {
                    code: true,
                    description: true,
                    gstRate: true,
                    type: true
                }
            });
        }

        // Default to HSN (GOOD)
        return this.prisma.hSNMaster.findFirst({
            where: { code: code },
            select: {
                code: true,
                description: true,
                gstRate: true,
                type: true
            }
        });
    }

    async getUQC() {
        return this.prisma.uQCMaster.findMany({
            orderBy: { description: 'asc' }
        });
    }

    async importMasterData(buffer: Buffer, type: 'HSN' | 'SAC') {
        const start = Date.now();
        const workbook = xlsx.read(buffer, { type: 'buffer' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const data: any[] = xlsx.utils.sheet_to_json(sheet);

        console.log(`[Import] Parsing ${data.length} records from Excel...`);

        // 1. Prepare Valid Records
        const validRecords: any[] = [];
        const uniqueCodes = new Set<string>(); // Prevent duplicates within the file itself

        for (const row of data) {
            const keys = Object.keys(row);
            const codeKey = keys.find(k => k.toLowerCase().includes('code') || k.toLowerCase().includes('hsn') || k.toLowerCase().includes('sac'));
            const descKey = keys.find(k => k.toLowerCase().includes('desc'));
            const rateKey = keys.find(k => k.toLowerCase().includes('rate') || k.toLowerCase().includes('gst'));

            if (codeKey && descKey) {
                const code = String(row[codeKey]).trim();
                const description = String(row[descKey]).trim();
                const rate = rateKey ? parseFloat(String(row[rateKey])) : 0;

                if (code && description && !uniqueCodes.has(code)) {
                    // Default GST Rate to 18 if not provided or 0
                    validRecords.push({ code, description, gstRate: rate || 18.0 });
                    uniqueCodes.add(code);
                }
            }
        }

        console.log(`[Import] Found ${validRecords.length} valid unique records.`);

        if (validRecords.length === 0) {
            return {
                status: 'error',
                message: 'No valid records found. Please ensure your Excel file has columns for "Code" (or HSN/SAC) and "Description". Found columns: ' + (data.length > 0 ? Object.keys(data[0]).join(', ') : 'None')
            };
        }

        // 2. Fetch Existing Codes
        const codes = validRecords.map(r => r.code);
        let existingCodes = new Set<string>();

        if (type === 'HSN') {
            const existing = await this.prisma.hSNMaster.findMany({
                where: { code: { in: codes } },
                select: { code: true }
            });
            existingCodes = new Set(existing.map(e => e.code));
        } else {
            const existing = await this.prisma.sACMaster.findMany({
                where: { code: { in: codes } },
                select: { code: true }
            });
            existingCodes = new Set(existing.map(e => e.code));
        }

        // 3. Separate Create vs Update
        const toCreate: any[] = [];
        const toUpdate: any[] = [];

        for (const record of validRecords) {
            if (existingCodes.has(record.code)) {
                toUpdate.push(record);
            } else {
                toCreate.push({ ...record, type: type === 'HSN' ? 'GOOD' : 'SERVICE' });
            }
        }

        console.log(`[Import] Creating ${toCreate.length} new records...`);
        console.log(`[Import] Updating ${toUpdate.length} existing records...`);

        // 4. Bulk Create (Fast)
        if (toCreate.length > 0) {
            // Prisma createMany is limited by parameters size, batch it if massive (e.g. >5000)
            const CREATE_BATCH = 1000;
            for (let i = 0; i < toCreate.length; i += CREATE_BATCH) {
                const batch = toCreate.slice(i, i + CREATE_BATCH);
                if (type === 'HSN') {
                    await this.prisma.hSNMaster.createMany({ data: batch, skipDuplicates: true });
                } else {
                    await this.prisma.sACMaster.createMany({ data: batch, skipDuplicates: true });
                }
            }
        }

        // 5. Batch Update (Slower, but necessary)
        // Check if updates are actually needed? For now, we update all matches to ensure data freshness.
        if (toUpdate.length > 0) {
            const UPDATE_BATCH = 100;
            for (let i = 0; i < toUpdate.length; i += UPDATE_BATCH) {
                const batch = toUpdate.slice(i, i + UPDATE_BATCH);
                await Promise.all(batch.map(item => {
                    if (type === 'HSN') {
                        return this.prisma.hSNMaster.update({
                            where: { code: item.code },
                            data: { description: item.description, gstRate: item.gstRate }
                        });
                    } else {
                        return this.prisma.sACMaster.update({
                            where: { code: item.code },
                            data: { description: item.description, gstRate: item.gstRate }
                        });
                    }
                }));
            }
        }

        const duration = (Date.now() - start) / 1000;
        console.log(`[Import] Completed in ${duration}s`);

        return {
            status: 'success',
            message: `Import successful! Created ${toCreate.length}, Updated ${toUpdate.length}. Time: ${duration.toFixed(2)}s`
        };
    }
    async getPincodeDetails(pincode: string) {
        return this.prisma.pincodeMaster.findFirst({
            where: { pincode },
            select: {
                district: true,
                stateName: true,
                gstStateCode: true,
                officeName: true,
                pincode: true
            }
        });
    }

    async importPincodeData(buffer: Buffer) {
        const start = Date.now();
        let data: any[] = [];

        try {
            // Try Parsing as XML first (since our seed file was XML)
            try {
                const xmlContent = buffer.toString('utf8');
                if (xmlContent.trim().startsWith('<')) {
                    const { XMLParser } = require('fast-xml-parser');
                    const parser = new XMLParser({
                        ignoreAttributes: true,
                        parseTagValue: true,
                        trimValues: true,
                    });
                    const result = parser.parse(xmlContent);

                    // Handle the specific XML structure seen: <result><records><item>...</item></records>
                    let items = result?.result?.records?.item;
                    if (!items && result.records?.item) items = result.records.item;
                    if (!items && result.root?.row) items = result.root.row;

                    if (Array.isArray(items)) {
                        console.log(`[Import] Detected XML. Found ${items.length} items.`);
                        data = items.map((item: any) => ({
                            Pincode: item.pincode,
                            CircleName: item.circlename,
                            RegionName: item.regionname,
                            DivisionName: item.divisionname,
                            OfficeName: item.officename,
                            OfficeType: item.officetype,
                            DeliveryStatus: item.delivery,
                            District: item.district,
                            StateName: item.statename,
                            Latitude: item.latitude,
                            Longitude: item.longitude
                        }));
                    } else if (items) {
                        // Single item case
                        console.log(`[Import] Detected XML. Found single item.`);
                        const item = items;
                        data = [{
                            Pincode: item.pincode,
                            CircleName: item.circlename,
                            RegionName: item.regionname,
                            DivisionName: item.divisionname,
                            OfficeName: item.officename,
                            OfficeType: item.officetype,
                            DeliveryStatus: item.delivery,
                            District: item.district,
                            StateName: item.statename,
                            Latitude: item.latitude,
                            Longitude: item.longitude
                        }];
                    }
                }
            } catch (e) {
                console.log('[Import] XML parsing failed, falling back to XLSX', e.message);
            }

            // Fallback to XLSX if XML didn't yield data
            if (data.length === 0) {
                const workbook = xlsx.read(buffer, { type: 'buffer' });

                // Find the correct sheet
                let targetSheet: any = null;
                for (const sheetName of workbook.SheetNames) {
                    const sheet = workbook.Sheets[sheetName];
                    const jsonData = xlsx.utils.sheet_to_json(sheet, { header: 1 });
                    if (jsonData.length > 0) {
                        const headers = (jsonData[0] as string[]).map(h => String(h || '').toUpperCase());
                        if (headers.includes('PINCODE')) {
                            targetSheet = sheet;
                            break;
                        }
                    }
                }

                if (!targetSheet) {
                    // Fallback to first sheet
                    targetSheet = workbook.Sheets[workbook.SheetNames[0]];
                }

                data = xlsx.utils.sheet_to_json(targetSheet);
            }

            console.log(`[Import] Parsing ${data.length} Pincode records...`);

            if (data.length === 0) {
                return { status: 'error', message: 'No records found in the uploaded file.' };
            }

            const BATCH_SIZE = 1000;
            let created = 0;

            const validRecords = data.map(row => {
                const getVal = (keys: string[]) => {
                    for (const k of keys) {
                        if (row[k] !== undefined && row[k] !== null) return row[k];
                    }
                    return null;
                };

                const stateName = getVal(['StateName', 'State Name', 'State', 'STATE/U.T.']);
                const STATE_CODE_MAP: { [key: string]: string } = {
                    "JAMMU AND KASHMIR": "01", "HIMACHAL PRADESH": "02", "PUNJAB": "03", "CHANDIGARH": "04",
                    "UTTARAKHAND": "05", "HARYANA": "06", "DELHI": "07", "RAJASTHAN": "08", "UTTAR PRADESH": "09",
                    "BIHAR": "10", "SIKKIM": "11", "ARUNACHAL PRADESH": "12", "NAGALAND": "13", "MANIPUR": "14",
                    "MIZORAM": "15", "TRIPURA": "16", "MEGHALAYA": "17", "ASSAM": "18", "WEST BENGAL": "19",
                    "JHARKHAND": "20", "ODISHA": "21", "CHATTISGARH": "22", "MADHYA PRADESH": "23", "GUJARAT": "24",
                    "DADRA AND NAGAR HAVELI AND DAMAN AND DIU": "26", "MAHARASHTRA": "27", "ANDHRA PRADESH": "37",
                    "KARNATAKA": "29", "GOA": "30", "LAKSHADWEEP": "31", "KERALA": "32", "TAMIL NADU": "33",
                    "PUDUCHERRY": "34", "ANDAMAN AND NICOBAR ISLANDS": "35", "TELANGANA": "36", "LADAKH": "38",
                    "CHHATTISGARH": "22"
                };

                // Safe State Code Lookup
                let code: string | null = null;
                if (stateName) {
                    const normalizedState = String(stateName).toUpperCase().trim();
                    code = STATE_CODE_MAP[normalizedState] || null;
                }

                return {
                    pincode: String(getVal(['Pincode', 'pincode', 'PINCODE']) || '').trim(),
                    circleName: String(getVal(['CircleName', 'Circle Name', 'POSTAL CIRCLE']) || ''),
                    regionName: String(getVal(['RegionName', 'Region Name', 'POSTAL REGION']) || ''),
                    divisionName: String(getVal(['DivisionName', 'Division Name', 'POSTAL DIVISION']) || ''),
                    officeName: String(getVal(['OfficeName', 'Office Name', 'OFFICE NAME']) || ''),
                    officeType: String(getVal(['OfficeType', 'Office Type', 'OFFICE STATUS']) || ''),
                    deliveryStatus: String(getVal(['DeliveryStatus', 'Delivery Status']) || ''),
                    district: String(getVal(['District', 'DISTRICT']) || ''),
                    stateName: String(stateName || ''),
                    gstStateCode: code,
                    latitude: (row['Latitude'] && row['Latitude'] !== 'NA') ? String(row['Latitude']) : null,
                    longitude: (row['Longitude'] && row['Longitude'] !== 'NA') ? String(row['Longitude']) : null,
                };
            }).filter(r => r.pincode && r.pincode.length === 6 && r.stateName);

            console.log(`[Import] Found ${validRecords.length} valid records`);

            // Use createMany for speed
            for (let i = 0; i < validRecords.length; i += BATCH_SIZE) {
                const batch = validRecords.slice(i, i + BATCH_SIZE);
                const res = await this.prisma.pincodeMaster.createMany({
                    data: batch,
                    skipDuplicates: true
                });
                created += res.count;
                if (created % 5000 === 0) console.log(`[Import] Imported ${created} pincodes...`);
            }

            const duration = (Date.now() - start) / 1000;
            return { message: `Successfully imported ${created} pincode records in ${duration.toFixed(2)}s` };

        } catch (error) {
            console.error('[Import] Fatal Error:', error);
            return { status: 'error', message: `Import failed: ${error.message}` };
        }
    }
}
