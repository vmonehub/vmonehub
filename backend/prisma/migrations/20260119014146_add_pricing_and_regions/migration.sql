/*
  Warnings:

  - You are about to drop the column `interval` on the `Plan` table. All the data in the column will be lost.
  - You are about to drop the column `price` on the `Plan` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "RegionType" AS ENUM ('RURAL', 'SEMI_URBAN', 'URBAN');

-- CreateEnum
CREATE TYPE "AddOnType" AS ENUM ('WHATSAPP_SHARING', 'POS_MODE', 'INVENTORY_ADVANCED', 'MULTI_BRANCH', 'BATCH_EXPIRY', 'E_INVOICE', 'WHATSAPP_REMINDERS');

-- AlterTable
ALTER TABLE "Plan" DROP COLUMN "interval",
DROP COLUMN "price";

-- AlterTable
ALTER TABLE "Subscription" ADD COLUMN     "region" "RegionType" NOT NULL DEFAULT 'RURAL';

-- CreateTable
CREATE TABLE "PlanPricing" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "region" "RegionType" NOT NULL,
    "price" DECIMAL(65,30) NOT NULL,
    "interval" TEXT NOT NULL DEFAULT 'YEARLY',

    CONSTRAINT "PlanPricing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AddOn" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "AddOnType" NOT NULL,
    "description" TEXT,
    "price" DECIMAL(65,30) NOT NULL,

    CONSTRAINT "AddOn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubscriptionAddOn" (
    "id" TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "addOnId" TEXT NOT NULL,
    "priceAtSubscription" DECIMAL(65,30) NOT NULL,

    CONSTRAINT "SubscriptionAddOn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommissionRule" (
    "id" TEXT NOT NULL,
    "region" "RegionType" NOT NULL,
    "action" TEXT NOT NULL,
    "amount" DECIMAL(65,30) NOT NULL,

    CONSTRAINT "CommissionRule_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PlanPricing_planId_region_interval_key" ON "PlanPricing"("planId", "region", "interval");

-- CreateIndex
CREATE UNIQUE INDEX "AddOn_type_key" ON "AddOn"("type");

-- CreateIndex
CREATE UNIQUE INDEX "CommissionRule_region_action_key" ON "CommissionRule"("region", "action");

-- AddForeignKey
ALTER TABLE "PlanPricing" ADD CONSTRAINT "PlanPricing_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionAddOn" ADD CONSTRAINT "SubscriptionAddOn_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "Subscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionAddOn" ADD CONSTRAINT "SubscriptionAddOn_addOnId_fkey" FOREIGN KEY ("addOnId") REFERENCES "AddOn"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
