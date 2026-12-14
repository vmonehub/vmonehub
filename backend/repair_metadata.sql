DO $$ 
DECLARE
  deleted_count INTEGER;
  updated_count INTEGER;
BEGIN
  -- 7A: DELETE ONLY THE FIVE APPROVED ROLLED-BACK ROWS
  DELETE FROM "_prisma_migrations"
  WHERE id IN (
  '79c77b3e-3f28-44aa-8234-94ac14150421',
  '58711b87-c0c4-4b7b-aedd-021bd891c1d7',
  '6988ffb5-53ea-4aee-98eb-b2753c363866',
  'c603d6b1-6660-49dc-8db8-e74d445e6e4c',
  '53330777-b6cc-4df9-8df8-b17934c82cd4'
  )
  AND rolled_back_at IS NOT NULL
  AND finished_at IS NULL
  AND applied_steps_count = 0;
  
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  IF deleted_count != 5 THEN
    RAISE EXCEPTION 'Expected to delete 5 rows, but deleted %', deleted_count;
  END IF;

  -- 7B: REPAIR ONLY THE SUCCESSFUL FTS CHECKSUM
  UPDATE "_prisma_migrations"
  SET checksum = 'fb0a60898c45040b8754aa737e06047cea2d0e7bec0fdc26a7900ce13659b5a9'
  WHERE migration_name = '20260825010000_fts_expansion'
  AND id = '06ea5e58-5f60-4d7b-bc39-a04db60118f8'
  AND checksum = '32e88ff61b69a279a1d88819521be1a6986c11ec79b3f75ee0d72a0bbe258c8f'
  AND finished_at IS NOT NULL
  AND rolled_back_at IS NULL;

  GET DIAGNOSTICS updated_count = ROW_COUNT;
  IF updated_count != 1 THEN
    RAISE EXCEPTION 'Expected to update 1 row, but updated %', updated_count;
  END IF;

  RAISE NOTICE 'SUCCESS: Deleted 5 rolled-back rows and updated 1 fts_expansion checksum.';
END $$;
