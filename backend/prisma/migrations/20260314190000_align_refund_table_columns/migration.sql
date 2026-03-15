-- Align Refund table with current Prisma model used by credit/debit note flows.
ALTER TABLE "Refund"
ADD COLUMN IF NOT EXISTS "debitNoteId" TEXT,
ADD COLUMN IF NOT EXISTS "reference" TEXT;

ALTER TABLE "Refund"
ALTER COLUMN "creditNoteId" DROP NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'Refund_debitNoteId_fkey'
  ) THEN
    ALTER TABLE "Refund"
      ADD CONSTRAINT "Refund_debitNoteId_fkey"
      FOREIGN KEY ("debitNoteId")
      REFERENCES "DebitNote"("id")
      ON DELETE CASCADE
      ON UPDATE CASCADE;
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS "Refund_debitNoteId_idx" ON "Refund"("debitNoteId");
