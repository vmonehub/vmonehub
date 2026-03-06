-- Create enums for enterprise import pipeline
CREATE TYPE "ImportEntityType" AS ENUM ('INVENTORY', 'CUSTOMERS', 'SUPPLIERS');
CREATE TYPE "ImportStatus" AS ENUM ('ANALYZED', 'READY', 'PROCESSING', 'COMPLETED', 'FAILED', 'ROLLED_BACK');
CREATE TYPE "ImportRowAction" AS ENUM ('CREATED', 'UPDATED', 'SKIPPED', 'ERROR');

-- Add import tracking fields to core entities
ALTER TABLE "Customer" ADD COLUMN "importBatchId" TEXT;
ALTER TABLE "Item" ADD COLUMN "barcode" TEXT;
ALTER TABLE "Item" ADD COLUMN "importBatchId" TEXT;
ALTER TABLE "Supplier" ADD COLUMN "importBatchId" TEXT;

-- Create import log master table
CREATE TABLE "ImportLog" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "entityType" "ImportEntityType" NOT NULL,
    "fileName" TEXT NOT NULL,
    "filePath" TEXT,
    "sheetName" TEXT,
    "status" "ImportStatus" NOT NULL DEFAULT 'ANALYZED',
    "totalRows" INTEGER NOT NULL DEFAULT 0,
    "processedRows" INTEGER NOT NULL DEFAULT 0,
    "successRows" INTEGER NOT NULL DEFAULT 0,
    "errorRows" INTEGER NOT NULL DEFAULT 0,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "rolledBackAt" TIMESTAMP(3),
    "mapping" JSONB,
    "options" JSONB,
    "summary" JSONB,
    "createdById" TEXT,
    "rollbackById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ImportLog_pkey" PRIMARY KEY ("id")
);

-- Create row-level import audit table
CREATE TABLE "ImportRowLog" (
    "id" TEXT NOT NULL,
    "importLogId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "entityType" "ImportEntityType" NOT NULL,
    "rowNumber" INTEGER NOT NULL,
    "action" "ImportRowAction" NOT NULL DEFAULT 'SKIPPED',
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "entityId" TEXT,
    "rawData" JSONB,
    "normalizedData" JSONB,
    "beforeData" JSONB,
    "afterData" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ImportRowLog_pkey" PRIMARY KEY ("id")
);

-- Performance indexes for duplicate detection and import tracing
CREATE INDEX "Customer_tenantId_gstin_idx" ON "Customer"("tenantId", "gstin");
CREATE INDEX "Customer_tenantId_phone_idx" ON "Customer"("tenantId", "phone");
CREATE INDEX "Customer_tenantId_name_idx" ON "Customer"("tenantId", "name");

CREATE INDEX "Item_tenantId_sku_idx" ON "Item"("tenantId", "sku");
CREATE INDEX "Item_tenantId_barcode_idx" ON "Item"("tenantId", "barcode");
CREATE INDEX "Item_tenantId_name_hsnCode_idx" ON "Item"("tenantId", "name", "hsnCode");

CREATE INDEX "Supplier_tenantId_gstin_idx" ON "Supplier"("tenantId", "gstin");
CREATE INDEX "Supplier_tenantId_phone_idx" ON "Supplier"("tenantId", "phone");
CREATE INDEX "Supplier_tenantId_name_idx" ON "Supplier"("tenantId", "name");

CREATE INDEX "ImportLog_tenantId_entityType_createdAt_idx" ON "ImportLog"("tenantId", "entityType", "createdAt");
CREATE INDEX "ImportLog_tenantId_status_createdAt_idx" ON "ImportLog"("tenantId", "status", "createdAt");
CREATE INDEX "ImportLog_createdById_idx" ON "ImportLog"("createdById");
CREATE INDEX "ImportLog_rollbackById_idx" ON "ImportLog"("rollbackById");

CREATE INDEX "ImportRowLog_importLogId_rowNumber_idx" ON "ImportRowLog"("importLogId", "rowNumber");
CREATE INDEX "ImportRowLog_tenantId_entityType_createdAt_idx" ON "ImportRowLog"("tenantId", "entityType", "createdAt");
CREATE INDEX "ImportRowLog_tenantId_errorCode_createdAt_idx" ON "ImportRowLog"("tenantId", "errorCode", "createdAt");

-- Foreign keys
ALTER TABLE "ImportLog"
ADD CONSTRAINT "ImportLog_tenantId_fkey"
FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ImportLog"
ADD CONSTRAINT "ImportLog_createdById_fkey"
FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ImportLog"
ADD CONSTRAINT "ImportLog_rollbackById_fkey"
FOREIGN KEY ("rollbackById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ImportRowLog"
ADD CONSTRAINT "ImportRowLog_importLogId_fkey"
FOREIGN KEY ("importLogId") REFERENCES "ImportLog"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ImportRowLog"
ADD CONSTRAINT "ImportRowLog_tenantId_fkey"
FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
