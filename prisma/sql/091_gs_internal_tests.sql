-- Internal tests: test series made from our own question banks.
--
-- They run like the mock tests (050): sets, timed sections, a break, no
-- retakes, admin approval, access and results. The difference is that a test
-- holds references to bank questions, not its own copies.
--
-- Structure, maintained by admins:
--   gsInternalPattern         a test format, e.g. WEST_MIDLANDS
--   gsInternalCounty          a county and the pattern it follows; several
--                             counties can share one
--   gsInternalPatternStage    per stage: number of sets, break, how sets are sat
--   gsInternalPatternSection  per stage and set: subject, part, order,
--                             number of questions, minutes
--
-- Tests, same shape as gsMockTest...:
--   gsInternalTest                one test of a series (testNo)
--   gsInternalTestSection         its sections, copied from the structure when
--                                 the test is made, so later changes to the
--                                 structure never alter an existing test
--   gsInternalTestComp            link to the comprehension of a set
--   gsInternalTestQuestion        link to each bank question, in order
--   gsInternalTestAccess          who may sit it
--   gsInternalTestAttempt         one student sitting one set
--   gsInternalTestSectionAttempt  one section of a sitting, with its deadline
--   gsInternalTestResults         one answer
--   gsInternalTestFinalResult     the student's total
--
-- Rules the app follows (not expressible here):
--   * Active sections of a set are ordered 1, 2, 3... with no gaps.
--   * An English question belongs to the comprehension its test links to.
--   * A test is approved only when every section has questionCount questions
--     and all of them are still approved in the bank.
--
-- A bank question or comprehension used in a test cannot be deleted
-- (ON DELETE RESTRICT); reject it instead.
--
-- Additive only: 13 new tables plus the starting structure for Warwickshire
-- and Birmingham. No existing row is changed. Running it again does nothing,
-- and never overwrites what an admin has changed.
--
-- Run this BEFORE deploying the matching schema.prisma.
--
-- Run once:  npx prisma db execute --file prisma/sql/091_gs_internal_tests.sql --schema prisma/schema.prisma

BEGIN;

