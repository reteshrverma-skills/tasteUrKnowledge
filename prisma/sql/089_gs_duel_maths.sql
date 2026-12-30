-- Maths Duel: two students answer the same 10 times-table questions
-- (4 multiplication, 2 division, 2 squares, 1 cube, 1 square root), each in
-- their own time, and the higher score wins. Works like Word Duel (073).
--
-- The questions are not stored anywhere. Each duel keeps a seed, and the
-- server rebuilds the same 10 questions from it (src/lib/maths-duel-questions.ts),
-- so both players always get the same set. The seed never leaves the server.
--
--   gsDuelMaths        one duel: code, stage, seed, timer, open/done/expired
--   gsDuelMathsPlayer  a seat in a duel (1 = creator, 2 = opponent) and its totals
--   gsDuelMathsAnswer  each question served to a player, and the answer given
--
-- Additive only: three new tables, no existing row is changed. Running it
-- again does nothing.
--
-- Run this BEFORE deploying the matching schema.prisma.
--
-- Run once:  npx prisma db execute --file prisma/sql/089_gs_duel_maths.sql --schema prisma/schema.prisma

BEGIN;

CREATE TABLE IF NOT EXISTS public."gsDuelMaths" (
    "id"               BIGSERIAL      PRIMARY KEY,
    -- Shared with a friend to join; upper-case letters and digits.
    "code"             VARCHAR(6)     NOT NULL,
    "kind"             VARCHAR(10)    NOT NULL CHECK ("kind" IN ('friend', 'random')),
    "programmeCode"    TEXT           NOT NULL,
    "stage"            VARCHAR(50)    NOT NULL,
    -- The questions are rebuilt from these two: the seed, and which version
    -- of the question rules made them.
    "seed"             BIGINT         NOT NULL,
    "generatorVersion" SMALLINT       NOT NULL DEFAULT 1,
    -- Fixed when the duel is made, so both players get the same clock.
    "questionCount"    SMALLINT       NOT NULL,
    "questionSeconds"  SMALLINT       NOT NULL,
    "status"           VARCHAR(10)    NOT NULL DEFAULT 'open' CHECK ("status" IN ('open', 'done', 'expired')),
    "createdBy"        BIGINT         REFERENCES public."userProfile" ("id") ON DELETE SET NULL,
    "createdAt"        TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
    "expiresAt"        TIMESTAMPTZ(3) NOT NULL,
    "finishedAt"       TIMESTAMPTZ(3)
);

CREATE UNIQUE INDEX IF NOT EXISTS "gsDuelMaths_code_key" ON public."gsDuelMaths" ("code");
CREATE INDEX IF NOT EXISTS "gsDuelMaths_match_idx"
    ON public."gsDuelMaths" ("kind", "status", "programmeCode", "stage");

CREATE TABLE IF NOT EXISTS public."gsDuelMathsPlayer" (
    "id"         BIGSERIAL      PRIMARY KEY,
    "duelId"     BIGINT         NOT NULL REFERENCES public."gsDuelMaths" ("id") ON DELETE CASCADE,
    "studentId"  BIGINT         NOT NULL REFERENCES public."userProfile" ("id") ON DELETE CASCADE,
    "seat"       SMALLINT       NOT NULL CHECK ("seat" IN (1, 2)),
    "joinedAt"   TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
    -- Null until every question has been answered (or timed out).
    "finishedAt" TIMESTAMPTZ(3),
    "score"      INTEGER        NOT NULL DEFAULT 0,
    "correct"    INTEGER        NOT NULL DEFAULT 0,
    "totalMs"    INTEGER        NOT NULL DEFAULT 0
);

CREATE UNIQUE INDEX IF NOT EXISTS "gsDuelMathsPlayer_duelId_seat_key"
    ON public."gsDuelMathsPlayer" ("duelId", "seat");
CREATE UNIQUE INDEX IF NOT EXISTS "gsDuelMathsPlayer_duelId_studentId_key"
    ON public."gsDuelMathsPlayer" ("duelId", "studentId");
CREATE INDEX IF NOT EXISTS "gsDuelMathsPlayer_studentId_idx"
    ON public."gsDuelMathsPlayer" ("studentId");

CREATE TABLE IF NOT EXISTS public."gsDuelMathsAnswer" (
    "id"            BIGSERIAL      PRIMARY KEY,
    "playerId"      BIGINT         NOT NULL REFERENCES public."gsDuelMathsPlayer" ("id") ON DELETE CASCADE,
    -- 1-10: which of the duel's rebuilt questions.
    "questionOrder" SMALLINT       NOT NULL,
    -- The server's clock: when the question was shown and answered.
    "servedAt"      TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
    "answeredAt"    TIMESTAMPTZ(3),
    -- A-E; null when the time ran out.
    "chosenOption"  VARCHAR(1),
    "isCorrect"     BOOLEAN        NOT NULL DEFAULT false,
    "points"        SMALLINT       NOT NULL DEFAULT 0,
    "timeMs"        INTEGER
);

CREATE UNIQUE INDEX IF NOT EXISTS "gsDuelMathsAnswer_playerId_questionOrder_key"
    ON public."gsDuelMathsAnswer" ("playerId", "questionOrder");

COMMIT;
