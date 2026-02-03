
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
async function main() {
    try {
        const hsnCount = await prisma.hSNMaster.count();
        console.log(`HSNMaster Count: ${hsnCount}`);
    } catch (e) { console.log("Error HSNMaster:", e.message); }

    try {
        const sacCount = await prisma.sACMaster.count();
        console.log(`SACMaster Count: ${sacCount}`);
    } catch (e) { console.log("Error SACMaster:", e.message); }

    try {
        const uqcCount = await prisma.uQCMaster.count();
        console.log(`UQCMaster Count: ${uqcCount}`);
    } catch (e) { console.log("Error UQCMaster:", e.message); }
}
main().finally(() => prisma.$disconnect());
