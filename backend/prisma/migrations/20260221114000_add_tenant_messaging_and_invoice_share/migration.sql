CREATE TYPE "TenantEmailMode" AS ENUM ('NONE', 'RESEND', 'WEBHOOK');
CREATE TYPE "TenantWhatsappMode" AS ENUM ('NONE', 'META', 'WEBHOOK');
CREATE TYPE "MessagingChannel" AS ENUM ('EMAIL', 'WHATSAPP');
CREATE TYPE "DeliveryStatus" AS ENUM ('SUCCESS', 'FAILED');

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

CREATE UNIQUE INDEX "TenantMessagingConfig_tenantId_key"
  ON "TenantMessagingConfig"("tenantId");

CREATE INDEX "TenantMessagingConfig_tenantId_updatedAt_idx"
  ON "TenantMessagingConfig"("tenantId", "updatedAt");

CREATE INDEX "InvoiceShareLog_tenantId_invoiceId_createdAt_idx"
  ON "InvoiceShareLog"("tenantId", "invoiceId", "createdAt");

ALTER TABLE "TenantMessagingConfig"
  ADD CONSTRAINT "TenantMessagingConfig_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "InvoiceShareLog"
  ADD CONSTRAINT "InvoiceShareLog_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "InvoiceShareLog"
  ADD CONSTRAINT "InvoiceShareLog_invoiceId_fkey"
  FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;
