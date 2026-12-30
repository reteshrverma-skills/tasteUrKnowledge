-- Time a student spent practising, per UK day and subject.
-- Read-only. Uses the same rules as the dashboard's "Time spent practising"
-- (src/lib/time-spent.ts):
--   Maths / Verbal / Non-Verbal : each question's timeSpentOnQuestion, capped at 300s
--   English                     : passageReadSeconds (cap 1800s) + each question (cap 300s)
--                                 + Story Cloze submittedAt - startedAt (cap 1800s)
--   Verbal                      : + Word Duel totalMs
--   Maths                       : + Maths Duel totalMs (needs migrations 089 and 090)
-- Change the student id in the WHERE clause at the bottom (and the date if you like).

WITH activity AS (
  -- Maths
  SELECT m."studentId",
         (m."testStartTime" AT TIME ZONE 'Europe/London')::date AS day,
         'Maths' AS subject,
         LEAST(COALESCE(q."timeSpentOnQuestion", 0), 300) AS seconds
  FROM "gsTestTrackerMathMain" m
  JOIN "gsTestTrackerMath" q ON q."testId" = m.id

  UNION ALL
  -- Verbal (testStartTime here is a timestamp without zone, stored as UTC)
  SELECT m."studentId",
         (m."testStartTime" AT TIME ZONE 'UTC' AT TIME ZONE 'Europe/London')::date,
         'Verbal',
         LEAST(COALESCE(q."timeSpentOnQuestion", 0), 300)
  FROM "gsTestTrackerVRMain" m
  JOIN "gsTestTrackerVR" q ON q."testId" = m.id

  UNION ALL
  -- Non-Verbal
  SELECT m."studentId",
         (m."testStartTime" AT TIME ZONE 'Europe/London')::date,
         'Non-Verbal',
         LEAST(COALESCE(q."timeSpentOnQuestion", 0), 300)
  FROM "gsTestTrackerNvrMain" m
  JOIN "gsTestTrackerNvr" q ON q."testId" = m.id

  UNION ALL
  -- English comprehension: questions
  SELECT m."studentId",
         (m."testStartTime" AT TIME ZONE 'Europe/London')::date,
         'English',
         LEAST(COALESCE(q."timeSpentOnQuestion", 0), 300)
  FROM "gsTestTrackerEnglishMain" m
  JOIN "gsTestTrackerEnglish" q ON q."testId" = m.id

  UNION ALL
  -- English comprehension: passage reading
  SELECT m."studentId",
         (m."testStartTime" AT TIME ZONE 'Europe/London')::date,
         'English',
         LEAST(COALESCE(m."passageReadSeconds", 0), 1800)
  FROM "gsTestTrackerEnglishMain" m

  UNION ALL
  -- English: Story Cloze (submitted attempts only)
  SELECT a."studentId",
         (a."startedAt" AT TIME ZONE 'Europe/London')::date,
         'English',
         LEAST(GREATEST(EXTRACT(EPOCH FROM a."submittedAt" - a."startedAt"), 0), 1800)
  FROM "gsTestTrackerClozeMain" a
  WHERE a."submittedAt" IS NOT NULL

  UNION ALL
  -- Verbal: Word Duel (finished turns)
  SELECT p."studentId",
         (p."finishedAt" AT TIME ZONE 'Europe/London')::date,
         'Verbal',
         p."totalMs" / 1000.0
  FROM "gsDuelWordsPlayer" p
  WHERE p."finishedAt" IS NOT NULL

  UNION ALL
  -- Maths: Maths Duel (finished turns)
  SELECT p."studentId",
         (p."finishedAt" AT TIME ZONE 'Europe/London')::date,
         'Maths',
         p."totalMs" / 1000.0
  FROM "gsDuelMathsPlayer" p
  WHERE p."finishedAt" IS NOT NULL
)
SELECT day,
       subject,
       ROUND(SUM(seconds))                AS seconds,
       ROUND(SUM(seconds) / 60.0, 1)      AS minutes
FROM activity
WHERE "studentId" = 6                     -- <-- student id
  AND day >= DATE '2026-12-01'            -- <-- optional: from this UK date
GROUP BY day, subject
ORDER BY day DESC, subject;
