-- 088: the Published step for Verbal, as for Non-Verbal (081, 086).
--
--   1. gsQuestionsVR.status may now be P (published) beside N / A / R.
--   2. Questions whose latest status tracker row is P (written by
--      084_status_history_vr.sql for every approved question) are set to P
--      in the table, so they stay visible to students.
--
-- From the app built with this migration, students see only published (P)
-- Verbal questions - in practice and in Word Duel. Until now they saw every
-- Verbal question whatever its status, so new (N) and rejected (R) questions
-- disappear for students once that build is live.
--
-- Only A rows change, and only to P; nothing is deleted. The tracker trigger
-- is paused for step 2: the P rows are already in the tracker.
--
-- Check first how many rows step 2 will change:
--   SELECT COUNT(*) FROM "gsQuestionsVR" q
--   JOIN (SELECT DISTINCT ON ("questionsId") "questionsId", "status"
--         FROM "gsQuestionsStatusTracker" WHERE "subjectTableName" = 'gsQuestionsVR'
--         ORDER BY "questionsId", "dateNtime" DESC, "id" DESC) t ON t."questionsId" = q."id"
--   WHERE t."status" = 'P' AND q."status" = 'A';
--
-- Run AFTER 083 and 084_status_history_vr.sql, with or just before the deploy.
--   npx prisma db execute --file prisma/sql/088_vr_publish_status.sql --schema prisma/schema.prisma

BEGIN;

-- 1. Allow P ------------------------------------------------------------------
ALTER TABLE "gsQuestionsVR" DROP CONSTRAINT IF EXISTS "gsQuestionsVR_status_check";
ALTER TABLE "gsQuestionsVR" ADD CONSTRAINT "gsQuestionsVR_status_check" CHECK ("status" IN ('A', 'R', 'N', 'P'));

-- 2. Published from the tracker -----------------------------------------------
ALTER TABLE "gsQuestionsVR" DISABLE TRIGGER "gsQuestionsVR_status_tracker";
UPDATE "gsQuestionsVR" q
SET "status" = 'P'
FROM (
  SELECT DISTINCT ON ("questionsId") "questionsId", "status"
  FROM "gsQuestionsStatusTracker"
  WHERE "subjectTableName" = 'gsQuestionsVR'
  ORDER BY "questionsId", "dateNtime" DESC, "id" DESC
) t
WHERE t."questionsId" = q."id" AND t."status" = 'P' AND q."status" = 'A';
ALTER TABLE "gsQuestionsVR" ENABLE TRIGGER "gsQuestionsVR_status_tracker";

COMMIT;
