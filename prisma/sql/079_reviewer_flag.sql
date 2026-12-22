-- Reviewer: a student login used to test Grammar School content before it is
-- approved. It works like any student, but also opens every stage and sees
-- content still waiting for approval: English comprehensions, Non-Verbal
-- questions and Story Cloze stories. Word Duel stays approved-only, because a
-- duel is shared with real students.
--
-- An admin switches it on per student on /admin/reviewers.
--
-- Additive: one new column, false for every existing account. Running it
-- again does nothing.
--
-- Run this BEFORE deploying the matching schema.prisma.
--
-- Run once:  npx prisma db execute --file prisma/sql/079_reviewer_flag.sql --schema prisma/schema.prisma

BEGIN;

ALTER TABLE "userProfile" ADD COLUMN IF NOT EXISTS "isReviewer" BOOLEAN NOT NULL DEFAULT false;

COMMIT;
