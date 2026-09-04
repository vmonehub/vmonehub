import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
import * as jwt from 'jsonwebtoken';

async function main() {
    const user = await prisma.user.findFirst();
    if (!user) return console.log("No user");
    const token = jwt.sign({ sub: user.id, tenantId: user.tenantId }, process.env.JWT_SECRET || 'supersecret', { expiresIn: '1d' });
    
    const res = await fetch('http://localhost:4000/gst/summary', {
        headers: { 'Authorization': `Bearer ${token}` }
    });
    const data = await res.json();
    console.log("Status:", res.status);
    console.log("Data:", data);
}
main().catch(console.error).finally(() => prisma.$disconnect());
