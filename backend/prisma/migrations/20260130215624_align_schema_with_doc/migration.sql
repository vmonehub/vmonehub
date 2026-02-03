/*
  Warnings:

  - A unique constraint covering the columns `[employeeId]` on the table `SalesExecutive` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "OnboardingChoice" AS ENUM ('TRIAL', 'SUBSCRIPTION');

-- CreateEnum
CREATE TYPE "OnboardedBy" AS ENUM ('TENANT', 'ADMIN', 'SALES');

-- AlterEnum
ALTER TYPE "PaymentStatus" ADD VALUE 'REFUNDED';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "SubscriptionStatus" ADD VALUE 'TRIAL';
ALTER TYPE "SubscriptionStatus" ADD VALUE 'EXPIRED';

-- AlterTable
ALTER TABLE "SalesExecutive" ADD COLUMN     "activeTenantsCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "canOnboardTenants" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "department" TEXT,
ADD COLUMN     "designation" TEXT,
ADD COLUMN     "employeeId" TEXT,
ADD COLUMN     "forcePassChange" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "totalTenantsOnboarded" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Subscription" ADD COLUMN     "amountPaid" DECIMAL(65,30),
ADD COLUMN     "autoRenew" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "paymentMethod" TEXT,
ADD COLUMN     "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "transactionId" TEXT;

-- AlterTable
ALTER TABLE "Tenant" ADD COLUMN     "canCreateInvoice" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "isTrial" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "onboardedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "onboardedBy" "OnboardedBy" NOT NULL DEFAULT 'TENANT',
ADD COLUMN     "onboardedById" TEXT,
ADD COLUMN     "onboardingChoice" "OnboardingChoice" NOT NULL DEFAULT 'TRIAL',
ADD COLUMN     "trialEndDate" TIMESTAMP(3),
ADD COLUMN     "trialExpired" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "trialStartDate" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "isVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "lastLogin" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "SalesExecutive_employeeId_key" ON "SalesExecutive"("employeeId");
