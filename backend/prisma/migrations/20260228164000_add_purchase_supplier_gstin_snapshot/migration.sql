-- Preserve supplier GSTIN on purchase rows for immutable invoice history
ALTER TABLE "Purchase"
ADD COLUMN IF NOT EXISTS "supplierGstinSnapshot" TEXT;
