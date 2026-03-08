-- Add missing invoice payment reference column used by invoice create flow
ALTER TABLE "Invoice"
ADD COLUMN IF NOT EXISTS "paymentRef" TEXT;

-- Add missing enums used by system alerts
DO $$
BEGIN
  CREATE TYPE "AlertSeverity" AS ENUM ('info', 'warning', 'critical');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

DO $$
BEGIN
  CREATE TYPE "AlertDisplayType" AS ENUM ('banner', 'popup', 'both');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

-- Add missing tables used by /system-alerts endpoints
CREATE TABLE IF NOT EXISTS "SystemAlert" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "severity" "AlertSeverity" NOT NULL,
  "displayType" "AlertDisplayType" NOT NULL,
  "forceLogout" BOOLEAN NOT NULL DEFAULT false,
  "countdownMinutes" INTEGER,
  "startTime" TIMESTAMP(3),
  "endTime" TIMESTAMP(3),
  "targetProduct" TEXT NOT NULL DEFAULT 'all',
  "targetTenants" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "isActive" BOOLEAN NOT NULL DEFAULT false,
  "isDeleted" BOOLEAN NOT NULL DEFAULT false,
  "createdByAdminId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SystemAlert_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "SystemAlertRead" (
  "id" TEXT NOT NULL,
  "alertId" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "shownAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "readAt" TIMESTAMP(3),
  CONSTRAINT "SystemAlertRead_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "SystemAlert_isActive_isDeleted_startTime_endTime_idx"
ON "SystemAlert" ("isActive", "isDeleted", "startTime", "endTime");

CREATE INDEX IF NOT EXISTS "SystemAlertRead_tenantId_idx"
ON "SystemAlertRead" ("tenantId");

CREATE UNIQUE INDEX IF NOT EXISTS "SystemAlertRead_alertId_tenantId_key"
ON "SystemAlertRead" ("alertId", "tenantId");

DO $$
BEGIN
  ALTER TABLE "SystemAlertRead"
  ADD CONSTRAINT "SystemAlertRead_alertId_fkey"
  FOREIGN KEY ("alertId") REFERENCES "SystemAlert"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;
