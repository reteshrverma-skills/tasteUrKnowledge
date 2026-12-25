-- 084 (Comprehension): starting history in gsQuestionsStatusTracker for gsQuestionsEnglishComp.
--
-- No question has been published through the app yet, so an approved row is
-- taken as published on its admin review date. For each existing row:
--
--   not reviewed   N  its group's day: rows in id order, 500 per day,
--                     from 25 Nov 2026 (1-500 on 25 Nov, 501-1000 on 26 Nov ...)
--   approved       N  review date - 3 days
--                  A  review date - 2 days
--                  P  review date
--   rejected       N  review date - 2 days
--                  R  review date, with the reject reason
--
-- A reviewed row with no review date uses its group's day + 3 days instead.
-- Status comes from the approvedbyadmin / publishedbyadmin flags; the review
-- date is approvedbyadmindate (a date, read as midnight UTC). This table keeps
-- no admin id, so changedBy stays empty. There is no reject here.
--
-- Only the tracker is written (and, if you uncomment it at the end, the question table). Rows that already have any
-- history are skipped, so running this again adds nothing.
--
-- Run AFTER 083.
--   npx prisma db execute --file prisma/sql/084_status_history_english_comp.sql --schema prisma/schema.prisma

BEGIN;

WITH src AS (
  SELECT x."id",
         CASE WHEN x."publishedbyadmin" THEN 'P' WHEN x."approvedbyadmin" IS TRUE THEN 'A' ELSE 'N' END AS status,
         (x."approvedbyadmindate"::timestamp AT TIME ZONE 'UTC') AS reviewed_at,
         NULL::BIGINT AS reviewed_by, NULL::TEXT AS reason,
         TIMESTAMPTZ '2026-11-25 00:00:00+00'
           + ((ROW_NUMBER() OVER (ORDER BY x."id") - 1) / 500) * INTERVAL '1 day' AS group_at
  FROM public."gsQuestionsEnglishComp" x
  WHERE NOT EXISTS (SELECT 1 FROM public."gsQuestionsStatusTracker" t
                    WHERE t."subjectTableName" = 'gsQuestionsEnglishComp' AND t."questionsId" = x."id")
), b AS (
  SELECT *, COALESCE(reviewed_at, group_at + INTERVAL '3 days') AS review_at FROM src
)
INSERT INTO public."gsQuestionsStatusTracker" ("subjectTableName", "questionsId", "status", "dateNtime", "changedBy", "reason")
SELECT 'gsQuestionsEnglishComp', id, 'N',
       CASE WHEN status IN ('A', 'P') THEN review_at - INTERVAL '3 days'
            WHEN status = 'R' THEN review_at - INTERVAL '2 days'
            ELSE group_at END,
       NULL::BIGINT, NULL::TEXT
FROM b
UNION ALL
SELECT 'gsQuestionsEnglishComp', id, 'A', review_at - INTERVAL '2 days', reviewed_by, NULL::TEXT FROM b WHERE status IN ('A', 'P')
UNION ALL
SELECT 'gsQuestionsEnglishComp', id, 'P', review_at, reviewed_by, NULL::TEXT FROM b WHERE status IN ('A', 'P')
UNION ALL
SELECT 'gsQuestionsEnglishComp', id, 'R', review_at, reviewed_by, reason FROM b WHERE status = 'R';

-- Optional: make the question table match - approved becomes published, so
-- students see it. The tracker trigger is switched off for this, as the P
-- rows are already written above. Remove the /* and */ to run it.
/*
ALTER TABLE public."gsQuestionsEnglishComp" DISABLE TRIGGER "gsQuestionsEnglishComp_status_tracker";
UPDATE public."gsQuestionsEnglishComp"
SET "publishedbyadmin" = true, "publishedbyadmindate" = "approvedbyadmindate"
WHERE "approvedbyadmin" IS TRUE AND NOT "publishedbyadmin";
ALTER TABLE public."gsQuestionsEnglishComp" ENABLE TRIGGER "gsQuestionsEnglishComp_status_tracker";
*/

COMMIT;
