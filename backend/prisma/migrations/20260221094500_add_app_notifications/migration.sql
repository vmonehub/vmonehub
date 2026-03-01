-- Create notification kind enum
CREATE TYPE "NotificationKind" AS ENUM ('TENANT_CREATED', 'PAYMENT_PENDING', 'PAYMENT_RECEIVED');

-- Create table for user-scoped app notifications
CREATE TABLE "AppNotification" (
  "id" TEXT NOT NULL,
  "recipientUserId" TEXT NOT NULL,
  "recipientRole" "UserRole" NOT NULL,
  "kind" "NotificationKind" NOT NULL,
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "entityType" TEXT,
  "entityId" TEXT,
  "metadata" JSONB,
  "isRead" BOOLEAN NOT NULL DEFAULT false,
  "readAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "AppNotification_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AppNotification_recipientUserId_isRead_createdAt_idx"
  ON "AppNotification"("recipientUserId", "isRead", "createdAt");

CREATE INDEX "AppNotification_kind_createdAt_idx"
  ON "AppNotification"("kind", "createdAt");

ALTER TABLE "AppNotification"
  ADD CONSTRAINT "AppNotification_recipientUserId_fkey"
  FOREIGN KEY ("recipientUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
