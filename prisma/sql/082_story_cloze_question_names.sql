-- 082: name the Story Cloze content tables like the other question banks.
--
--   gsStoryCloze       -> gsQuestionsStoryCloze       (one row per story)
--   gsStoryClozeBlank  -> gsQuestionsStoryClozeBlank  (one row per blank)
--
-- Rename only: no data moves, and columns, keys and defaults are unchanged.
-- Keys, checks, indexes and id sequences are renamed too, so their names
-- match the tables. Safe to run twice: each step is skipped when already done.
--
-- Run AFTER 081 (it widens gsStoryCloze_status_check, renamed here).
-- Deploy the app built with this schema at the same time: until then the
-- running app still looks for the old names and Story Cloze fails.
--
-- Run with:
--   npx prisma db execute --file prisma/sql/082_story_cloze_question_names.sql --schema prisma/schema.prisma

BEGIN;

DO $$
DECLARE
  r RECORD;
BEGIN
  -- Tables
  IF to_regclass('public."gsStoryCloze"') IS NOT NULL
     AND to_regclass('public."gsQuestionsStoryCloze"') IS NULL THEN
    ALTER TABLE public."gsStoryCloze" RENAME TO "gsQuestionsStoryCloze";
  END IF;
  IF to_regclass('public."gsStoryClozeBlank"') IS NOT NULL
     AND to_regclass('public."gsQuestionsStoryClozeBlank"') IS NULL THEN
    ALTER TABLE public."gsStoryClozeBlank" RENAME TO "gsQuestionsStoryClozeBlank";
  END IF;

  -- id sequences (the BIGSERIAL defaults follow the sequence, not its name)
  IF to_regclass('public."gsStoryCloze_id_seq"') IS NOT NULL THEN
    ALTER SEQUENCE public."gsStoryCloze_id_seq" RENAME TO "gsQuestionsStoryCloze_id_seq";
  END IF;
  IF to_regclass('public."gsStoryClozeBlank_id_seq"') IS NOT NULL THEN
    ALTER SEQUENCE public."gsStoryClozeBlank_id_seq" RENAME TO "gsQuestionsStoryClozeBlank_id_seq";
  END IF;

  -- Indexes
  IF to_regclass('public."gsStoryCloze_programme_stage_status_idx"') IS NOT NULL THEN
    ALTER INDEX public."gsStoryCloze_programme_stage_status_idx" RENAME TO "gsQuestionsStoryCloze_programme_stage_status_idx";
  END IF;
  IF to_regclass('public."gsStoryClozeBlank_storyId_blankNo_key"') IS NOT NULL THEN
    ALTER INDEX public."gsStoryClozeBlank_storyId_blankNo_key" RENAME TO "gsQuestionsStoryClozeBlank_storyId_blankNo_key";
  END IF;
  IF to_regclass('public."gsStoryClozeBlank_ansVRQuestionID_idx"') IS NOT NULL THEN
    ALTER INDEX public."gsStoryClozeBlank_ansVRQuestionID_idx" RENAME TO "gsQuestionsStoryClozeBlank_ansVRQuestionID_idx";
  END IF;

  -- Primary keys, foreign keys and checks (default names from 074, 077, 081):
  -- every constraint on the two tables whose name starts with the old name.
  FOR r IN
    SELECT c.conname, t.relname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    WHERE t.relname IN ('gsQuestionsStoryCloze', 'gsQuestionsStoryClozeBlank')
      AND (c.conname LIKE 'gsStoryCloze\_%' OR c.conname LIKE 'gsStoryClozeBlank\_%')
  LOOP
    EXECUTE format(
      'ALTER TABLE public.%I RENAME CONSTRAINT %I TO %I',
      r.relname,
      r.conname,
      'gsQuestions' || substr(r.conname, 3)
    );
  END LOOP;
END $$;

COMMIT;
