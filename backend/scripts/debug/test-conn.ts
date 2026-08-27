
import { PrismaClient } from '@prisma/client';
async function run() {
    const prisma = new PrismaClient();
    console.log('Connecting...');
    try {
        await prisma.$connect();
        console.log('Connected successfully!');
        const count = await prisma.user.count();
        console.log('User count:', count);
    } catch (e) {
        console.error('Connection failed:', e);
    } finally {
        await prisma.$disconnect();
    }
}
run();
