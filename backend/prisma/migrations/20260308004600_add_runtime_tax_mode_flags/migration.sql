-- Ensure runtime tax mode flags exist for tenant and branch scopes.
ALTER TABLE "Tenant"
ADD COLUMN IF NOT EXISTS "isRuntimeTaxModeEnabled" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Branch"
ADD COLUMN IF NOT EXISTS "isRuntimeTaxModeEnabled" BOOLEAN NOT NULL DEFAULT false;
