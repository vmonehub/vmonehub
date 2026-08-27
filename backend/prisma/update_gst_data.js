"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
const STATE_CODE_MAP = {
    "JAMMU AND KASHMIR": "01",
    "HIMACHAL PRADESH": "02",
    "PUNJAB": "03",
    "CHANDIGARH": "04",
    "UTTARAKHAND": "05",
    "HARYANA": "06",
    "DELHI": "07",
    "RAJASTHAN": "08",
    "UTTAR PRADESH": "09",
    "BIHAR": "10",
    "SIKKIM": "11",
    "ARUNACHAL PRADESH": "12",
    "NAGALAND": "13",
    "MANIPUR": "14",
    "MIZORAM": "15",
    "TRIPURA": "16",
    "MEGHALAYA": "17",
    "ASSAM": "18",
    "WEST BENGAL": "19",
    "JHARKHAND": "20",
    "ODISHA": "21",
    "CHATTISGARH": "22",
    "MADHYA PRADESH": "23",
    "GUJARAT": "24",
    "DADRA AND NAGAR HAVELI AND DAMAN AND DIU": "26",
    "MAHARASHTRA": "27",
    "ANDHRA PRADESH": "37",
    "KARNATAKA": "29",
    "GOA": "30",
    "LAKSHADWEEP": "31",
    "KERALA": "32",
    "TAMIL NADU": "33",
    "PUDUCHERRY": "34",
    "ANDAMAN AND NICOBAR ISLANDS": "35",
    "TELANGANA": "36",
    "LADAKH": "38",
    "CHHATTISGARH": "22"
};
async function main() {
    console.log('Starting Update...');
    console.log('Updating HSN Rates to 18%...');
    const hsnUpdate = await prisma.hSNMaster.updateMany({
        data: { gstRate: 18.0 }
    });
    console.log(`Updated ${hsnUpdate.count} HSN records.`);
    console.log('Updating SAC Rates to 18%...');
    const sacUpdate = await prisma.sACMaster.updateMany({
        data: { gstRate: 18.0 }
    });
    console.log(`Updated ${sacUpdate.count} SAC records.`);
    console.log('Updating Pincode State Codes...');
    for (const [name, code] of Object.entries(STATE_CODE_MAP)) {
        const res = await prisma.pincodeMaster.updateMany({
            where: {
                stateName: {
                    equals: name,
                    mode: 'insensitive'
                }
            },
            data: { gstStateCode: code }
        });
        if (res.count > 0) {
            console.log(`Set Code ${code} for State '${name}': ${res.count} records`);
        }
    }
    console.log('Update Complete.');
}
main()
    .catch((e) => {
    console.error(e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
//# sourceMappingURL=update_gst_data.js.map