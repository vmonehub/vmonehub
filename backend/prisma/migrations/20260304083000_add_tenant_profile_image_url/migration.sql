-- Store tenant business profile image (logo) reference/data for invoice rendering
ALTER TABLE "Tenant"
  ADD COLUMN IF NOT EXISTS "profileImageUrl" TEXT;
