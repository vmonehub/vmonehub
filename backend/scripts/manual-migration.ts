import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    try {
        console.log('Starting manual migration...');

        // 1. Create Enum (ignore if exists)
        try {
            await prisma.$executeRawUnsafe(`CREATE TYPE "PurchaseStatus" AS ENUM ('DRAFT', 'PENDING', 'PAID', 'PARTIAL', 'UNPAID', 'OVERDUE');`);
            console.log('✅ Created Enum PurchaseStatus');
        } catch (e: any) {
            if (e.message.includes('already exists')) {
                console.log('ℹ️ Enum PurchaseStatus already exists');
            } else {
                console.error('⚠️ Error creating Enum:', e.message);
            }
        }

        // 2. Create Purchase Table
        try {
            await prisma.$executeRawUnsafe(`
            CREATE TABLE "Purchase" (
                "id" TEXT NOT NULL,
                "tenantId" TEXT NOT NULL,
                "supplierId" TEXT NOT NULL,
                "invoiceNo" TEXT NOT NULL,
                "date" TIMESTAMP(3) NOT NULL,
                "dueDate" TIMESTAMP(3),
                "status" "PurchaseStatus" NOT NULL DEFAULT 'UNPAID',
                "paymentMode" TEXT,
                "paymentRef" TEXT,
                "subtotal" DECIMAL(65,30) NOT NULL,
                "taxAmount" DECIMAL(65,30) NOT NULL,
                "cgst" DECIMAL(65,30) NOT NULL DEFAULT 0,
                "sgst" DECIMAL(65,30) NOT NULL DEFAULT 0,
                "igst" DECIMAL(65,30) NOT NULL DEFAULT 0,
                "rounding" DECIMAL(65,30) NOT NULL DEFAULT 0,
                "totalAmount" DECIMAL(65,30) NOT NULL,
                "paidAmount" DECIMAL(65,30) NOT NULL DEFAULT 0,
                "balanceDue" DECIMAL(65,30) NOT NULL DEFAULT 0,
                "notes" TEXT,
                "attachmentUrl" TEXT,
                "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
                "updatedAt" TIMESTAMP(3) NOT NULL,

                CONSTRAINT "Purchase_pkey" PRIMARY KEY ("id")
            );
        `);
            console.log('✅ Created Table Purchase');

            // Indices
            await prisma.$executeRawUnsafe(`CREATE INDEX "Purchase_tenantId_idx" ON "Purchase"("tenantId");`);
            await prisma.$executeRawUnsafe(`CREATE INDEX "Purchase_supplierId_idx" ON "Purchase"("supplierId");`);

            // FKs
            await prisma.$executeRawUnsafe(`ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;`);
            await prisma.$executeRawUnsafe(`ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;`);

        } catch (e: any) {
            if (e.message.includes('already exists')) {
                console.log('ℹ️ Table Purchase already exists');
            } else {
                console.error('❌ Error creating Table Purchase:', e.message);
            }
        }

        // 3. Create PurchaseItem Table
        try {
            await prisma.$executeRawUnsafe(`
            CREATE TABLE "PurchaseItem" (
                "id" TEXT NOT NULL,
                "purchaseId" TEXT NOT NULL,
                "itemId" TEXT,
                "name" TEXT NOT NULL,
                "hsnCode" TEXT,
                "qty" DECIMAL(65,30) NOT NULL,
                "unitPrice" DECIMAL(65,30) NOT NULL,
                "taxRate" DECIMAL(65,30) NOT NULL,
                "taxAmount" DECIMAL(65,30) NOT NULL,
                "total" DECIMAL(65,30) NOT NULL,

                CONSTRAINT "PurchaseItem_pkey" PRIMARY KEY ("id")
            );
        `);
            console.log('✅ Created Table PurchaseItem');

            // FKs
            await prisma.$executeRawUnsafe(`ALTER TABLE "PurchaseItem" ADD CONSTRAINT "PurchaseItem_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Purchase"("id") ON DELETE CASCADE ON UPDATE CASCADE;`);
            await prisma.$executeRawUnsafe(`ALTER TABLE "PurchaseItem" ADD CONSTRAINT "PurchaseItem_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE SET NULL ON UPDATE CASCADE;`);

        } catch (e: any) {
            if (e.message.includes('already exists')) {
                console.log('ℹ️ Table PurchaseItem already exists');
            } else {
                console.error('❌ Error creating Table PurchaseItem:', e.message);
            }
        }

        console.log('Manual migration script completed.');

    } catch (error) {
        console.error('Script failed:', error);
    } finally {
        await prisma.$disconnect();
    }
}

main();