-- ---------------------------------------------------------------------------
-- Structure
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public."gsInternalPattern" (
    "code"          VARCHAR(40)    PRIMARY KEY CHECK ("code" ~ '^[A-Z][A-Z0-9_]*$'),
    "name"          TEXT           NOT NULL,
    "programmeCode" TEXT           NOT NULL DEFAULT 'GRAMMAR'
                    REFERENCES public."coreProgramme" ("code") ON UPDATE CASCADE ON DELETE RESTRICT,
    "isActive"      BOOLEAN        NOT NULL DEFAULT TRUE,
    "createdAt"     TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
    "updatedAt"     TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
    "updatedBy"     BIGINT         REFERENCES public."userProfile" ("id") ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS public."gsInternalCounty" (
    "code"        VARCHAR(40)    PRIMARY KEY CHECK ("code" ~ '^[A-Z][A-Z0-9_]*$'),
    "name"        TEXT           NOT NULL,
    "patternCode" VARCHAR(40)    NOT NULL
                  REFERENCES public."gsInternalPattern" ("code") ON UPDATE CASCADE ON DELETE RESTRICT,
    "sortOrder"   SMALLINT       NOT NULL DEFAULT 100,
    "isActive"    BOOLEAN        NOT NULL DEFAULT TRUE,
    "updatedAt"   TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
    "updatedBy"   BIGINT         REFERENCES public."userProfile" ("id") ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS "gsInternalCounty_patternCode_idx"
    ON public."gsInternalCounty" ("patternCode");

CREATE TABLE IF NOT EXISTS public."gsInternalPatternStage" (
    "id"           BIGSERIAL      PRIMARY KEY,
    "patternCode"  VARCHAR(40)    NOT NULL
                   REFERENCES public."gsInternalPattern" ("code") ON UPDATE CASCADE ON DELETE RESTRICT,
    "stage"        VARCHAR(50)    NOT NULL
                   CHECK ("stage" IN ('Starter', 'Explorer', 'Navigator', 'Challenger', 'Master')),
    "setCount"     SMALLINT       NOT NULL DEFAULT 2 CHECK ("setCount" IN (1, 2)),
    -- TOGETHER: Set 2 follows the break. SEPARATE_DAYS: one set a day.
    -- CHOICE: the child or parent decides.
    "setMode"      VARCHAR(20)    NOT NULL DEFAULT 'TOGETHER'
                   CHECK ("setMode" IN ('TOGETHER', 'SEPARATE_DAYS', 'CHOICE')),
    "breakMinutes" SMALLINT       NOT NULL DEFAULT 15 CHECK ("breakMinutes" BETWEEN 0 AND 120),
    "updatedAt"    TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
    "updatedBy"    BIGINT         REFERENCES public."userProfile" ("id") ON DELETE SET NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "gsInternalPatternStage_patternCode_stage_key"
    ON public."gsInternalPatternStage" ("patternCode", "stage");

CREATE TABLE IF NOT EXISTS public."gsInternalPatternSection" (
    "id"              BIGSERIAL      PRIMARY KEY,
    "patternStageId"  BIGINT         NOT NULL
                      REFERENCES public."gsInternalPatternStage" ("id") ON DELETE RESTRICT,
    "setNo"           SMALLINT       NOT NULL CHECK ("setNo" IN (1, 2)),
    "subject"         VARCHAR(20)    NOT NULL
                      CHECK ("subject" IN ('ENGLISH', 'MATHS', 'VERBAL', 'NON_VERBAL')),
    -- 1 unless the subject is split into separately timed parts.
    "part"            SMALLINT       NOT NULL DEFAULT 1 CHECK ("part" BETWEEN 1 AND 9),
    "sectionOrder"    SMALLINT       NOT NULL CHECK ("sectionOrder" >= 1),
    "questionCount"   SMALLINT       NOT NULL CHECK ("questionCount" BETWEEN 1 AND 100),
    "durationMinutes" SMALLINT       NOT NULL CHECK ("durationMinutes" BETWEEN 1 AND 120),
    -- An admin removes a section by switching it off; the row stays.
    "isActive"        BOOLEAN        NOT NULL DEFAULT TRUE,
    "updatedAt"       TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
    "updatedBy"       BIGINT         REFERENCES public."userProfile" ("id") ON DELETE SET NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "gsInternalPatternSection_stage_set_subject_part_key"
    ON public."gsInternalPatternSection" ("patternStageId", "setNo", "subject", "part");

-- ---------------------------------------------------------------------------
-- The test
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public."gsInternalTest" (
    "id"                  BIGSERIAL      PRIMARY KEY,
    "patternCode"         VARCHAR(40)    NOT NULL
                          REFERENCES public."gsInternalPattern" ("code") ON UPDATE CASCADE ON DELETE RESTRICT,
    "stage"               VARCHAR(50)    NOT NULL
                          CHECK ("stage" IN ('Starter', 'Explorer', 'Navigator', 'Challenger', 'Master')),
    -- Position in the series: 1, 2, 3... per pattern and stage.
    "testNo"              SMALLINT       NOT NULL CHECK ("testNo" >= 1),
    "name"                TEXT           NOT NULL,
    "programmeCode"       TEXT           NOT NULL DEFAULT 'GRAMMAR'
                          REFERENCES public."coreProgramme" ("code") ON UPDATE CASCADE ON DELETE RESTRICT,
    -- Copied from the structure when the test is made.
    "setCount"            SMALLINT       NOT NULL DEFAULT 2 CHECK ("setCount" IN (1, 2)),
    "setMode"             VARCHAR(20)    NOT NULL DEFAULT 'TOGETHER'
                          CHECK ("setMode" IN ('TOGETHER', 'SEPARATE_DAYS', 'CHOICE')),
    "breakMinutes"        SMALLINT       NOT NULL DEFAULT 15 CHECK ("breakMinutes" BETWEEN 0 AND 120),
    -- First day students can start; open for availableDays days.
    "testDate"            DATE           NOT NULL,
    "availableDays"       SMALLINT       NOT NULL DEFAULT 7 CHECK ("availableDays" BETWEEN 1 AND 365),
    -- Students see a test only once an admin has approved it.
    "approvedByAdmin"     BOOLEAN        NOT NULL DEFAULT FALSE,
    "approvedByAdminDate" TIMESTAMPTZ(3),
    "createdDate"         TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
    "createdBy"           BIGINT         REFERENCES public."userProfile" ("id") ON DELETE SET NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "gsInternalTest_patternCode_stage_testNo_key"
    ON public."gsInternalTest" ("patternCode", "stage", "testNo");
CREATE INDEX IF NOT EXISTS "gsInternalTest_programme_approved_testDate_idx"
    ON public."gsInternalTest" ("programmeCode", "approvedByAdmin", "testDate");

CREATE TABLE IF NOT EXISTS public."gsInternalTestSection" (
    "id"              BIGSERIAL   PRIMARY KEY,
    "testId"          BIGINT      NOT NULL REFERENCES public."gsInternalTest" ("id") ON DELETE CASCADE,
    "setNo"           SMALLINT    NOT NULL CHECK ("setNo" IN (1, 2)),
    "subject"         VARCHAR(20) NOT NULL
                      CHECK ("subject" IN ('ENGLISH', 'MATHS', 'VERBAL', 'NON_VERBAL')),
    "part"            SMALLINT    NOT NULL DEFAULT 1 CHECK ("part" BETWEEN 1 AND 9),
    "sectionOrder"    SMALLINT    NOT NULL CHECK ("sectionOrder" >= 1),
    "questionCount"   SMALLINT    NOT NULL CHECK ("questionCount" BETWEEN 1 AND 100),
    "durationMinutes" SMALLINT    NOT NULL CHECK ("durationMinutes" BETWEEN 1 AND 120)
);

CREATE UNIQUE INDEX IF NOT EXISTS "gsInternalTestSection_testId_setNo_subject_part_key"
    ON public."gsInternalTestSection" ("testId", "setNo", "subject", "part");
CREATE UNIQUE INDEX IF NOT EXISTS "gsInternalTestSection_testId_setNo_sectionOrder_key"
    ON public."gsInternalTestSection" ("testId", "setNo", "sectionOrder");

-- The comprehension of a set: one per set, never the same one twice in a test.
CREATE TABLE IF NOT EXISTS public."gsInternalTestComp" (
    "id"            BIGSERIAL PRIMARY KEY,
    "testId"        BIGINT    NOT NULL REFERENCES public."gsInternalTest" ("id") ON DELETE CASCADE,
    "setNo"         SMALLINT  NOT NULL CHECK ("setNo" IN (1, 2)),
    "englishCompId" BIGINT    NOT NULL REFERENCES public."gsQuestionsEnglishComp" ("id") ON DELETE RESTRICT
);

CREATE UNIQUE INDEX IF NOT EXISTS "gsInternalTestComp_testId_setNo_key"
    ON public."gsInternalTestComp" ("testId", "setNo");
CREATE UNIQUE INDEX IF NOT EXISTS "gsInternalTestComp_englishCompId_testId_key"
    ON public."gsInternalTestComp" ("englishCompId", "testId");

-- One question: its place in the test and a link to exactly one bank row.
CREATE TABLE IF NOT EXISTS public."gsInternalTestQuestion" (
    "id"                BIGSERIAL      PRIMARY KEY,
    "testId"            BIGINT         NOT NULL,
    "setNo"             SMALLINT       NOT NULL,
    "subject"           VARCHAR(20)    NOT NULL,
    "part"              SMALLINT       NOT NULL DEFAULT 1,
    -- 1, 2, 3... across the subject within the set, carrying on over its parts.
    "questionOrder"     SMALLINT       NOT NULL CHECK ("questionOrder" >= 1),
    "englishQuestionId" BIGINT         REFERENCES public."gsQuestionsEnglish" ("id") ON DELETE RESTRICT,
    "mathsQuestionId"   BIGINT         REFERENCES public."gsQuestionsMaths" ("id") ON DELETE RESTRICT,
    "vrQuestionId"      BIGINT         REFERENCES public."gsQuestionsVR" ("id") ON DELETE RESTRICT,
    "nvrQuestionId"     BIGINT         REFERENCES public."gsQuestionsNVR" ("id") ON DELETE RESTRICT,
    "createdDate"       TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
    CONSTRAINT "gsInternalTestQuestion_section_fkey"
        FOREIGN KEY ("testId", "setNo", "subject", "part")
        REFERENCES public."gsInternalTestSection" ("testId", "setNo", "subject", "part") ON DELETE CASCADE,
    -- Exactly one link, and the one that matches the subject.
    CONSTRAINT "gsInternalTestQuestion_link_check" CHECK (
        num_nonnulls("englishQuestionId", "mathsQuestionId", "vrQuestionId", "nvrQuestionId") = 1
        AND CASE "subject"
              WHEN 'ENGLISH'    THEN "englishQuestionId" IS NOT NULL
              WHEN 'MATHS'      THEN "mathsQuestionId" IS NOT NULL
              WHEN 'VERBAL'     THEN "vrQuestionId" IS NOT NULL
              WHEN 'NON_VERBAL' THEN "nvrQuestionId" IS NOT NULL
              ELSE FALSE
            END
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS "gsInternalTestQuestion_testId_setNo_subject_questionOrder_key"
    ON public."gsInternalTestQuestion" ("testId", "setNo", "subject", "questionOrder");
-- A question appears once per test. Question first, so these also answer
-- "which tests use this question?".
CREATE UNIQUE INDEX IF NOT EXISTS "gsInternalTestQuestion_englishQuestionId_testId_key"
    ON public."gsInternalTestQuestion" ("englishQuestionId", "testId");
CREATE UNIQUE INDEX IF NOT EXISTS "gsInternalTestQuestion_mathsQuestionId_testId_key"
    ON public."gsInternalTestQuestion" ("mathsQuestionId", "testId");
CREATE UNIQUE INDEX IF NOT EXISTS "gsInternalTestQuestion_vrQuestionId_testId_key"
    ON public."gsInternalTestQuestion" ("vrQuestionId", "testId");
CREATE UNIQUE INDEX IF NOT EXISTS "gsInternalTestQuestion_nvrQuestionId_testId_key"
    ON public."gsInternalTestQuestion" ("nvrQuestionId", "testId");

-- ---------------------------------------------------------------------------
-- Access: withdrawing sets revokedAt; the row is never deleted
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public."gsInternalTestAccess" (
    "id"        BIGSERIAL      PRIMARY KEY,
    "testId"    BIGINT         NOT NULL REFERENCES public."gsInternalTest" ("id") ON DELETE RESTRICT,
    "studentId" BIGINT         NOT NULL REFERENCES public."userProfile" ("id") ON DELETE CASCADE,
    "grantedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
    "grantedBy" BIGINT         REFERENCES public."userProfile" ("id") ON DELETE SET NULL,
    "revokedAt" TIMESTAMPTZ(3),
    "revokedBy" BIGINT         REFERENCES public."userProfile" ("id") ON DELETE SET NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "gsInternalTestAccess_testId_studentId_key"
    ON public."gsInternalTestAccess" ("testId", "studentId");
CREATE INDEX IF NOT EXISTS "gsInternalTestAccess_studentId_idx"
    ON public."gsInternalTestAccess" ("studentId");

-- ---------------------------------------------------------------------------
-- Sittings and results
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public."gsInternalTestAttempt" (
    "id"               BIGSERIAL      PRIMARY KEY,
    "testId"           BIGINT         NOT NULL REFERENCES public."gsInternalTest" ("id") ON DELETE RESTRICT,
    "studentId"        BIGINT         NOT NULL REFERENCES public."userProfile" ("id") ON DELETE CASCADE,
    "setNo"            SMALLINT       NOT NULL CHECK ("setNo" IN (1, 2)),
    "startedAt"        TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
    "submittedAt"      TIMESTAMPTZ(3),
    -- null while in progress
    "completionReason" TEXT           CHECK ("completionReason" IN ('submitted', 'timed_out', 'paper_closed')),
    "marksObtained"    INTEGER,
    "totalMarks"       INTEGER,
    CONSTRAINT "gsInternalTestAttempt_marks_check"
        CHECK ("marksObtained" IS NULL
               OR ("totalMarks" IS NOT NULL AND "marksObtained" BETWEEN 0 AND "totalMarks"))
);

-- No retakes.
CREATE UNIQUE INDEX IF NOT EXISTS "gsInternalTestAttempt_testId_studentId_setNo_key"
    ON public."gsInternalTestAttempt" ("testId", "studentId", "setNo");
CREATE INDEX IF NOT EXISTS "gsInternalTestAttempt_studentId_startedAt_idx"
    ON public."gsInternalTestAttempt" ("studentId", "startedAt");

CREATE TABLE IF NOT EXISTS public."gsInternalTestSectionAttempt" (
    "id"                 BIGSERIAL      PRIMARY KEY,
    "attemptId"          BIGINT         NOT NULL REFERENCES public."gsInternalTestAttempt" ("id") ON DELETE CASCADE,
    "sectionId"          BIGINT         NOT NULL REFERENCES public."gsInternalTestSection" ("id") ON DELETE RESTRICT,
    "startedAt"          TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
    -- startedAt + durationMinutes, cut short at the test's closing time.
    "endsAt"             TIMESTAMPTZ(3) NOT NULL,
    "endedAt"            TIMESTAMPTZ(3),
    "completionReason"   TEXT           CHECK ("completionReason" IN ('submitted', 'timed_out', 'paper_closed')),
    "correct"            INTEGER,
    "total"              INTEGER,
    -- English: seconds from the passage appearing to the first answer.
    "passageReadSeconds" DECIMAL(7, 2),
    CONSTRAINT "gsInternalTestSectionAttempt_ends_check" CHECK ("endsAt" >= "startedAt")
);

CREATE UNIQUE INDEX IF NOT EXISTS "gsInternalTestSectionAttempt_attemptId_sectionId_key"
    ON public."gsInternalTestSectionAttempt" ("attemptId", "sectionId");

CREATE TABLE IF NOT EXISTS public."gsInternalTestResults" (
    "id"                  BIGSERIAL      PRIMARY KEY,
    "sectionAttemptId"    BIGINT         NOT NULL REFERENCES public."gsInternalTestSectionAttempt" ("id") ON DELETE CASCADE,
    -- Restrict: deleting a question must not erase a child's answer to it.
    "questionId"          BIGINT         NOT NULL REFERENCES public."gsInternalTestQuestion" ("id") ON DELETE RESTRICT,
    "studentId"           BIGINT         NOT NULL REFERENCES public."userProfile" ("id") ON DELETE CASCADE,
    -- null when skipped.
    "chosenOption"        CHAR(1)        CHECK ("chosenOption" IN ('A', 'B', 'C', 'D', 'E')),
    -- The bank's answer when it was marked: a later edit never changes a mark.
    "correctOption"       CHAR(1)        NOT NULL,
    "isCorrect"           BOOLEAN        NOT NULL DEFAULT FALSE,
    "isSkipped"           BOOLEAN        NOT NULL DEFAULT FALSE,
    "timeSpentOnQuestion" DECIMAL(7, 2),
    "questionOrder"       SMALLINT,
    "topic"               TEXT,
    "flaggedUnclear"      BOOLEAN        NOT NULL DEFAULT FALSE,
    "answeredAt"          TIMESTAMPTZ(3) NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "gsInternalTestResults_sectionAttemptId_questionId_key"
    ON public."gsInternalTestResults" ("sectionAttemptId", "questionId");
CREATE INDEX IF NOT EXISTS "gsInternalTestResults_studentId_questionId_idx"
    ON public."gsInternalTestResults" ("studentId", "questionId");

CREATE TABLE IF NOT EXISTS public."gsInternalTestFinalResult" (
    "id"            BIGSERIAL      PRIMARY KEY,
    "testId"        BIGINT         NOT NULL REFERENCES public."gsInternalTest" ("id") ON DELETE RESTRICT,
    "studentId"     BIGINT         NOT NULL REFERENCES public."userProfile" ("id") ON DELETE CASCADE,
    "marksObtained" INTEGER        NOT NULL,
    "totalMarks"    INTEGER        NOT NULL,
    "completedAt"   TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
    CONSTRAINT "gsInternalTestFinalResult_marks_check"
        CHECK ("totalMarks" > 0 AND "marksObtained" BETWEEN 0 AND "totalMarks")
);

CREATE UNIQUE INDEX IF NOT EXISTS "gsInternalTestFinalResult_testId_studentId_key"
    ON public."gsInternalTestFinalResult" ("testId", "studentId");

-- ---------------------------------------------------------------------------
-- Starting structure. Skipped entirely once the pattern exists, so a second
-- run cannot undo an admin's changes.
-- ---------------------------------------------------------------------------
DO $do$
BEGIN
    IF EXISTS (SELECT 1 FROM public."gsInternalPattern" WHERE "code" = 'WEST_MIDLANDS') THEN
        RETURN;
    END IF;

    INSERT INTO public."gsInternalPattern" ("code", "name") VALUES ('WEST_MIDLANDS', 'West Midlands');

    INSERT INTO public."gsInternalCounty" ("code", "name", "patternCode", "sortOrder") VALUES
        ('WARWICKSHIRE', 'Warwickshire', 'WEST_MIDLANDS', 1),
        ('BIRMINGHAM',   'Birmingham',   'WEST_MIDLANDS', 2);

    INSERT INTO public."gsInternalPatternStage" ("patternCode", "stage", "setMode") VALUES
        ('WEST_MIDLANDS', 'Starter',    'SEPARATE_DAYS'),
        ('WEST_MIDLANDS', 'Explorer',   'SEPARATE_DAYS'),
        ('WEST_MIDLANDS', 'Navigator',  'SEPARATE_DAYS'),
        ('WEST_MIDLANDS', 'Challenger', 'CHOICE'),
        ('WEST_MIDLANDS', 'Master',     'TOGETHER');

    -- Both sets start with the same sections.
    INSERT INTO public."gsInternalPatternSection"
        ("patternStageId", "setNo", "subject", "part", "sectionOrder", "questionCount", "durationMinutes")
    SELECT st."id", s.set_no, v.subject, v.part, v.section_order, v.questions, v.minutes
      FROM (VALUES
        ('Starter',    'ENGLISH',    1, 1,  4,  6),
        ('Starter',    'MATHS',      1, 2,  5,  6),
        ('Starter',    'VERBAL',     1, 3,  4,  4),
        ('Starter',    'NON_VERBAL', 1, 4,  4,  4),
        ('Explorer',   'ENGLISH',    1, 1,  7,  9),
        ('Explorer',   'MATHS',      1, 2,  8,  9),
        ('Explorer',   'VERBAL',     1, 3,  7,  6),
        ('Explorer',   'NON_VERBAL', 1, 4,  6,  6),
        ('Navigator',  'ENGLISH',    1, 1, 11, 12),
        ('Navigator',  'MATHS',      1, 2, 12, 12),
        ('Navigator',  'VERBAL',     1, 3, 12,  8),
        ('Navigator',  'NON_VERBAL', 1, 4,  5,  4),
        ('Navigator',  'NON_VERBAL', 2, 5,  5,  4),
        ('Challenger', 'ENGLISH',    1, 1, 18, 15),
        ('Challenger', 'MATHS',      1, 2, 20, 15),
        ('Challenger', 'VERBAL',     1, 3, 20, 10),
        ('Challenger', 'NON_VERBAL', 1, 4,  8,  4),
        ('Challenger', 'NON_VERBAL', 2, 5,  8,  4),
        ('Challenger', 'NON_VERBAL', 3, 6,  8,  4),
        ('Master',     'ENGLISH',    1, 1, 18, 15),
        ('Master',     'MATHS',      1, 2, 20, 15),
        ('Master',     'VERBAL',     1, 3, 20, 10),
        ('Master',     'NON_VERBAL', 1, 4,  8,  4),
        ('Master',     'NON_VERBAL', 2, 5,  8,  4),
        ('Master',     'NON_VERBAL', 3, 6,  8,  4)
      ) AS v(stage, subject, part, section_order, questions, minutes)
      JOIN public."gsInternalPatternStage" st
        ON st."patternCode" = 'WEST_MIDLANDS' AND st."stage" = v.stage
     CROSS JOIN (VALUES (1), (2)) AS s(set_no);
END
$do$;

COMMIT;

-- Check (expect 17/20, 28/30, 45/40, 82/52, 82/52 questions/minutes per set):
-- SELECT st."stage", s."setNo", sum(s."questionCount") AS questions, sum(s."durationMinutes") AS minutes
--   FROM public."gsInternalPatternSection" s
--   JOIN public."gsInternalPatternStage" st ON st."id" = s."patternStageId"
--  WHERE s."isActive" GROUP BY st."id", st."stage", s."setNo" ORDER BY st."id", s."setNo";
