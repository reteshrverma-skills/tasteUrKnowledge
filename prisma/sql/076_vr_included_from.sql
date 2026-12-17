-- Where a Verbal question came from, when it did not start in the bank itself.
--
--   includedFrom  NULL  written for the bank (every existing question)
--                 'SC'  made from a Story Cloze answer word
--
-- First step of joining Story Cloze words to the Synonym / Antonym bank.
--
-- Additive: one new nullable column and an index; no existing row is changed.
-- Running it again does nothing.
--
-- Run this BEFORE deploying the matching schema.prisma.
--
-- Run once:  npx prisma db execute --file prisma/sql/076_vr_included_from.sql --schema prisma/schema.prisma

BEGIN;

ALTER TABLE "gsQuestionsVR" ADD COLUMN IF NOT EXISTS "includedFrom" VARCHAR(10);

CREATE INDEX IF NOT EXISTS "gsQuestionsVR_includedFrom_idx" ON "gsQuestionsVR" ("includedFrom");

COMMIT;
