-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AddOnType" ADD VALUE 'EXTRA_USER';
ALTER TYPE "AddOnType" ADD VALUE 'CLOUD_BACKUP';
ALTER TYPE "AddOnType" ADD VALUE 'TALLY_EXPORT';
ALTER TYPE "AddOnType" ADD VALUE 'INVOICE_PACK_1000';
ALTER TYPE "AddOnType" ADD VALUE 'INVOICE_PACK_5000';

-- CreateTable
CREATE TABLE "PincodeMaster" (
    "id" TEXT NOT NULL,
    "pincode" TEXT NOT NULL,
    "circleName" TEXT,
    "regionName" TEXT,
    "divisionName" TEXT,
    "officeName" TEXT,
    "officeType" TEXT,
    "deliveryStatus" TEXT,
    "district" TEXT,
    "stateName" TEXT,
    "gstStateCode" TEXT,
    "latitude" TEXT,
    "longitude" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PincodeMaster_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PincodeMaster_pincode_idx" ON "PincodeMaster"("pincode");

-- CreateIndex
CREATE INDEX "PincodeMaster_stateName_idx" ON "PincodeMaster"("stateName");

-- CreateIndex
CREATE INDEX "PincodeMaster_district_idx" ON "PincodeMaster"("district");
