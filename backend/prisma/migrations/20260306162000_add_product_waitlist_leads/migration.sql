-- Persist VMOneHub root product waitlist submissions in platform backend.
CREATE TYPE "WaitlistLeadStatus" AS ENUM ('NEW', 'CONTACTED', 'CONVERTED', 'ARCHIVED');

CREATE TABLE "ProductWaitlistLead" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "productKey" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "company" TEXT,
    "sourceApp" TEXT NOT NULL DEFAULT 'vmonehub-root',
    "sourcePath" TEXT,
    "referrer" TEXT,
    "latestUserAgent" TEXT,
    "latestIpAddress" TEXT,
    "metadata" JSONB,
    "requestCount" INTEGER NOT NULL DEFAULT 1,
    "status" "WaitlistLeadStatus" NOT NULL DEFAULT 'NEW',
    "firstSubmittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSubmittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductWaitlistLead_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProductWaitlistLead_email_productKey_key"
ON "ProductWaitlistLead"("email", "productKey");

CREATE INDEX "ProductWaitlistLead_status_lastSubmittedAt_idx"
ON "ProductWaitlistLead"("status", "lastSubmittedAt");

CREATE INDEX "ProductWaitlistLead_productKey_createdAt_idx"
ON "ProductWaitlistLead"("productKey", "createdAt");
