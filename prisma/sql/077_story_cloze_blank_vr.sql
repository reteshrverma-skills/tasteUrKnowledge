-- Links a Story Cloze answer word to its Verbal question.
--
--   gsStoryClozeBlank."ansVRQuestionID" -> gsQuestionsVR.id
--
-- Empty until the word is linked. Several blanks (the same word in different
-- stories) can point to one question. Deleting the question empties the
-- link rather than blocking the delete.
--
-- Additive: one new nullable column, its foreign key and an index; no existing
-- row is changed. Running it again does nothing.
--
-- Run this BEFORE deploying the matching schema.prisma.
--
-- Run once:  npx prisma db execute --file prisma/sql/077_story_cloze_blank_vr.sql --schema prisma/schema.prisma

BEGIN;

ALTER TABLE "gsStoryClozeBlank" ADD COLUMN IF NOT EXISTS "ansVRQuestionID" BIGINT;

DO $$ BEGIN
  ALTER TABLE "gsStoryClozeBlank"
    ADD CONSTRAINT "gsStoryClozeBlank_ansVRQuestionID_fkey"
    FOREIGN KEY ("ansVRQuestionID") REFERENCES "gsQuestionsVR" ("id")
    ON UPDATE CASCADE ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS "gsStoryClozeBlank_ansVRQuestionID_idx" ON "gsStoryClozeBlank" ("ansVRQuestionID");

COMMIT;
