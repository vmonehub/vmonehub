-- Add missing password reset fields expected by the Prisma schema.
ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "resetPasswordToken" TEXT,
ADD COLUMN IF NOT EXISTS "resetPasswordExpires" TIMESTAMP(3);
