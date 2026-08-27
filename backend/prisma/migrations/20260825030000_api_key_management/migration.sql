-- API Key Management Table
-- Architecture Phase 3 — Platform Kernel
-- Enables public REST API access with scoped permissions

CREATE TABLE IF NOT EXISTS "ApiKey" (
  "id"          TEXT         NOT NULL DEFAULT gen_random_uuid()::text,
  "tenantId"    TEXT         NOT NULL,
  "name"        TEXT         NOT NULL,
  "keyHash"     TEXT         NOT NULL,
  "keyPrefix"   TEXT         NOT NULL,
  "scopes"      TEXT[]       NOT NULL DEFAULT '{}',
  "isActive"    BOOLEAN      NOT NULL DEFAULT true,
  "lastUsedAt"  TIMESTAMPTZ,
  "expiresAt"   TIMESTAMPTZ,
  "createdById" TEXT,
  "createdAt"   TIMESTAMPTZ  NOT NULL DEFAULT now(),
  "updatedAt"   TIMESTAMPTZ  NOT NULL DEFAULT now(),

  CONSTRAINT "ApiKey_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ApiKey_keyHash_key" UNIQUE ("keyHash"),
  CONSTRAINT "ApiKey_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE,
  CONSTRAINT "ApiKey_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS "ApiKey_tenantId_idx" ON "ApiKey"("tenantId");
CREATE INDEX IF NOT EXISTS "ApiKey_keyHash_idx" ON "ApiKey"("keyHash");

-- Auto-update updatedAt via trigger
CREATE OR REPLACE FUNCTION update_api_key_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW."updatedAt" = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS api_key_updated_at ON "ApiKey";
CREATE TRIGGER api_key_updated_at
  BEFORE UPDATE ON "ApiKey"
  FOR EACH ROW EXECUTE FUNCTION update_api_key_updated_at();
