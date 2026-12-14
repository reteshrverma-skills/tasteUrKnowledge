-- Story Fill-in (English): a short story with numbered blanks and a word
-- bank. The student drags (or taps) words into the blanks, checks, gets one
-- retry for the wrong ones, then sees the answers with a reason for each.
--
--   gsStoryCloze             one story: title, text with {{1}}..{{n}} blanks,
--                            stage, extra (wrong) words, review status
--   gsStoryClozeBlank        the right word for each blank, and why
--   gsStoryClozeAttempt      one student's go at a story, first and final score
--   gsStoryClozeAttemptBlank the word placed in each blank, first and final
--
-- Stories reach students only once an admin approves them.
--
-- Additive only: four new tables, no existing row is changed. Running it
-- again does nothing.
--
-- Run this BEFORE deploying the matching schema.prisma.
--
-- Run once:  npx prisma db execute --file prisma/sql/074_gs_story_cloze.sql --schema prisma/schema.prisma

BEGIN;

CREATE TABLE IF NOT EXISTS public."gsStoryCloze" (
    "id"            BIGSERIAL      PRIMARY KEY,
    "title"         VARCHAR(200)   NOT NULL,
    -- The story, each blank written as {{1}}, {{2}} ... in reading order.
    "story"         TEXT           NOT NULL,
    "stage"         VARCHAR(50)    NOT NULL,
    "programmeCode" TEXT           NOT NULL DEFAULT 'GRAMMAR',
    -- Words in the bank that fit no blank.
    "distractors"   TEXT[]         NOT NULL DEFAULT '{}',
    "status"        VARCHAR(10)    NOT NULL DEFAULT 'draft' CHECK ("status" IN ('draft', 'approved', 'rejected')),
    "rejectReason"  TEXT,
    -- 'admin' (typed in) or 'ai' (drafted by Claude, then reviewed).
    "source"        VARCHAR(10)    NOT NULL DEFAULT 'admin' CHECK ("source" IN ('admin', 'ai')),
    "createdBy"     BIGINT         REFERENCES public."userProfile" ("id") ON DELETE SET NULL,
    "createdAt"     TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
    "updatedAt"     TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
    "reviewedBy"    BIGINT         REFERENCES public."userProfile" ("id") ON DELETE SET NULL,
    "reviewedAt"    TIMESTAMPTZ(3)
);

CREATE INDEX IF NOT EXISTS "gsStoryCloze_programme_stage_status_idx"
    ON public."gsStoryCloze" ("programmeCode", "stage", "status");

CREATE TABLE IF NOT EXISTS public."gsStoryClozeBlank" (
    "id"          BIGSERIAL    PRIMARY KEY,
    "storyId"     BIGINT       NOT NULL REFERENCES public."gsStoryCloze" ("id") ON DELETE CASCADE,
    "blankNo"     SMALLINT     NOT NULL,
    "answer"      VARCHAR(60)  NOT NULL,
    -- One line on why this word fits, shown after the final check.
    "explanation" TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS "gsStoryClozeBlank_storyId_blankNo_key"
    ON public."gsStoryClozeBlank" ("storyId", "blankNo");

CREATE TABLE IF NOT EXISTS public."gsStoryClozeAttempt" (
    "id"          BIGSERIAL      PRIMARY KEY,
    -- RESTRICT: a story with attempts is kept, so history is never lost.
    "storyId"     BIGINT         NOT NULL REFERENCES public."gsStoryCloze" ("id") ON DELETE RESTRICT,
    "studentId"   BIGINT         NOT NULL REFERENCES public."userProfile" ("id") ON DELETE CASCADE,
    "startedAt"   TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
    -- Null while the retry is still open.
    "submittedAt" TIMESTAMPTZ(3),
    "total"       SMALLINT       NOT NULL,
    "firstScore"  SMALLINT       NOT NULL,
    "finalScore"  SMALLINT,
    "retried"     BOOLEAN        NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS "gsStoryClozeAttempt_studentId_storyId_idx"
    ON public."gsStoryClozeAttempt" ("studentId", "storyId");

CREATE TABLE IF NOT EXISTS public."gsStoryClozeAttemptBlank" (
    "id"           BIGSERIAL   PRIMARY KEY,
    "attemptId"    BIGINT      NOT NULL REFERENCES public."gsStoryClozeAttempt" ("id") ON DELETE CASCADE,
    "blankNo"      SMALLINT    NOT NULL,
    "firstWord"    VARCHAR(60),
    "finalWord"    VARCHAR(60),
    "rightFirst"   BOOLEAN     NOT NULL DEFAULT false,
    "rightFinal"   BOOLEAN     NOT NULL DEFAULT false
);

CREATE UNIQUE INDEX IF NOT EXISTS "gsStoryClozeAttemptBlank_attemptId_blankNo_key"
    ON public."gsStoryClozeAttemptBlank" ("attemptId", "blankNo");

COMMIT;
