-- Add item-level costing columns for tenant-selectable valuation methods
ALTER TABLE "Item"
ADD COLUMN "averageCost" DECIMAL(14,2),
ADD COLUMN "standardCost" DECIMAL(14,2);
