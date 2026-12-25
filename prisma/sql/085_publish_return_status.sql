-- 085: one-letter status on every reviewed table.
--
--   N new   A approved   R rejected   P published
--
-- Return on the Publish screen rejects an approved or published item (R)
-- with a reason, kept on the row.
--
--   gsQuestionsStoryCloze    status words become letters (draft N, approved A,
--                            rejected R, published P)
--   gsQuestionsEnglishComp   new "status" CHAR(1), filled from the approved /
--                            published flags (which are kept in step), and
--                            "statusReason" for why it was rejected
--   gsQuestionsStatusTracker triggers now read the status column on every
--                            table, and keep the reason for R rows
--
-- Additive except the Story Cloze status values, which are rewritten in place
-- (no row is deleted). The app built for this migration reads letters: run it
-- in the same window as the deploy, with 082. The tracker triggers are paused
-- while values are rewritten, so the rewrite itself logs nothing.
--
-- Run AFTER 081-084.
--   npx prisma db execute --file prisma/sql/085_publish_return_status.sql --schema prisma/schema.prisma

BEGIN;

-- Story Cloze: words to letters ---------------------------------------------------
ALTER TABLE "gsQuestionsStoryCloze" DISABLE TRIGGER "gsQuestionsStoryCloze_status_tracker";
ALTER TABLE "gsQuestionsStoryCloze" DROP CONSTRAINT IF EXISTS "gsQuestionsStoryCloze_status_check";
UPDATE "gsQuestionsStoryCloze"
SET "status" = CASE "status"
  WHEN 'draft' THEN 'N'
  WHEN 'approved' THEN 'A'
  WHEN 'rejected' THEN 'R'
  WHEN 'published' THEN 'P'
  ELSE "status"
END
WHERE "status" IN ('draft', 'approved', 'rejected', 'published');
ALTER TABLE "gsQuestionsStoryCloze" ALTER COLUMN "status" SET DEFAULT 'N';
ALTER TABLE "gsQuestionsStoryCloze" ADD CONSTRAINT "gsQuestionsStoryCloze_status_check"
  CHECK ("status" IN ('N', 'A', 'R', 'P'));
ALTER TABLE "gsQuestionsStoryCloze" ENABLE TRIGGER "gsQuestionsStoryCloze_status_tracker";

-- Comprehension: a status column ----------------------------------------------
ALTER TABLE "gsQuestionsEnglishComp" DISABLE TRIGGER "gsQuestionsEnglishComp_status_tracker";
ALTER TABLE "gsQuestionsEnglishComp" ADD COLUMN IF NOT EXISTS "status" CHAR(1) NOT NULL DEFAULT 'N';
ALTER TABLE "gsQuestionsEnglishComp" ADD COLUMN IF NOT EXISTS "statusReason" TEXT;
UPDATE "gsQuestionsEnglishComp"
SET "status" = CASE
  WHEN "publishedbyadmin" THEN 'P'
  WHEN "approvedbyadmin" IS TRUE THEN 'A'
  ELSE 'N'
END
WHERE "status" = 'N';
DO $$ BEGIN
  ALTER TABLE "gsQuestionsEnglishComp" ADD CONSTRAINT "gsQuestionsEnglishComp_status_check"
    CHECK ("status" IN ('N', 'A', 'R', 'P'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
CREATE INDEX IF NOT EXISTS "gsQuestionsEnglishComp_programme_status_idx"
  ON "gsQuestionsEnglishComp" ("programmeCode", "status");
ALTER TABLE "gsQuestionsEnglishComp" ENABLE TRIGGER "gsQuestionsEnglishComp_status_tracker";

-- Tracker triggers: every table now has a status letter -------------------------
CREATE OR REPLACE FUNCTION public."gsQuestionsStatusTracker_letter"(tbl TEXT, r JSONB) RETURNS CHAR(1)
LANGUAGE sql IMMUTABLE AS $$
  SELECT COALESCE(NULLIF(r->>'status', ''), 'N')::CHAR(1)
$$;

CREATE OR REPLACE FUNCTION public."gsQuestionsStatusTracker_reason"(r JSONB) RETURNS TEXT
LANGUAGE sql IMMUTABLE AS $$
  SELECT COALESCE(r->>'adminRejectReason', r->>'rejectReason', r->>'statusReason')
$$;

CREATE OR REPLACE FUNCTION public."gsQuestionsStatusTracker_log"() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  new_row  JSONB := to_jsonb(NEW);
  letter   CHAR(1) := public."gsQuestionsStatusTracker_letter"(TG_TABLE_NAME, new_row);
  why      TEXT := public."gsQuestionsStatusTracker_reason"(new_row);
  admin_id BIGINT := NULLIF(current_setting('app.admin_id', true), '')::BIGINT;
BEGIN
  IF TG_OP = 'UPDATE'
     AND letter = public."gsQuestionsStatusTracker_letter"(TG_TABLE_NAME, to_jsonb(OLD))
     AND why IS NOT DISTINCT FROM public."gsQuestionsStatusTracker_reason"(to_jsonb(OLD)) THEN
    RETURN NEW;
  END IF;
  INSERT INTO public."gsQuestionsStatusTracker" ("subjectTableName", "questionsId", "status", "changedBy", "reason")
  VALUES (TG_TABLE_NAME, NEW."id", letter, admin_id, CASE WHEN letter = 'R' THEN why END);
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS "gsQuestionsEnglishComp_status_tracker" ON public."gsQuestionsEnglishComp";
CREATE TRIGGER "gsQuestionsEnglishComp_status_tracker"
  AFTER INSERT OR UPDATE OF "status", "statusReason" ON public."gsQuestionsEnglishComp"
  FOR EACH ROW EXECUTE FUNCTION public."gsQuestionsStatusTracker_log"();

COMMIT;
