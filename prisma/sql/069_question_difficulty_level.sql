-- How hard a question is, set by an admin while reviewing it on /admin/review:
-- 'Easy', 'Medium' or 'Hard'; null until an admin picks one. Separate from
-- "stage" (the programme level a question belongs to).
--
-- Additive only: one nullable column per bank, no existing row is changed.
-- Running it again does nothing.
--
-- Run this BEFORE deploying the matching schema.prisma.
--
-- Run once:  npx prisma db execute --file prisma/sql/069_question_difficulty_level.sql --schema prisma/schema.prisma

BEGIN;

ALTER TABLE public."gsMathsQuestions" ADD COLUMN IF NOT EXISTS "difficultyLevel" TEXT;
ALTER TABLE public."gsVRQuestions"    ADD COLUMN IF NOT EXISTS "difficultyLevel" TEXT;
ALTER TABLE public."gsNvrQuestions"   ADD COLUMN IF NOT EXISTS "difficultyLevel" TEXT;

ALTER TABLE public."gsMathsQuestions" DROP CONSTRAINT IF EXISTS "maths_difficulty_level";
ALTER TABLE public."gsMathsQuestions" ADD CONSTRAINT "maths_difficulty_level"
    CHECK ("difficultyLevel" IN ('Easy', 'Medium', 'Hard'));
ALTER TABLE public."gsVRQuestions" DROP CONSTRAINT IF EXISTS "vr_difficulty_level";
ALTER TABLE public."gsVRQuestions" ADD CONSTRAINT "vr_difficulty_level"
    CHECK ("difficultyLevel" IN ('Easy', 'Medium', 'Hard'));
ALTER TABLE public."gsNvrQuestions" DROP CONSTRAINT IF EXISTS "nvr_difficulty_level";
ALTER TABLE public."gsNvrQuestions" ADD CONSTRAINT "nvr_difficulty_level"
    CHECK ("difficultyLevel" IN ('Easy', 'Medium', 'Hard'));

COMMIT;
