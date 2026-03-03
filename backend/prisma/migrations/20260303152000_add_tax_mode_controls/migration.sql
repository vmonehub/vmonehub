-- Add tenant/branch tax mode controls and invoice tax-mode snapshot
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'TaxMode') THEN
    CREATE TYPE "TaxMode" AS ENUM ('GST', 'NON_GST');
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'NonGstBillingMode') THEN
    CREATE TYPE "NonGstBillingMode" AS ENUM ('CUSTOMER_OPTIONAL', 'CUSTOMER_DISABLED');
  END IF;
END $$;

ALTER TABLE "Tenant"
  ADD COLUMN IF NOT EXISTS "defaultTaxMode" "TaxMode" NOT NULL DEFAULT 'GST';

ALTER TABLE "Branch"
  ADD COLUMN IF NOT EXISTS "taxMode" "TaxMode",
  ADD COLUMN IF NOT EXISTS "nonGstBillingMode" "NonGstBillingMode" NOT NULL DEFAULT 'CUSTOMER_OPTIONAL';

ALTER TABLE "Invoice"
  ADD COLUMN IF NOT EXISTS "taxMode" "TaxMode" NOT NULL DEFAULT 'GST';

-- Backfill invoice tax mode from tenant default where possible
UPDATE "Invoice" i
SET "taxMode" = COALESCE(t."defaultTaxMode", 'GST')
FROM "Tenant" t
WHERE i."tenantId" = t."id"
  AND i."taxMode" IS DISTINCT FROM COALESCE(t."defaultTaxMode", 'GST');
