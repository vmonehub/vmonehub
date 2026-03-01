-- Create stock layers for FIFO/FEFO/Batch-Lot valuation
CREATE TABLE "StockLayer" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "itemId" TEXT NOT NULL,
  "purchaseId" TEXT NOT NULL,
  "batchNo" TEXT,
  "lotNo" TEXT,
  "expiryDate" TIMESTAMP(3),
  "receivedAt" TIMESTAMP(3) NOT NULL,
  "initialQty" DECIMAL(14,2) NOT NULL,
  "remainingQty" DECIMAL(14,2) NOT NULL,
  "unitCost" DECIMAL(14,2) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "StockLayer_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "StockLayer_tenantId_itemId_idx" ON "StockLayer"("tenantId", "itemId");
CREATE INDEX "StockLayer_tenantId_itemId_remainingQty_idx" ON "StockLayer"("tenantId", "itemId", "remainingQty");
CREATE INDEX "StockLayer_tenantId_itemId_receivedAt_idx" ON "StockLayer"("tenantId", "itemId", "receivedAt");
CREATE INDEX "StockLayer_tenantId_itemId_expiryDate_idx" ON "StockLayer"("tenantId", "itemId", "expiryDate");

ALTER TABLE "StockLayer"
ADD CONSTRAINT "StockLayer_tenantId_fkey"
FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "StockLayer"
ADD CONSTRAINT "StockLayer_itemId_fkey"
FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "StockLayer"
ADD CONSTRAINT "StockLayer_purchaseId_fkey"
FOREIGN KEY ("purchaseId") REFERENCES "Purchase"("id") ON DELETE CASCADE ON UPDATE CASCADE;
