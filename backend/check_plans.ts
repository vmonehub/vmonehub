
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    const plans = await prisma.plan.findMany({
        include: { pricing: true }
    });

    console.log('--- Current Plans ---');
    plans.forEach(p => {
        console.log(`Plan: ${p.name}`);
        console.log(`Desc: ${p.description}`);
        console.log(`Limits:`, (p.config as any)?.limits);
        console.log('-------------------');
    });
}

main()
    .catch(console.error)
    .finally(() => prisma.$disconnect());
