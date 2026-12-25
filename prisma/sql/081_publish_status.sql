-- A "Published" step after Approved: students see only published content.
--
--   gsQuestionsNVR.status      gains P (Published) beside N / A / R
--   gsStoryCloze.status        gains 'published' beside draft / approved / rejected
--   gsQuestionsEnglishComp     gains publishedByAdmin (false until published)
--                              and publishedByAdminDate
--
-- Additive: widens two checks and adds two columns. No row is changed, so
-- nothing is published until an admin publishes it. Running it again does
-- nothing new.
--
-- Run this BEFORE deploying the matching schema.prisma.
--
-- Run once:  npx prisma db execute --file prisma/sql/081_publish_status.sql --schema prisma/schema.prisma

BEGIN;

-- Non-Verbal ------------------------------------------------------------------
ALTER TABLE "gsQuestionsNVR" DROP CONSTRAINT IF EXISTS "gsQuestionsNVR_status_check";
ALTER TABLE "gsQuestionsNVR" ADD CONSTRAINT "gsQuestionsNVR_status_check" CHECK ("status" IN ('A', 'R', 'N', 'P'));

-- Story Cloze -----------------------------------------------------------------
-- 074 wrote the check inline, so Postgres named it gsStoryCloze_status_check.
ALTER TABLE public."gsStoryCloze" DROP CONSTRAINT IF EXISTS "gsStoryCloze_status_check";
ALTER TABLE public."gsStoryCloze" ADD CONSTRAINT "gsStoryCloze_status_check"
  CHECK ("status" IN ('draft', 'approved', 'rejected', 'published'));

-- English comprehension -------------------------------------------------------
ALTER TABLE "gsQuestionsEnglishComp" ADD COLUMN IF NOT EXISTS "publishedbyadmin" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "gsQuestionsEnglishComp" ADD COLUMN IF NOT EXISTS "publishedbyadmindate" DATE;

COMMIT;
