-- Add richer customer profile fields from GST customer import template
ALTER TABLE "Customer"
ADD COLUMN "customerCode" TEXT,
ADD COLUMN "pan" TEXT,
ADD COLUMN "stateCode" TEXT,
ADD COLUMN "stateName" TEXT,
ADD COLUMN "creditLimit" DECIMAL(65,30),
ADD COLUMN "paymentDays" INTEGER,
ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;
