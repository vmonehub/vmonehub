CREATE TYPE "SettingScope" AS ENUM ('ADMIN', 'TENANT', 'SALES_EXECUTIVE');

CREATE TABLE "PlatformSetting" (
  "id" TEXT NOT NULL,
  "scope" "SettingScope" NOT NULL,
  "section" TEXT NOT NULL,
  "data" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "updatedById" TEXT,
  CONSTRAINT "PlatformSetting_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PlatformSetting_scope_section_key" ON "PlatformSetting"("scope", "section");
CREATE INDEX "PlatformSetting_scope_idx" ON "PlatformSetting"("scope");

ALTER TABLE "PlatformSetting"
ADD CONSTRAINT "PlatformSetting_updatedById_fkey"
FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
