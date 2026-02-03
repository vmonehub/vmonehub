-- AlterTable
ALTER TABLE "RemovedSalesExecutive" ADD COLUMN     "passwordHash" TEXT;

-- AlterTable
ALTER TABLE "SalesExecutive" ADD COLUMN     "email" TEXT,
ADD COLUMN     "phone" TEXT;
