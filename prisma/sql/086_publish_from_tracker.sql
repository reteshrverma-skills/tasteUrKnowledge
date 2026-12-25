-- 086: set the main tables to Published (P) where the status tracker's
-- latest row for that item is P but the table still says Approved (A).
--
-- Only A rows change, and only to P. The tracker trigger is paused while the
-- tables are updated: the P row is already in the tracker, so the update
-- must not log a second one.
--
-- Check first how many rows will change:
--   SELECT 'gsQuestionsNVR', COUNT(*) FROM "gsQuestionsNVR" q
--   JOIN (SELECT DISTINCT ON ("questionsId") "questionsId", "status"
--         FROM "gsQuestionsStatusTracker" WHERE "subjectTableName" = 'gsQuestionsNVR'
--         ORDER BY "questionsId", "dateNtime" DESC, "id" DESC) t ON t."questionsId" = q."id"
--   WHERE t."status" = 'P' AND q."status" = 'A';
--
-- Run AFTER 085.
--   npx prisma db execute --file prisma/sql/086_publish_from_tracker.sql --schema prisma/schema.prisma

BEGIN;

-- Non-Verbal ------------------------------------------------------------------
ALTER TABLE "gsQuestionsNVR" DISABLE TRIGGER "gsQuestionsNVR_status_tracker";
UPDATE "gsQuestionsNVR" q
SET "status" = 'P'
FROM (
  SELECT DISTINCT ON ("questionsId") "questionsId", "status"
  FROM "gsQuestionsStatusTracker"
  WHERE "subjectTableName" = 'gsQuestionsNVR'
  ORDER BY "questionsId", "dateNtime" DESC, "id" DESC
) t
WHERE t."questionsId" = q."id" AND t."status" = 'P' AND q."status" = 'A';
ALTER TABLE "gsQuestionsNVR" ENABLE TRIGGER "gsQuestionsNVR_status_tracker";

-- Story Cloze -----------------------------------------------------------------
ALTER TABLE "gsQuestionsStoryCloze" DISABLE TRIGGER "gsQuestionsStoryCloze_status_tracker";
UPDATE "gsQuestionsStoryCloze" s
SET "status" = 'P'
FROM (
  SELECT DISTINCT ON ("questionsId") "questionsId", "status"
  FROM "gsQuestionsStatusTracker"
  WHERE "subjectTableName" = 'gsQuestionsStoryCloze'
  ORDER BY "questionsId", "dateNtime" DESC, "id" DESC
) t
WHERE t."questionsId" = s."id" AND t."status" = 'P' AND s."status" = 'A';
ALTER TABLE "gsQuestionsStoryCloze" ENABLE TRIGGER "gsQuestionsStoryCloze_status_tracker";

-- Comprehension (the published flags are kept in step) ------------------------
ALTER TABLE "gsQuestionsEnglishComp" DISABLE TRIGGER "gsQuestionsEnglishComp_status_tracker";
UPDATE "gsQuestionsEnglishComp" c
SET "status" = 'P',
    "publishedbyadmin" = true,
    "publishedbyadmindate" = COALESCE(c."approvedbyadmindate", CURRENT_DATE)
FROM (
  SELECT DISTINCT ON ("questionsId") "questionsId", "status"
  FROM "gsQuestionsStatusTracker"
  WHERE "subjectTableName" = 'gsQuestionsEnglishComp'
  ORDER BY "questionsId", "dateNtime" DESC, "id" DESC
) t
WHERE t."questionsId" = c."id" AND t."status" = 'P' AND c."status" = 'A';
ALTER TABLE "gsQuestionsEnglishComp" ENABLE TRIGGER "gsQuestionsEnglishComp_status_tracker";

COMMIT;
