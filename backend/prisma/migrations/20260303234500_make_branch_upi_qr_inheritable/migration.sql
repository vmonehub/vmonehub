-- Make branch QR toggle nullable so branch can inherit tenant QR preference
ALTER TABLE "Branch"
  ALTER COLUMN "upiQrEnabled" DROP DEFAULT,
  ALTER COLUMN "upiQrEnabled" DROP NOT NULL;

-- Backfill legacy default values to inherit when branch payment fields are empty
UPDATE "Branch"
SET "upiQrEnabled" = NULL
WHERE "upiQrEnabled" = true
  AND NULLIF(BTRIM(COALESCE("upiId", '')), '') IS NULL
  AND NULLIF(BTRIM(COALESCE("upiPayeeName", '')), '') IS NULL
  AND NULLIF(BTRIM(COALESCE("bankAccountName", '')), '') IS NULL
  AND NULLIF(BTRIM(COALESCE("bankAccountNumber", '')), '') IS NULL
  AND NULLIF(BTRIM(COALESCE("bankIFSC", '')), '') IS NULL
  AND NULLIF(BTRIM(COALESCE("bankName", '')), '') IS NULL
  AND NULLIF(BTRIM(COALESCE("bankBranch", '')), '') IS NULL;
