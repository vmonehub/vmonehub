-- ============================================================
-- POSTGRESQL ROW-LEVEL SECURITY (RLS) — TENANT ISOLATION
-- Architecture Phase 2 — Platform Maturity
--
-- STRATEGY:
--   1. Enable RLS on all tenant-scoped tables
--   2. Create a policy that only shows rows matching the current
--      application.tenant_id setting (set per-request in PrismaService)
--   3. The application DB role bypasses RLS (superuser / app-owner)
--      Only the restricted "app_tenant" role is enforced
--
-- NOTE: This migration is ADDITIVE and SAFE in development.
--   In production, ensure DATABASE_URL uses a restricted role.
-- ============================================================

-- Create restricted application role if not exists
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'app_tenant') THEN
    CREATE ROLE app_tenant;
  END IF;
END
$$;

-- Create a helper function to get current tenant ID from session variable
CREATE OR REPLACE FUNCTION current_tenant_id() RETURNS TEXT AS $$
  SELECT current_setting('app.tenant_id', true);
$$ LANGUAGE sql STABLE;

-- ── Enable RLS on core tenant-scoped tables ────────────────────────────────

ALTER TABLE "Invoice" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation" ON "Invoice";
CREATE POLICY "tenant_isolation" ON "Invoice"
  USING ("tenantId" = current_tenant_id() OR current_user = current_database() OR pg_has_role(current_user, 'superuser', 'usage'));

ALTER TABLE "Customer" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation" ON "Customer";
CREATE POLICY "tenant_isolation" ON "Customer"
  USING ("tenantId" = current_tenant_id() OR current_user = current_database() OR pg_has_role(current_user, 'superuser', 'usage'));

ALTER TABLE "Supplier" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation" ON "Supplier";
CREATE POLICY "tenant_isolation" ON "Supplier"
  USING ("tenantId" = current_tenant_id() OR current_user = current_database() OR pg_has_role(current_user, 'superuser', 'usage'));

ALTER TABLE "Item" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation" ON "Item";
CREATE POLICY "tenant_isolation" ON "Item"
  USING ("tenantId" = current_tenant_id() OR current_user = current_database() OR pg_has_role(current_user, 'superuser', 'usage'));

ALTER TABLE "Purchase" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation" ON "Purchase";
CREATE POLICY "tenant_isolation" ON "Purchase"
  USING ("tenantId" = current_tenant_id() OR current_user = current_database() OR pg_has_role(current_user, 'superuser', 'usage'));

ALTER TABLE "Payment" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation" ON "Payment";
CREATE POLICY "tenant_isolation" ON "Payment"
  USING ("tenantId" = current_tenant_id() OR current_user = current_database() OR pg_has_role(current_user, 'superuser', 'usage'));

ALTER TABLE "Expense" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation" ON "Expense";
CREATE POLICY "tenant_isolation" ON "Expense"
  USING ("tenantId" = current_tenant_id() OR current_user = current_database() OR pg_has_role(current_user, 'superuser', 'usage'));

ALTER TABLE "Account" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation" ON "Account";
CREATE POLICY "tenant_isolation" ON "Account"
  USING ("tenantId" = current_tenant_id() OR current_user = current_database() OR pg_has_role(current_user, 'superuser', 'usage'));

ALTER TABLE "JournalEntry" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation" ON "JournalEntry";
CREATE POLICY "tenant_isolation" ON "JournalEntry"
  USING ("tenantId" = current_tenant_id() OR current_user = current_database() OR pg_has_role(current_user, 'superuser', 'usage'));

ALTER TABLE "AuditLog" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation" ON "AuditLog";
CREATE POLICY "tenant_isolation" ON "AuditLog"
  USING ("tenantId" = current_tenant_id() OR "tenantId" IS NULL OR current_user = current_database() OR pg_has_role(current_user, 'superuser', 'usage'));

-- ── Grant restricted role access to the tables ─────────────────────────────
GRANT SELECT, INSERT, UPDATE, DELETE ON "Invoice" TO app_tenant;
GRANT SELECT, INSERT, UPDATE, DELETE ON "Customer" TO app_tenant;
GRANT SELECT, INSERT, UPDATE, DELETE ON "Supplier" TO app_tenant;
GRANT SELECT, INSERT, UPDATE, DELETE ON "Item" TO app_tenant;
GRANT SELECT, INSERT, UPDATE, DELETE ON "Purchase" TO app_tenant;
GRANT SELECT, INSERT, UPDATE, DELETE ON "Payment" TO app_tenant;
GRANT SELECT, INSERT, UPDATE, DELETE ON "Expense" TO app_tenant;
GRANT SELECT, INSERT, UPDATE, DELETE ON "Account" TO app_tenant;
GRANT SELECT, INSERT, UPDATE, DELETE ON "JournalEntry" TO app_tenant;
GRANT SELECT, INSERT ON "AuditLog" TO app_tenant;
