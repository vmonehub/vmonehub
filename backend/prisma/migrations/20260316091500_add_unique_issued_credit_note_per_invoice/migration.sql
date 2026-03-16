-- Block rollout if duplicate ISSUED credit notes already exist per invoice.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "CreditNote"
    WHERE "status" = 'ISSUED'
    GROUP BY "invoiceId"
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Cannot enforce unique ISSUED credit note per invoice because duplicates already exist.';
  END IF;
END $$;

-- Enforce one active (ISSUED) credit note per invoice at DB level.
CREATE UNIQUE INDEX "CreditNote_invoiceId_issued_unique"
ON "CreditNote" ("invoiceId")
WHERE "status" = 'ISSUED';
