-- Admin review can now reject a question, with a reason (on /admin/review).
-- A reviewed question (adminReviewedAt set, migration 064) is:
--
--   adminRejectReason null      approved
--   adminRejectReason set       rejected, for that reason
--
-- Questions already marked reviewed therefore count as approved.
--
-- Additive only: one nullable column per bank, no existing row is changed.
-- Running it again does nothing.
--
-- Run this BEFORE deploying the matching schema.prisma.
--
-- Run once:  npx prisma db execute --file prisma/sql/066_question_reject_reason.sql --schema prisma/schema.prisma

BEGIN;

ALTER TABLE public."gsMathsQuestions" ADD COLUMN IF NOT EXISTS "adminRejectReason" TEXT;
ALTER TABLE public."gsVRQuestions"    ADD COLUMN IF NOT EXISTS "adminRejectReason" TEXT;
ALTER TABLE public."gsNvrQuestions"   ADD COLUMN IF NOT EXISTS "adminRejectReason" TEXT;

COMMIT;
