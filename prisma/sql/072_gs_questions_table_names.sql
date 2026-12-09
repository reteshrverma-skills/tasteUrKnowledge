-- Rename the Grammar School question banks to a common "gsQuestions" prefix:
--
--   gsVRQuestions      -> gsQuestionsVR
--   gsNvrQuestions     -> gsQuestionsNVR
--   gsMathsQuestions   -> gsQuestionsMaths
--   gsEnglishQuestions -> gsQuestionsEnglish
--   gsEnglishComp      -> gsQuestionsEnglishComp
--
-- Each table's indexes, constraints and id sequences whose names contain the
-- old table name are renamed to match (renaming a primary-key or unique index
-- renames its constraint too). Data, columns and keys are untouched; foreign
-- keys follow the tables automatically.
--
-- The app reads these tables by name, so deploy the matching code (schema.prisma
-- @@map and the raw SQL in src/lib/progress.ts) at the same time, and run
-- `npx prisma generate`. Between running this and deploying, the running app
-- cannot find the tables.
--
-- All in one transaction: if anything fails, nothing is renamed.
-- Stops at the start if it has already been run.
--
-- Run once:  npx prisma db execute --file prisma/sql/072_gs_questions_table_names.sql --schema prisma/schema.prisma

BEGIN;

DO $$
DECLARE
  pair    text[];
  old_tbl text;
  new_tbl text;
  rel     oid;
  r       record;
  new_nm  text;
BEGIN
  IF to_regclass('public."gsQuestionsVR"') IS NOT NULL THEN
    RAISE EXCEPTION 'Already renamed - nothing changed';
  END IF;

  FOREACH pair SLICE 1 IN ARRAY ARRAY[
    ['gsVRQuestions',      'gsQuestionsVR'],
    ['gsNvrQuestions',     'gsQuestionsNVR'],
    ['gsMathsQuestions',   'gsQuestionsMaths'],
    ['gsEnglishQuestions', 'gsQuestionsEnglish'],
    ['gsEnglishComp',      'gsQuestionsEnglishComp']
  ]
  LOOP
    old_tbl := pair[1];
    new_tbl := pair[2];
    rel := to_regclass(format('public.%I', old_tbl));
    IF rel IS NULL THEN
      RAISE EXCEPTION 'Table % not found - nothing changed', old_tbl;
    END IF;

    -- 1. Indexes on the table (this also renames primary-key / unique constraints).
    FOR r IN
      SELECT c.relname
        FROM pg_index i
        JOIN pg_class c ON c.oid = i.indexrelid
       WHERE i.indrelid = rel
         AND position(old_tbl IN c.relname) > 0
    LOOP
      new_nm := replace(r.relname, old_tbl, new_tbl);
      IF length(new_nm) > 63 THEN
        RAISE EXCEPTION 'New name too long: %', new_nm;
      END IF;
      EXECUTE format('ALTER INDEX public.%I RENAME TO %I', r.relname, new_nm);
    END LOOP;

    -- 2. Other constraints on the table (foreign-key, check, not-null).
    FOR r IN
      SELECT conname
        FROM pg_constraint
       WHERE conrelid = rel
         AND contype NOT IN ('p', 'u', 'x')
         AND position(old_tbl IN conname) > 0
    LOOP
      new_nm := replace(r.conname, old_tbl, new_tbl);
      IF length(new_nm) > 63 THEN
        RAISE EXCEPTION 'New name too long: %', new_nm;
      END IF;
      EXECUTE format('ALTER TABLE public.%I RENAME CONSTRAINT %I TO %I', old_tbl, r.conname, new_nm);
    END LOOP;

    -- 3. Id sequences owned by the table's columns.
    FOR r IN
      SELECT s.relname
        FROM pg_depend d
        JOIN pg_class s ON s.oid = d.objid AND s.relkind = 'S'
       WHERE d.refobjid = rel
         AND d.deptype IN ('a', 'i')
         AND position(old_tbl IN s.relname) > 0
    LOOP
      new_nm := replace(r.relname, old_tbl, new_tbl);
      EXECUTE format('ALTER SEQUENCE public.%I RENAME TO %I', r.relname, new_nm);
    END LOOP;

    -- 4. The table.
    EXECUTE format('ALTER TABLE public.%I RENAME TO %I', old_tbl, new_tbl);
  END LOOP;
END $$;

COMMIT;

-- ---------------------------------------------------------------------------
-- Check afterwards (should list 5 tables):
--   SELECT tablename FROM pg_tables
--    WHERE schemaname = 'public' AND tablename LIKE 'gsQuestions%'
--    ORDER BY 1;
-- ---------------------------------------------------------------------------
