-- Add customer-level default bill discount settings
ALTER TABLE "Customer"
ADD COLUMN "defaultBillDiscountType" TEXT NOT NULL DEFAULT 'NONE',
ADD COLUMN "defaultBillDiscountValue" DECIMAL(14,2) NOT NULL DEFAULT 0;

-- Add inventory item-level default discount settings
ALTER TABLE "Item"
ADD COLUMN "defaultDiscountType" TEXT NOT NULL DEFAULT 'NONE',
ADD COLUMN "defaultDiscountValue" DECIMAL(14,2) NOT NULL DEFAULT 0;

-- Capture item-level discount breakdown on each invoice line
ALTER TABLE "InvoiceItem"
ADD COLUMN "discountType" TEXT NOT NULL DEFAULT 'NONE',
ADD COLUMN "discountValue" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN "discountAmount" DECIMAL(14,2) NOT NULL DEFAULT 0;
