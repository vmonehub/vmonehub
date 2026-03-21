-- Backfill any legacy payment requests that still have no inferred product code.
UPDATE "PaymentRequest"
SET "productCode" = 'VMBILLX'
WHERE "productCode" IS NULL;
