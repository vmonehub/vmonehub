-- Add dedicated productCode columns for reporting and faster filtering.
ALTER TABLE "Plan"
ADD COLUMN "productCode" TEXT NOT NULL DEFAULT 'VMBILLX';

UPDATE "Plan" p
SET "productCode" = COALESCE(
  NULLIF(UPPER(TRIM(COALESCE(p."config"->>'productCode', ''))), ''),
  'VMBILLX'
);

ALTER TABLE "Subscription"
ADD COLUMN "productCode" TEXT NOT NULL DEFAULT 'VMBILLX';

UPDATE "Subscription" s
SET "productCode" = COALESCE(
  NULLIF(UPPER(TRIM(COALESCE(s."planSnapshot"->>'productCode', ''))), ''),
  (
    SELECT p."productCode"
    FROM "Plan" p
    WHERE p."id" = s."planId"
  ),
  'VMBILLX'
);

ALTER TABLE "Tenant"
ADD COLUMN "productCode" TEXT NOT NULL DEFAULT 'VMBILLX';

UPDATE "Tenant" t
SET "productCode" = COALESCE(
  NULLIF(UPPER(TRIM(COALESCE(t."businessConfig"->>'selectedProductCode', ''))), ''),
  (
    SELECT s."productCode"
    FROM "Subscription" s
    WHERE s."tenantId" = t."id"
    LIMIT 1
  ),
  'VMBILLX'
);

ALTER TABLE "PaymentRequest"
ADD COLUMN "productCode" TEXT;

UPDATE "PaymentRequest" pr
SET "productCode" = COALESCE(
  NULLIF(UPPER(TRIM(COALESCE(pr."metadata"->>'productCode', ''))), ''),
  (
    SELECT t."productCode"
    FROM "Tenant" t
    WHERE t."id" = (pr."metadata"->>'tenantId')
    LIMIT 1
  )
)
WHERE pr."productCode" IS NULL;

ALTER TABLE "Commission"
ADD COLUMN "productCode" TEXT;

UPDATE "Commission" c
SET "productCode" = COALESCE(
  (
    SELECT t."productCode"
    FROM "Tenant" t
    WHERE t."id" = c."tenantId"
  ),
  (
    SELECT s."productCode"
    FROM "Subscription" s
    WHERE s."tenantId" = c."tenantId"
    LIMIT 1
  ),
  CASE WHEN c."description" ILIKE '%ERPX%' THEN 'ERPX' END
)
WHERE c."productCode" IS NULL;

CREATE INDEX "PaymentRequest_productCode_idx" ON "PaymentRequest"("productCode");
CREATE INDEX "Plan_productCode_isActive_idx" ON "Plan"("productCode", "isActive");
CREATE INDEX "Tenant_productCode_status_idx" ON "Tenant"("productCode", "status");
CREATE INDEX "Subscription_productCode_status_idx" ON "Subscription"("productCode", "status");
CREATE INDEX "Commission_productCode_type_status_idx" ON "Commission"("productCode", "type", "status");
