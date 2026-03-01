/*
  Warnings:

  - You are about to drop the column `pincode` on the `Tenant` table. All the data in the column will be lost.
  - You are about to drop the `AppNotification` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `InvoiceShareLog` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `TenantMessagingConfig` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "AppNotification" DROP CONSTRAINT "AppNotification_recipientUserId_fkey";

-- DropForeignKey
ALTER TABLE "InvoiceShareLog" DROP CONSTRAINT "InvoiceShareLog_invoiceId_fkey";

-- DropForeignKey
ALTER TABLE "InvoiceShareLog" DROP CONSTRAINT "InvoiceShareLog_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "TenantMessagingConfig" DROP CONSTRAINT "TenantMessagingConfig_tenantId_fkey";

-- AlterTable
ALTER TABLE "Tenant" DROP COLUMN "pincode";

-- DropTable
DROP TABLE "AppNotification";

-- DropTable
DROP TABLE "InvoiceShareLog";

-- DropTable
DROP TABLE "TenantMessagingConfig";

-- DropEnum
DROP TYPE "DeliveryStatus";

-- DropEnum
DROP TYPE "MessagingChannel";

-- DropEnum
DROP TYPE "NotificationKind";

-- DropEnum
DROP TYPE "TenantEmailMode";

-- DropEnum
DROP TYPE "TenantWhatsappMode";
