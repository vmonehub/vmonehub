/*
  Warnings:

  - You are about to alter the column `taxTotal` on the `Invoice` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `taxRate` on the `InvoiceItem` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `cgst` on the `InvoiceItem` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `taxRate` on the `Item` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `taxAmount` on the `Purchase` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `paidAmount` on the `Purchase` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `unitPrice` on the `PurchaseItem` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `taxAmount` on the `PurchaseItem` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `pendingPayout` on the `RemovedSalesExecutive` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.

*/
-- AlterTable
ALTER TABLE "Invoice" ALTER COLUMN "taxTotal" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "InvoiceItem" ALTER COLUMN "taxRate" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "cgst" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "Item" ALTER COLUMN "taxRate" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "Purchase" ALTER COLUMN "taxAmount" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "paidAmount" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "PurchaseItem" ALTER COLUMN "unitPrice" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "taxAmount" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "RemovedSalesExecutive" ALTER COLUMN "pendingPayout" SET DATA TYPE DECIMAL(14,2);
