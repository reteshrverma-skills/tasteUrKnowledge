-- 084 (Non-Verbal): starting history in gsQuestionsStatusTracker for gsQuestionsNVR.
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
--
-- Only the tracker is written (and, if you uncomment it at the end, the question table). Rows that already have any
-- history are skipped, so running this again adds nothing.
--
-- Run AFTER 083.
--   npx prisma db execute --file prisma/sql/084_status_history_nvr.sql --schema prisma/schema.prisma

BEGIN;

WITH src AS (
  SELECT x."id", x."status", x."adminReviewedAt" AS reviewed_at, x."adminReviewedBy" AS reviewed_by,
         x."adminRejectReason" AS reason,
         TIMESTAMPTZ '2026-11-25 00:00:00+00'
           + ((ROW_NUMBER() OVER (ORDER BY x."id") - 1) / 500) * INTERVAL '1 day' AS group_at
  FROM public."gsQuestionsNVR" x
  WHERE NOT EXISTS (SELECT 1 FROM public."gsQuestionsStatusTracker" t
                    WHERE t."subjectTableName" = 'gsQuestionsNVR' AND t."questionsId" = x."id")
), b AS (
  SELECT *, COALESCE(reviewed_at, group_at + INTERVAL '3 days') AS review_at FROM src
)
INSERT INTO public."gsQuestionsStatusTracker" ("subjectTableName", "questionsId", "status", "dateNtime", "changedBy", "reason")
SELECT 'gsQuestionsNVR', id, 'N',
       CASE WHEN status IN ('A', 'P') THEN review_at - INTERVAL '3 days'
            WHEN status = 'R' THEN review_at - INTERVAL '2 days'
            ELSE group_at END,
       NULL::BIGINT, NULL::TEXT
FROM b
UNION ALL
SELECT 'gsQuestionsNVR', id, 'A', review_at - INTERVAL '2 days', reviewed_by, NULL::TEXT FROM b WHERE status IN ('A', 'P')
UNION ALL
SELECT 'gsQuestionsNVR', id, 'P', review_at, reviewed_by, NULL::TEXT FROM b WHERE status IN ('A', 'P')
UNION ALL
SELECT 'gsQuestionsNVR', id, 'R', review_at, reviewed_by, reason FROM b WHERE status = 'R';

-- Optional: make the question table match - approved becomes published, so
-- students see it. The tracker trigger is switched off for this, as the P
-- rows are already written above. Remove the /* and */ to run it.
/*
ALTER TABLE public."gsQuestionsNVR" DISABLE TRIGGER "gsQuestionsNVR_status_tracker";
UPDATE public."gsQuestionsNVR" SET "status" = 'P' WHERE "status" = 'A';
ALTER TABLE public."gsQuestionsNVR" ENABLE TRIGGER "gsQuestionsNVR_status_tracker";
*/

COMMIT;
