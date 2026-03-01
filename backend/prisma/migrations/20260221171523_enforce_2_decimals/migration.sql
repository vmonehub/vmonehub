/*
  Warnings:

  - You are about to alter the column `price` on the `AddOn` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `priceMonthly` on the `AddOn` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `priceYearly` on the `AddOn` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `amount` on the `Commission` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `amount` on the `CommissionRule` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `value` on the `Coupon` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `creditLimit` on the `Customer` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `amount` on the `CustomerLedger` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `amount` on the `Expense` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `gstRate` on the `HSNMaster` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to drop the column `discountAmount` on the `Invoice` table. All the data in the column will be lost.
  - You are about to drop the column `discountPercent` on the `Invoice` table. All the data in the column will be lost.
  - You are about to alter the column `subtotal` on the `Invoice` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `grandTotal` on the `Invoice` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `amountPaid` on the `Invoice` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `balanceDue` on the `Invoice` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `cgstTotal` on the `Invoice` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `igstTotal` on the `Invoice` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `sgstTotal` on the `Invoice` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `quantity` on the `InvoiceItem` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `unitPrice` on the `InvoiceItem` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `total` on the `InvoiceItem` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `igst` on the `InvoiceItem` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `sgst` on the `InvoiceItem` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `price` on the `Item` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `stock` on the `Item` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `conversionFactor` on the `Item` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `lowStockThreshold` on the `Item` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `amount` on the `Payment` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `amount` on the `PaymentRequest` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `totalAmount` on the `PaymentRequest` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `amount` on the `Payout` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `monthlyPrice` on the `Plan` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `yearlyPrice` on the `Plan` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `price` on the `PlanPricing` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `subtotal` on the `Purchase` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `cgst` on the `Purchase` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `sgst` on the `Purchase` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `igst` on the `Purchase` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `rounding` on the `Purchase` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `totalAmount` on the `Purchase` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `balanceDue` on the `Purchase` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `qty` on the `PurchaseItem` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `taxRate` on the `PurchaseItem` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `total` on the `PurchaseItem` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `amount` on the `PurchasePayment` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `totalEarnings` on the `RemovedSalesExecutive` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `totalCommissions` on the `RemovedSalesExecutive` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `gstRate` on the `SACMaster` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `amount` on the `SalesCommissionRule` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `totalEarnings` on the `SalesExecutive` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `pendingPayout` on the `SalesExecutive` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `quantity` on the `StockAdjustment` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `amountPaid` on the `Subscription` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.
  - You are about to alter the column `priceAtSubscription` on the `SubscriptionAddOn` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(14,2)`.

*/
-- AlterTable
ALTER TABLE "AddOn" ALTER COLUMN "price" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "priceMonthly" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "priceYearly" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "Commission" ALTER COLUMN "amount" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "CommissionRule" ALTER COLUMN "amount" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "Coupon" ALTER COLUMN "value" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "Customer" ADD COLUMN     "accountNumber" TEXT,
ADD COLUMN     "bankName" TEXT,
ADD COLUMN     "contactPerson" TEXT,
ADD COLUMN     "ifscCode" TEXT,
ALTER COLUMN "creditLimit" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "CustomerLedger" ALTER COLUMN "amount" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "Expense" ALTER COLUMN "amount" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "HSNMaster" ALTER COLUMN "gstRate" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "Invoice" DROP COLUMN "discountAmount",
DROP COLUMN "discountPercent",
ALTER COLUMN "subtotal" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "grandTotal" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "amountPaid" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "balanceDue" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "cgstTotal" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "igstTotal" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "sgstTotal" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "InvoiceItem" ALTER COLUMN "quantity" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "unitPrice" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "total" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "igst" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "sgst" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "Item" ALTER COLUMN "price" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "stock" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "conversionFactor" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "lowStockThreshold" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "Payment" ALTER COLUMN "amount" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "PaymentRequest" ALTER COLUMN "amount" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "totalAmount" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "Payout" ALTER COLUMN "amount" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "Plan" ALTER COLUMN "monthlyPrice" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "yearlyPrice" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "PlanPricing" ALTER COLUMN "price" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "Purchase" ALTER COLUMN "subtotal" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "cgst" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "sgst" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "igst" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "rounding" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "totalAmount" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "balanceDue" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "PurchaseItem" ALTER COLUMN "qty" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "taxRate" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "total" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "PurchasePayment" ALTER COLUMN "amount" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "RemovedSalesExecutive" ALTER COLUMN "totalEarnings" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "totalCommissions" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "SACMaster" ALTER COLUMN "gstRate" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "SalesCommissionRule" ALTER COLUMN "amount" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "SalesExecutive" ADD COLUMN     "locality" TEXT,
ALTER COLUMN "totalEarnings" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "pendingPayout" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "StockAdjustment" ALTER COLUMN "quantity" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "Subscription" ALTER COLUMN "amountPaid" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "SubscriptionAddOn" ALTER COLUMN "priceAtSubscription" SET DATA TYPE DECIMAL(14,2);

-- AlterTable
ALTER TABLE "Supplier" ADD COLUMN     "accountNumber" TEXT,
ADD COLUMN     "bankName" TEXT,
ADD COLUMN     "contactPerson" TEXT,
ADD COLUMN     "ifscCode" TEXT,
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "pan" TEXT,
ADD COLUMN     "paymentDays" INTEGER,
ADD COLUMN     "stateCode" TEXT,
ADD COLUMN     "stateName" TEXT;

-- AlterTable
ALTER TABLE "Tenant" ADD COLUMN     "locality" TEXT,
ADD COLUMN     "pincode" TEXT;

-- CreateTable
CREATE TABLE "GstStateMaster" (
    "state_code" VARCHAR(2) NOT NULL,
    "state_name" VARCHAR(100) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GstStateMaster_pkey" PRIMARY KEY ("state_code")
);
