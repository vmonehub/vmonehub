-- DropForeignKey
ALTER TABLE "Commission" DROP CONSTRAINT "Commission_salesId_fkey";

-- DropForeignKey
ALTER TABLE "Payout" DROP CONSTRAINT "Payout_salesId_fkey";

-- DropForeignKey
ALTER TABLE "SalesActivation" DROP CONSTRAINT "SalesActivation_salesId_fkey";

-- AddForeignKey
ALTER TABLE "SalesActivation" ADD CONSTRAINT "SalesActivation_salesId_fkey" FOREIGN KEY ("salesId") REFERENCES "SalesExecutive"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Commission" ADD CONSTRAINT "Commission_salesId_fkey" FOREIGN KEY ("salesId") REFERENCES "SalesExecutive"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payout" ADD CONSTRAINT "Payout_salesId_fkey" FOREIGN KEY ("salesId") REFERENCES "SalesExecutive"("id") ON DELETE CASCADE ON UPDATE CASCADE;
