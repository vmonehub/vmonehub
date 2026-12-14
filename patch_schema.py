import re

with open("backend/prisma/schema.prisma", "r") as f:
    content = f.read()

# Add UserSession relation to User
if "sessions                UserSession[]" not in content:
    content = content.replace(
        "ApiKey                  ApiKey[]",
        "ApiKey                  ApiKey[]\n  sessions                UserSession[]"
    )

# Add permissions relation to Product
if "permissions       Permission[]" not in content:
    content = content.replace(
        "tenantRoles       TenantProductRole[]",
        "tenantRoles       TenantProductRole[]\n  permissions       Permission[]"
    )

# Append new models
new_models = """

model UserSession {
  id         String    @id @default(uuid())
  userId     String
  user       User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt  DateTime  @default(now())
  expiresAt  DateTime
  revokedAt  DateTime?
  lastUsedAt DateTime?
  userAgent  String?
  ipAddress  String?

  @@index([userId, revokedAt])
  @@index([expiresAt])
}

model Permission {
  id             String           @id @default(uuid())
  name           String           @unique
  description    String?
  productId      String?          
  product        Product?         @relation(fields: [productId], references: [id], onDelete: Cascade)
  createdAt      DateTime         @default(now())
  updatedAt      DateTime         @updatedAt
  RolePermission RolePermission[]

  @@index([productId])
}

model RolePermission {
  id           String     @id @default(uuid())
  role         String
  permissionId String
  permission   Permission @relation(fields: [permissionId], references: [id], onDelete: Cascade)
  createdAt    DateTime   @default(now())

  @@unique([role, permissionId])
  @@index([role])
}
"""

if "model UserSession" not in content:
    content += new_models

with open("backend/prisma/schema.prisma", "w") as f:
    f.write(content)

