-- Add invoice-level discount tracking
ALTER TABLE "Invoice"
ADD COLUMN "discountPercent" DECIMAL(65,30) NOT NULL DEFAULT 0,
ADD COLUMN "discountAmount" DECIMAL(65,30) NOT NULL DEFAULT 0;
