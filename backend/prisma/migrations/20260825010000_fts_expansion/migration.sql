-- FTS EXPANSION MIGRATION (v2 - correct column names)
-- Architecture Phase 2 — Platform Maturity

-- Customer FTS
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "fts" tsvector
  GENERATED ALWAYS AS (
    to_tsvector('simple',
      COALESCE("name", '') || ' ' || COALESCE("email", '') || ' ' ||
      COALESCE("phone", '') || ' ' || COALESCE("gstin", '')
    )
  ) STORED;
CREATE INDEX IF NOT EXISTS "Customer_fts_idx" ON "Customer" USING GIN ("fts");

-- Supplier FTS
ALTER TABLE "Supplier" ADD COLUMN IF NOT EXISTS "fts" tsvector
  GENERATED ALWAYS AS (
    to_tsvector('simple',
      COALESCE("name", '') || ' ' || COALESCE("email", '') || ' ' ||
      COALESCE("phone", '') || ' ' || COALESCE("gstin", '')
    )
  ) STORED;
CREATE INDEX IF NOT EXISTS "Supplier_fts_idx" ON "Supplier" USING GIN ("fts");

-- Item FTS (no description column - uses name, category, sku, hsnCode)
ALTER TABLE "Item" ADD COLUMN IF NOT EXISTS "fts" tsvector
  GENERATED ALWAYS AS (
    to_tsvector('simple',
      COALESCE("name", '') || ' ' ||
      COALESCE("sku", '') || ' ' || COALESCE("hsnCode", '') || ' ' ||
      COALESCE("barcode", '')
    )
  ) STORED;
CREATE INDEX IF NOT EXISTS "Item_fts_idx" ON "Item" USING GIN ("fts");

-- Purchase FTS (invoiceNo + supplierGstinSnapshot)
ALTER TABLE "Purchase" ADD COLUMN IF NOT EXISTS "fts" tsvector
  GENERATED ALWAYS AS (
    to_tsvector('simple',
      COALESCE("invoiceNo", '') || ' ' || COALESCE("supplierGstinSnapshot", '')
    )
  ) STORED;
CREATE INDEX IF NOT EXISTS "Purchase_fts_idx" ON "Purchase" USING GIN ("fts");

-- Invoice FTS (rebuild from previous migration with correct columns only)
ALTER TABLE "Invoice" DROP COLUMN IF EXISTS "fts";
ALTER TABLE "Invoice" ADD COLUMN "fts" tsvector
  GENERATED ALWAYS AS (
    to_tsvector('simple',
      COALESCE("number", '') || ' ' || COALESCE("status"::text, '')
    )
  ) STORED;
CREATE INDEX IF NOT EXISTS "Invoice_fts_idx" ON "Invoice" USING GIN ("fts");
