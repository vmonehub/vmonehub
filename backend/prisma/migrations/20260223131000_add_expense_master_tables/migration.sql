-- CreateTable
CREATE TABLE "ExpenseMaster" (
    "id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExpenseMaster_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TenantExpenseMaster" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "expenseMasterId" TEXT,
    "category" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TenantExpenseMaster_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ExpenseMaster_category_key" ON "ExpenseMaster"("category");

-- CreateIndex
CREATE UNIQUE INDEX "TenantExpenseMaster_tenantId_category_key" ON "TenantExpenseMaster"("tenantId", "category");

-- CreateIndex
CREATE INDEX "TenantExpenseMaster_tenantId_idx" ON "TenantExpenseMaster"("tenantId");

-- CreateIndex
CREATE INDEX "TenantExpenseMaster_expenseMasterId_idx" ON "TenantExpenseMaster"("expenseMasterId");

-- AddForeignKey
ALTER TABLE "TenantExpenseMaster" ADD CONSTRAINT "TenantExpenseMaster_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TenantExpenseMaster" ADD CONSTRAINT "TenantExpenseMaster_expenseMasterId_fkey" FOREIGN KEY ("expenseMasterId") REFERENCES "ExpenseMaster"("id") ON DELETE SET NULL ON UPDATE CASCADE;
