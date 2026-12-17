-- A one-letter review status on each question bank that admins review:
--
--   N  New       not reviewed yet (every newly inserted question)
--   A  Approved
--   R  Rejected  (adminRejectReason says why)
--
-- Tables: gsQuestionsMaths, gsQuestionsNVR, gsQuestionsVR.
--
-- Existing rows are filled in from the review columns already there:
--   adminReviewedAt empty                        -> N
--   reviewed, no adminRejectReason               -> A
--   reviewed, with an adminRejectReason          -> R
--
-- Additive: one new column per table (default 'N', so inserts that do not
-- mention it start as New), a check on its letters and an index. The UPDATEs
-- only fill the new column. Running it again does nothing new.
--
-- Run this BEFORE deploying the matching schema.prisma.
--
-- Run once:  npx prisma db execute --file prisma/sql/075_question_status.sql --schema prisma/schema.prisma

BEGIN;

-- Maths -----------------------------------------------------------------------
ALTER TABLE "gsQuestionsMaths" ADD COLUMN IF NOT EXISTS "status" CHAR(1) NOT NULL DEFAULT 'N';
UPDATE "gsQuestionsMaths"
SET "status" = CASE
  WHEN "adminReviewedAt" IS NULL THEN 'N'
  WHEN "adminRejectReason" IS NULL THEN 'A'
  ELSE 'R'
END;
DO $$ BEGIN
  ALTER TABLE "gsQuestionsMaths" ADD CONSTRAINT "gsQuestionsMaths_status_check" CHECK ("status" IN ('A', 'R', 'N'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
CREATE INDEX IF NOT EXISTS "gsQuestionsMaths_programme_status_idx" ON "gsQuestionsMaths" ("programmeCode", "status");

-- Non-Verbal ------------------------------------------------------------------
ALTER TABLE "gsQuestionsNVR" ADD COLUMN IF NOT EXISTS "status" CHAR(1) NOT NULL DEFAULT 'N';
UPDATE "gsQuestionsNVR"
SET "status" = CASE
  WHEN "adminReviewedAt" IS NULL THEN 'N'
  WHEN "adminRejectReason" IS NULL THEN 'A'
  ELSE 'R'
END;
DO $$ BEGIN
  ALTER TABLE "gsQuestionsNVR" ADD CONSTRAINT "gsQuestionsNVR_status_check" CHECK ("status" IN ('A', 'R', 'N'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
CREATE INDEX IF NOT EXISTS "gsQuestionsNVR_programme_status_idx" ON "gsQuestionsNVR" ("programmeCode", "status");

-- Verbal ----------------------------------------------------------------------
ALTER TABLE "gsQuestionsVR" ADD COLUMN IF NOT EXISTS "status" CHAR(1) NOT NULL DEFAULT 'N';
UPDATE "gsQuestionsVR"
SET "status" = CASE
  WHEN "adminReviewedAt" IS NULL THEN 'N'
  WHEN "adminRejectReason" IS NULL THEN 'A'
  ELSE 'R'
END;
DO $$ BEGIN
  ALTER TABLE "gsQuestionsVR" ADD CONSTRAINT "gsQuestionsVR_status_check" CHECK ("status" IN ('A', 'R', 'N'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
CREATE INDEX IF NOT EXISTS "gsQuestionsVR_programme_status_idx" ON "gsQuestionsVR" ("programmeCode", "status");

COMMIT;
