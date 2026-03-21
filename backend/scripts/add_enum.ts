import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  try {
    await prisma.$executeRawUnsafe(`ALTER TYPE "UserRole" ADD VALUE 'TENANT_CA'`);
    console.log("Enum value added successfully.");
  } catch (e: any) {
    if (e.message && e.message.includes("already exists")) {
      console.log("Enum value already exists.");
    } else {
      console.error(e);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main();
