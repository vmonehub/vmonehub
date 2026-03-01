-- Add invoice-level cost/profit snapshot fields
ALTER TABLE "Invoice"
ADD COLUMN "costTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN "profitAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN "profitMarginPercent" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN "profitCostCoveragePercent" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN "profitIsEstimated" BOOLEAN NOT NULL DEFAULT true;

-- Add invoice-line cost/profit snapshot fields
ALTER TABLE "InvoiceItem"
ADD COLUMN "costUnitPrice" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN "costTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN "profitAmount" DECIMAL(14,2) NOT NULL DEFAULT 0;
