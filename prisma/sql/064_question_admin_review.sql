-- Admin review of the question banks: an admin goes through Maths, Verbal and
-- Non-Verbal questions on /admin/review and marks each one reviewed. The
-- question row records when and by which admin; undoing a review clears both.
--
-- Additive only: two nullable columns per bank, no existing row is changed.
-- Running it again does nothing.
--
-- Run this BEFORE deploying the matching schema.prisma.
--
-- Run once:  npx prisma db execute --file prisma/sql/064_question_admin_review.sql --schema prisma/schema.prisma

BEGIN;

ALTER TABLE public."gsMathsQuestions"
    ADD COLUMN IF NOT EXISTS "adminReviewedAt" TIMESTAMPTZ(3),
    -- The admin who reviewed it; kept as null if that account goes.
    ADD COLUMN IF NOT EXISTS "adminReviewedBy" BIGINT REFERENCES public."userProfile" ("id") ON DELETE SET NULL;

ALTER TABLE public."gsVRQuestions"
    ADD COLUMN IF NOT EXISTS "adminReviewedAt" TIMESTAMPTZ(3),
    ADD COLUMN IF NOT EXISTS "adminReviewedBy" BIGINT REFERENCES public."userProfile" ("id") ON DELETE SET NULL;

ALTER TABLE public."gsNvrQuestions"
    ADD COLUMN IF NOT EXISTS "adminReviewedAt" TIMESTAMPTZ(3),
    ADD COLUMN IF NOT EXISTS "adminReviewedBy" BIGINT REFERENCES public."userProfile" ("id") ON DELETE SET NULL;

COMMIT;
