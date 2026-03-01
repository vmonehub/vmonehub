-- CreateTable
CREATE TABLE "SalesCommissionRule" (
    "id" TEXT NOT NULL,
    "salesId" TEXT NOT NULL,
    "action" "CommissionType" NOT NULL,
    "amount" DECIMAL(65,30) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SalesCommissionRule_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SalesCommissionRule_salesId_idx" ON "SalesCommissionRule"("salesId");

-- CreateIndex
CREATE UNIQUE INDEX "SalesCommissionRule_salesId_action_key" ON "SalesCommissionRule"("salesId", "action");

-- AddForeignKey
ALTER TABLE "SalesCommissionRule"
ADD CONSTRAINT "SalesCommissionRule_salesId_fkey"
FOREIGN KEY ("salesId") REFERENCES "SalesExecutive"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
