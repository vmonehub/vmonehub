-- CreateEnum
CREATE TYPE "NotificationKind" AS ENUM ('TENANT_CREATED', 'PAYMENT_PENDING', 'PAYMENT_RECEIVED');

-- CreateEnum
CREATE TYPE "TenantEmailMode" AS ENUM ('NONE', 'RESEND', 'WEBHOOK');

-- CreateEnum
CREATE TYPE "TenantWhatsappMode" AS ENUM ('NONE', 'META', 'WEBHOOK');

-- CreateEnum
CREATE TYPE "MessagingChannel" AS ENUM ('EMAIL', 'WHATSAPP');

-- CreateEnum
CREATE TYPE "DeliveryStatus" AS ENUM ('SUCCESS', 'FAILED');

-- AlterTable
ALTER TABLE "Invoice" ADD COLUMN     "discountAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN     "discountPercent" DECIMAL(14,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Tenant" ADD COLUMN     "pincode" TEXT;

-- CreateTable
CREATE TABLE "AppNotification" (
    "id" TEXT NOT NULL,
    "recipientUserId" TEXT NOT NULL,
    "recipientRole" "UserRole" NOT NULL,
    "kind" "NotificationKind" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "entityType" TEXT,
    "entityId" TEXT,
    "metadata" JSONB,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AppNotification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TenantMessagingConfig" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "emailEnabled" BOOLEAN NOT NULL DEFAULT false,
    "emailMode" "TenantEmailMode" NOT NULL DEFAULT 'NONE',
    "emailFromName" TEXT,
    "emailFromAddress" TEXT,
    "emailReplyTo" TEXT,
    "emailSubjectPrefix" TEXT,
    "emailWebhookUrl" TEXT,
    "emailApiKeyEnc" TEXT,
    "whatsappEnabled" BOOLEAN NOT NULL DEFAULT false,
    "whatsappMode" "TenantWhatsappMode" NOT NULL DEFAULT 'NONE',
    "whatsappBusinessPhone" TEXT,
    "whatsappPhoneNumberId" TEXT,
    "whatsappWebhookUrl" TEXT,
    "whatsappDefaultCountryCode" TEXT NOT NULL DEFAULT '91',
    "whatsappTokenEnc" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TenantMessagingConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvoiceShareLog" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "channel" "MessagingChannel" NOT NULL,
    "provider" TEXT NOT NULL,
    "recipient" TEXT NOT NULL,
    "status" "DeliveryStatus" NOT NULL,
    "errorMessage" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InvoiceShareLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AppNotification_recipientUserId_isRead_createdAt_idx" ON "AppNotification"("recipientUserId", "isRead", "createdAt");

-- CreateIndex
CREATE INDEX "AppNotification_kind_createdAt_idx" ON "AppNotification"("kind", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "TenantMessagingConfig_tenantId_key" ON "TenantMessagingConfig"("tenantId");

-- CreateIndex
CREATE INDEX "TenantMessagingConfig_tenantId_updatedAt_idx" ON "TenantMessagingConfig"("tenantId", "updatedAt");

-- CreateIndex
CREATE INDEX "InvoiceShareLog_tenantId_invoiceId_createdAt_idx" ON "InvoiceShareLog"("tenantId", "invoiceId", "createdAt");

-- AddForeignKey
ALTER TABLE "AppNotification" ADD CONSTRAINT "AppNotification_recipientUserId_fkey" FOREIGN KEY ("recipientUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TenantMessagingConfig" ADD CONSTRAINT "TenantMessagingConfig_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceShareLog" ADD CONSTRAINT "InvoiceShareLog_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceShareLog" ADD CONSTRAINT "InvoiceShareLog_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;
