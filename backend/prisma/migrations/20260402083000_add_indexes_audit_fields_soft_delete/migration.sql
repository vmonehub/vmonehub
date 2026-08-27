-- Migration: Add database indexes, audit fields, soft delete, and Payment tenantId
-- This covers: #12 (indexes), #11 (audit fields), #14 (soft delete), #13 (Payment tenantId)

-- =============================================
-- 1. INVOICE - Add audit fields and indexes
-- =============================================
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "createdById" TEXT;
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "updatedById" TEXT;

CREATE INDEX IF NOT EXISTS "Invoice_tenantId_date_idx" ON "Invoice"("tenantId", "date");
CREATE INDEX IF NOT EXISTS "Invoice_tenantId_status_idx" ON "Invoice"("tenantId", "status");
CREATE INDEX IF NOT EXISTS "Invoice_tenantId_paymentStatus_idx" ON "Invoice"("tenantId", "paymentStatus");
CREATE INDEX IF NOT EXISTS "Invoice_tenantId_customerId_idx" ON "Invoice"("tenantId", "customerId");
CREATE INDEX IF NOT EXISTS "Invoice_createdById_idx" ON "Invoice"("createdById");

-- Add foreign key constraints for Invoice audit fields
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL;
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_updatedById_fkey"
  FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL;

-- =============================================
-- 2. PAYMENT - Add tenantId, createdBy, indexes
-- =============================================
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "tenantId" TEXT;
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "createdById" TEXT;

-- Backfill tenantId from Invoice
UPDATE "Payment" p SET "tenantId" = i."tenantId"
FROM "Invoice" i WHERE p."invoiceId" = i.id AND p."tenantId" IS NULL;

-- Make tenantId NOT NULL after backfill
ALTER TABLE "Payment" ALTER COLUMN "tenantId" SET NOT NULL;

CREATE INDEX IF NOT EXISTS "Payment_tenantId_idx" ON "Payment"("tenantId");
CREATE INDEX IF NOT EXISTS "Payment_invoiceId_paidAt_idx" ON "Payment"("invoiceId", "paidAt");
CREATE INDEX IF NOT EXISTS "Payment_createdById_idx" ON "Payment"("createdById");

ALTER TABLE "Payment" ADD CONSTRAINT "Payment_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL;

-- =============================================
-- 3. CUSTOMER - Add audit fields and index
-- =============================================
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "createdById" TEXT;
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "updatedById" TEXT;

CREATE INDEX IF NOT EXISTS "Customer_tenantId_isActive_idx" ON "Customer"("tenantId", "isActive");

ALTER TABLE "Customer" ADD CONSTRAINT "Customer_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL;
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_updatedById_fkey"
  FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL;

-- =============================================
-- 4. ITEM - Add soft delete and audit fields
-- =============================================
ALTER TABLE "Item" ADD COLUMN IF NOT EXISTS "createdById" TEXT;
ALTER TABLE "Item" ADD COLUMN IF NOT EXISTS "updatedById" TEXT;
ALTER TABLE "Item" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "Item_tenantId_isActive_idx" ON "Item"("tenantId", "isActive");
CREATE INDEX IF NOT EXISTS "Item_deletedAt_idx" ON "Item"("deletedAt");

ALTER TABLE "Item" ADD CONSTRAINT "Item_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL;
ALTER TABLE "Item" ADD CONSTRAINT "Item_updatedById_fkey"
  FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL;

-- =============================================
-- 5. PURCHASE - Add audit fields and date index
-- =============================================
ALTER TABLE "Purchase" ADD COLUMN IF NOT EXISTS "createdById" TEXT;
ALTER TABLE "Purchase" ADD COLUMN IF NOT EXISTS "updatedById" TEXT;

CREATE INDEX IF NOT EXISTS "Purchase_tenantId_date_idx" ON "Purchase"("tenantId", "date");
CREATE INDEX IF NOT EXISTS "Purchase_tenantId_status_idx" ON "Purchase"("tenantId", "status");

ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL;
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_updatedById_fkey"
  FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL;

-- =============================================
-- 6. EXPENSE - Add audit fields and date index
-- =============================================
ALTER TABLE "Expense" ADD COLUMN IF NOT EXISTS "createdById" TEXT;

CREATE INDEX IF NOT EXISTS "Expense_tenantId_date_idx" ON "Expense"("tenantId", "date");

ALTER TABLE "Expense" ADD CONSTRAINT "Expense_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL;

-- =============================================
-- 7. SUPPLIER - Add audit fields and index
-- =============================================
ALTER TABLE "Supplier" ADD COLUMN IF NOT EXISTS "createdById" TEXT;
ALTER TABLE "Supplier" ADD COLUMN IF NOT EXISTS "updatedById" TEXT;

CREATE INDEX IF NOT EXISTS "Supplier_tenantId_isActive_idx" ON "Supplier"("tenantId", "isActive");

ALTER TABLE "Supplier" ADD CONSTRAINT "Supplier_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL;
ALTER TABLE "Supplier" ADD CONSTRAINT "Supplier_updatedById_fkey"
  FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL;

-- =============================================
-- 8. AUDIT_LOG - Add tenantId and indexes
-- =============================================
ALTER TABLE "AuditLog" ADD COLUMN IF NOT EXISTS "tenantId" TEXT;

CREATE INDEX IF NOT EXISTS "AuditLog_tenantId_idx" ON "AuditLog"("tenantId");
CREATE INDEX IF NOT EXISTS "AuditLog_entity_entityId_idx" ON "AuditLog"("entity", "entityId");
CREATE INDEX IF NOT EXISTS "AuditLog_userId_idx" ON "AuditLog"("userId");
CREATE INDEX IF NOT EXISTS "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");
