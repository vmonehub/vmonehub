CREATE TYPE "GlobalRole" AS ENUM ('SUPER_ADMIN', 'SALES_EXECUTIVE', 'USER');
CREATE TYPE "TenantRole" AS ENUM ('ADMIN', 'USER', 'CA', 'GUEST');

ALTER TABLE "User" ALTER COLUMN "role" TYPE "GlobalRole" USING (
  CASE 
    WHEN "role"::text = 'SUPER_ADMIN' THEN 'SUPER_ADMIN'::"GlobalRole"
    WHEN "role"::text = 'SALES_EXECUTIVE' THEN 'SALES_EXECUTIVE'::"GlobalRole"
    ELSE 'USER'::"GlobalRole"
  END
);

ALTER TABLE "TenantUser" ALTER COLUMN "role" TYPE "TenantRole" USING (
  CASE 
    WHEN "role"::text = 'TENANT_ADMIN' THEN 'ADMIN'::"TenantRole"
    WHEN "role"::text = 'TENANT_CA' THEN 'CA'::"TenantRole"
    WHEN "role"::text = 'SUPER_ADMIN' THEN 'ADMIN'::"TenantRole"
    ELSE 'USER'::"TenantRole"
  END
);

ALTER TABLE "AppNotification" ALTER COLUMN "recipientRole" TYPE "GlobalRole" USING (
  CASE 
    WHEN "recipientRole"::text = 'SUPER_ADMIN' THEN 'SUPER_ADMIN'::"GlobalRole"
    WHEN "recipientRole"::text = 'SALES_EXECUTIVE' THEN 'SALES_EXECUTIVE'::"GlobalRole"
    ELSE 'USER'::"GlobalRole"
  END
);

DROP TYPE "UserRole";
