-- DropForeignKey
ALTER TABLE "PaymentRequest" DROP CONSTRAINT "PaymentRequest_salesId_fkey";

-- AddForeignKey
ALTER TABLE "PaymentRequest" ADD CONSTRAINT "PaymentRequest_salesId_fkey" FOREIGN KEY ("salesId") REFERENCES "SalesExecutive"("id") ON DELETE CASCADE ON UPDATE CASCADE;
