/*
  Warnings:

  - A unique constraint covering the columns `[linkToken]` on the table `PaymentRequest` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "PaymentRequest" ADD COLUMN     "linkExpiresAt" TIMESTAMP(3),
ADD COLUMN     "linkSentAt" TIMESTAMP(3),
ADD COLUMN     "linkToken" TEXT,
ADD COLUMN     "sentViaEmail" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "sentViaSMS" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Subscription" ADD COLUMN     "gstInclusive" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE UNIQUE INDEX "PaymentRequest_linkToken_key" ON "PaymentRequest"("linkToken");
