-- Snapshot-safe subscription config and dynamic override limits.
ALTER TABLE "Subscription"
ADD COLUMN "termYears" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "planSnapshot" JSONB;

ALTER TABLE "TenantOverride"
ADD COLUMN "overrideLimits" JSONB;
