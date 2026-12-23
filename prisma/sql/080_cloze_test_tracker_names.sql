-- 080: name the Story Cloze test tables like the other subjects' test trackers.
--
--   gsStoryClozeAttempt       -> gsTestTrackerClozeMain   (one row per go at a story)
--   gsStoryClozeAttemptBlank  -> gsTestTrackerCloze       (one row per blank in that go)
--
-- Rename only: no data moves, and columns, keys and defaults are unchanged.
-- Keys, indexes and id sequences are renamed too, so their names match the
-- tables. Safe to run twice: each step is skipped when already done.
--
-- Deploy the app built with this schema at the same time: until then the
-- running app still looks for the old names and Story Cloze fails.
--
-- Run with:
--   npx prisma db execute --file prisma/sql/080_cloze_test_tracker_names.sql --schema prisma/schema.prisma

BEGIN;

DO $$
BEGIN
  -- Tables
  IF to_regclass('public."gsStoryClozeAttempt"') IS NOT NULL
     AND to_regclass('public."gsTestTrackerClozeMain"') IS NULL THEN
    ALTER TABLE public."gsStoryClozeAttempt" RENAME TO "gsTestTrackerClozeMain";
  END IF;

  IF to_regclass('public."gsStoryClozeAttemptBlank"') IS NOT NULL
     AND to_regclass('public."gsTestTrackerCloze"') IS NULL THEN
    ALTER TABLE public."gsStoryClozeAttemptBlank" RENAME TO "gsTestTrackerCloze";
  END IF;

  -- id sequences (the BIGSERIAL defaults follow the sequence, not its name)
  IF to_regclass('public."gsStoryClozeAttempt_id_seq"') IS NOT NULL THEN
    ALTER SEQUENCE public."gsStoryClozeAttempt_id_seq" RENAME TO "gsTestTrackerClozeMain_id_seq";
  END IF;
  IF to_regclass('public."gsStoryClozeAttemptBlank_id_seq"') IS NOT NULL THEN
    ALTER SEQUENCE public."gsStoryClozeAttemptBlank_id_seq" RENAME TO "gsTestTrackerCloze_id_seq";
  END IF;

  -- Indexes
  IF to_regclass('public."gsStoryClozeAttempt_studentId_storyId_idx"') IS NOT NULL THEN
    ALTER INDEX public."gsStoryClozeAttempt_studentId_storyId_idx" RENAME TO "gsTestTrackerClozeMain_studentId_storyId_idx";
  END IF;
  IF to_regclass('public."gsStoryClozeAttemptBlank_attemptId_blankNo_key"') IS NOT NULL THEN
    ALTER INDEX public."gsStoryClozeAttemptBlank_attemptId_blankNo_key" RENAME TO "gsTestTrackerCloze_attemptId_blankNo_key";
  END IF;

  -- Primary and foreign keys (default names from 074)
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'gsStoryClozeAttempt_pkey') THEN
    ALTER TABLE public."gsTestTrackerClozeMain" RENAME CONSTRAINT "gsStoryClozeAttempt_pkey" TO "gsTestTrackerClozeMain_pkey";
  END IF;
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'gsStoryClozeAttempt_storyId_fkey') THEN
    ALTER TABLE public."gsTestTrackerClozeMain" RENAME CONSTRAINT "gsStoryClozeAttempt_storyId_fkey" TO "gsTestTrackerClozeMain_storyId_fkey";
  END IF;
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'gsStoryClozeAttempt_studentId_fkey') THEN
    ALTER TABLE public."gsTestTrackerClozeMain" RENAME CONSTRAINT "gsStoryClozeAttempt_studentId_fkey" TO "gsTestTrackerClozeMain_studentId_fkey";
  END IF;
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'gsStoryClozeAttemptBlank_pkey') THEN
    ALTER TABLE public."gsTestTrackerCloze" RENAME CONSTRAINT "gsStoryClozeAttemptBlank_pkey" TO "gsTestTrackerCloze_pkey";
  END IF;
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'gsStoryClozeAttemptBlank_attemptId_fkey') THEN
    ALTER TABLE public."gsTestTrackerCloze" RENAME CONSTRAINT "gsStoryClozeAttemptBlank_attemptId_fkey" TO "gsTestTrackerCloze_attemptId_fkey";
  END IF;
END $$;

COMMIT;
