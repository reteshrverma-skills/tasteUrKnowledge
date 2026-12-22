-- How many Easy / Medium / Hard questions each kind of question series draws.
-- Admins change the numbers on /admin/question-mix.
--
--   mixKey    practice  one subtopic round (Maths, Verbal, Non-Verbal)
--             mixed     Mixed practice across a whole topic
--             duel      one Word Duel
--
-- A round is the three numbers added up. When a level runs short, the gap is
-- filled from questions with no difficulty set, then from the other levels.
--
-- Additive: one new table and its three starting rows. Running it again does
-- nothing (existing numbers are kept).
--
-- Run this BEFORE deploying the matching schema.prisma.
--
-- Run once:  npx prisma db execute --file prisma/sql/078_question_mix.sql --schema prisma/schema.prisma

BEGIN;

CREATE TABLE IF NOT EXISTS "gsQuestionMix" (
  "mixKey"    VARCHAR(20)  PRIMARY KEY,
  "easy"      SMALLINT     NOT NULL CHECK ("easy" BETWEEN 0 AND 20),
  "medium"    SMALLINT     NOT NULL CHECK ("medium" BETWEEN 0 AND 20),
  "hard"      SMALLINT     NOT NULL CHECK ("hard" BETWEEN 0 AND 20),
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedBy" BIGINT REFERENCES "userProfile" ("id") ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT "gsQuestionMix_total_check" CHECK ("easy" + "medium" + "hard" BETWEEN 1 AND 30)
);

INSERT INTO "gsQuestionMix" ("mixKey", "easy", "medium", "hard") VALUES
  ('practice', 3, 3, 3),
  ('mixed',    4, 4, 4),
  ('duel',     4, 3, 2)
ON CONFLICT ("mixKey") DO NOTHING;

COMMIT;
