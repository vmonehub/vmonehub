/*
  Warnings:

  - The `status` column on the `SalesExecutive` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- CreateEnum
CREATE TYPE "SalesStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'REMOVED');

-- AlterTable
ALTER TABLE "SalesExecutive" ADD COLUMN     "inactivatedAt" TIMESTAMP(3),
ADD COLUMN     "inactivatedBy" TEXT,
ADD COLUMN     "inactiveReason" TEXT,
DROP COLUMN "status",
ADD COLUMN     "status" "SalesStatus" NOT NULL DEFAULT 'ACTIVE';

-- CreateTable
CREATE TABLE "RemovedSalesExecutive" (
    "id" TEXT NOT NULL,
    "originalId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "totalEarnings" DECIMAL(65,30) NOT NULL,
    "pendingPayout" DECIMAL(65,30) NOT NULL,
    "totalActivations" INTEGER NOT NULL,
    "totalCommissions" DECIMAL(65,30) NOT NULL,
    "removedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "removedBy" TEXT NOT NULL,
    "removalReason" TEXT,
    "activationsData" JSONB,
    "commissionsData" JSONB,
    "payoutsData" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RemovedSalesExecutive_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RemovedSalesExecutive_originalId_key" ON "RemovedSalesExecutive"("originalId");
