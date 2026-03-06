-- Global auth multi-tenant memberships.
CREATE TABLE "TenantUser" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "branchId" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TenantUser_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TenantUser_tenantId_userId_key" ON "TenantUser"("tenantId", "userId");
CREATE INDEX "TenantUser_userId_idx" ON "TenantUser"("userId");
CREATE INDEX "TenantUser_tenantId_role_idx" ON "TenantUser"("tenantId", "role");

ALTER TABLE "TenantUser"
ADD CONSTRAINT "TenantUser_tenantId_fkey"
FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TenantUser"
ADD CONSTRAINT "TenantUser_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TenantUser"
ADD CONSTRAINT "TenantUser_branchId_fkey"
FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill current single-tenant users into membership table.
INSERT INTO "TenantUser" (
    "id",
    "tenantId",
    "userId",
    "role",
    "branchId",
    "isDefault",
    "createdAt",
    "updatedAt"
)
SELECT
    CONCAT('legacy-', "id", '-', "tenantId") AS "id",
    "tenantId",
    "id" AS "userId",
    "role",
    "branchId",
    true AS "isDefault",
    COALESCE("createdAt", CURRENT_TIMESTAMP),
    CURRENT_TIMESTAMP
FROM "User"
WHERE "tenantId" IS NOT NULL
ON CONFLICT ("tenantId", "userId") DO NOTHING;
