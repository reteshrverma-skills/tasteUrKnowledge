-- 083: gsQuestionsStatusTracker - the history of every review status change.
--
-- One row each time a question (or story, or comprehension) is inserted or
-- its status changes, with the same letters for every table:
--   N new / draft   A approved   R rejected   P published
--
-- Tracked tables and how their status reads as a letter:
--   gsQuestionsMaths, gsQuestionsVR, gsQuestionsNVR   status column as is
--   gsQuestionsStoryCloze                             draft N, approved A,
--                                                     rejected R, published P
--   gsQuestionsEnglishComp                            publishedbyadmin P, else
--                                                     approvedbyadmin A, else N
--
-- Rows are written by triggers on those tables, so inserts from SQL scripts
-- and loaders are caught as well as admin actions. The app names the admin
-- with set_config('app.admin_id', ..., true) in the same transaction; the
-- trigger keeps it in "changedBy" (null for inserts outside the app).
--
-- Append-only: UPDATE, DELETE and TRUNCATE on the tracker are refused.
--
-- History for rows that already exist is added by 084.
--
-- Run AFTER 081 and 082.
--   npx prisma db execute --file prisma/sql/083_questions_status_tracker.sql --schema prisma/schema.prisma

BEGIN;

CREATE TABLE IF NOT EXISTS public."gsQuestionsStatusTracker" (
    "id"               BIGSERIAL      PRIMARY KEY,
    "subjectTableName" VARCHAR(50)    NOT NULL,
    "questionsId"      BIGINT         NOT NULL,
    "status"           CHAR(1)        NOT NULL CHECK ("status" IN ('N', 'A', 'R', 'P')),
    "dateNtime"        TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
    -- The admin who made the change; null for inserts and changes made
    -- outside the app. No foreign key, so history outlives the account.
    "changedBy"        BIGINT,
    -- The reject reason at the time (it is overwritten on the question row).
    "reason"           TEXT
);

CREATE INDEX IF NOT EXISTS "gsQuestionsStatusTracker_table_question_idx"
    ON public."gsQuestionsStatusTracker" ("subjectTableName", "questionsId", "dateNtime");
CREATE INDEX IF NOT EXISTS "gsQuestionsStatusTracker_table_status_idx"
    ON public."gsQuestionsStatusTracker" ("subjectTableName", "status", "dateNtime");

-- Append-only -------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public."gsQuestionsStatusTracker_append_only"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'gsQuestionsStatusTracker is append-only: % is not allowed', TG_OP;
END $$;

DROP TRIGGER IF EXISTS "gsQuestionsStatusTracker_no_change" ON public."gsQuestionsStatusTracker";
CREATE TRIGGER "gsQuestionsStatusTracker_no_change"
  BEFORE UPDATE OR DELETE ON public."gsQuestionsStatusTracker"
  FOR EACH ROW EXECUTE FUNCTION public."gsQuestionsStatusTracker_append_only"();

DROP TRIGGER IF EXISTS "gsQuestionsStatusTracker_no_truncate" ON public."gsQuestionsStatusTracker";
CREATE TRIGGER "gsQuestionsStatusTracker_no_truncate"
  BEFORE TRUNCATE ON public."gsQuestionsStatusTracker"
  FOR EACH STATEMENT EXECUTE FUNCTION public."gsQuestionsStatusTracker_append_only"();

-- A row's status as one letter ------------------------------------------------
CREATE OR REPLACE FUNCTION public."gsQuestionsStatusTracker_letter"(tbl TEXT, r JSONB) RETURNS CHAR(1)
LANGUAGE plpgsql IMMUTABLE AS $$
BEGIN
  IF tbl = 'gsQuestionsStoryCloze' THEN
    RETURN CASE r->>'status'
      WHEN 'approved' THEN 'A'
      WHEN 'rejected' THEN 'R'
      WHEN 'published' THEN 'P'
      ELSE 'N'
    END;
  ELSIF tbl = 'gsQuestionsEnglishComp' THEN
    RETURN CASE
      WHEN (r->>'publishedbyadmin')::boolean IS TRUE THEN 'P'
      WHEN (r->>'approvedbyadmin')::boolean IS TRUE THEN 'A'
      ELSE 'N'
    END;
  ELSE
    RETURN COALESCE(NULLIF(r->>'status', ''), 'N');
  END IF;
END $$;

-- The reject reason on a row, where the table has one.
CREATE OR REPLACE FUNCTION public."gsQuestionsStatusTracker_reason"(r JSONB) RETURNS TEXT
LANGUAGE sql IMMUTABLE AS $$
  SELECT COALESCE(r->>'adminRejectReason', r->>'rejectReason')
$$;

-- Logs an insert, or an update that changed the letter or the reject reason.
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

-- Triggers on the tracked tables -----------------------------------------------
DROP TRIGGER IF EXISTS "gsQuestionsMaths_status_tracker" ON public."gsQuestionsMaths";
CREATE TRIGGER "gsQuestionsMaths_status_tracker"
  AFTER INSERT OR UPDATE OF "status", "adminRejectReason" ON public."gsQuestionsMaths"
  FOR EACH ROW EXECUTE FUNCTION public."gsQuestionsStatusTracker_log"();

DROP TRIGGER IF EXISTS "gsQuestionsVR_status_tracker" ON public."gsQuestionsVR";
CREATE TRIGGER "gsQuestionsVR_status_tracker"
  AFTER INSERT OR UPDATE OF "status", "adminRejectReason" ON public."gsQuestionsVR"
  FOR EACH ROW EXECUTE FUNCTION public."gsQuestionsStatusTracker_log"();

DROP TRIGGER IF EXISTS "gsQuestionsNVR_status_tracker" ON public."gsQuestionsNVR";
CREATE TRIGGER "gsQuestionsNVR_status_tracker"
  AFTER INSERT OR UPDATE OF "status", "adminRejectReason" ON public."gsQuestionsNVR"
  FOR EACH ROW EXECUTE FUNCTION public."gsQuestionsStatusTracker_log"();

DROP TRIGGER IF EXISTS "gsQuestionsStoryCloze_status_tracker" ON public."gsQuestionsStoryCloze";
CREATE TRIGGER "gsQuestionsStoryCloze_status_tracker"
  AFTER INSERT OR UPDATE OF "status", "rejectReason" ON public."gsQuestionsStoryCloze"
  FOR EACH ROW EXECUTE FUNCTION public."gsQuestionsStatusTracker_log"();

DROP TRIGGER IF EXISTS "gsQuestionsEnglishComp_status_tracker" ON public."gsQuestionsEnglishComp";
CREATE TRIGGER "gsQuestionsEnglishComp_status_tracker"
  AFTER INSERT OR UPDATE OF "approvedbyadmin", "publishedbyadmin" ON public."gsQuestionsEnglishComp"
  FOR EACH ROW EXECUTE FUNCTION public."gsQuestionsStatusTracker_log"();

COMMIT;
