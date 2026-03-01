-- Create enum for commission calculation type
DO $$
BEGIN
  CREATE TYPE "CommissionCalcType" AS ENUM ('FIXED', 'PERCENTAGE');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

-- Add calc type to per-sales rules
ALTER TABLE "SalesCommissionRule"
ADD COLUMN IF NOT EXISTS "calcType" "CommissionCalcType" NOT NULL DEFAULT 'FIXED';
