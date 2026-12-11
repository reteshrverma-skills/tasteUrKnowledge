-- Word Duel: two students answer the same 10 approved Verbal Synonyms /
-- Antonyms questions, each in their own time, and the higher score wins.
--
--   gsVrDuel        one duel: its code, stage, the questions, open/done/expired
--   gsVrDuelPlayer  a seat in a duel (1 = creator, 2 = opponent) and its totals
--   gsVrDuelAnswer  each question served to a player, and the answer given
--
-- Seats are unique per duel, so a duel can never take a third player even if
-- two students try to join at the same moment.
--
-- Additive only: three new tables, no existing row is changed. Running it
-- again does nothing.
--
-- Run this BEFORE deploying the matching schema.prisma.
--
-- Run once:  npx prisma db execute --file prisma/sql/073_gs_vr_duel.sql --schema prisma/schema.prisma

BEGIN;

CREATE TABLE IF NOT EXISTS public."gsVrDuel" (
    "id"            BIGSERIAL      PRIMARY KEY,
    -- Shared with a friend to join; upper-case letters and digits.
    "code"          VARCHAR(6)     NOT NULL,
    "kind"          VARCHAR(10)    NOT NULL CHECK ("kind" IN ('friend', 'random')),
    "programmeCode" TEXT           NOT NULL,
    "stage"         VARCHAR(50)    NOT NULL,
    -- gsQuestionsVR ids, in the order both players see them.
    "questionIds"   BIGINT[]       NOT NULL,
    "status"        VARCHAR(10)    NOT NULL DEFAULT 'open' CHECK ("status" IN ('open', 'done', 'expired')),
    "createdBy"     BIGINT         REFERENCES public."userProfile" ("id") ON DELETE SET NULL,
    "createdAt"     TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
    "expiresAt"     TIMESTAMPTZ(3) NOT NULL,
    "finishedAt"    TIMESTAMPTZ(3)
);

CREATE UNIQUE INDEX IF NOT EXISTS "gsVrDuel_code_key" ON public."gsVrDuel" ("code");
CREATE INDEX IF NOT EXISTS "gsVrDuel_match_idx"
    ON public."gsVrDuel" ("kind", "status", "programmeCode", "stage");

CREATE TABLE IF NOT EXISTS public."gsVrDuelPlayer" (
    "id"         BIGSERIAL      PRIMARY KEY,
    "duelId"     BIGINT         NOT NULL REFERENCES public."gsVrDuel" ("id") ON DELETE CASCADE,
    "studentId"  BIGINT         NOT NULL REFERENCES public."userProfile" ("id") ON DELETE CASCADE,
    "seat"       SMALLINT       NOT NULL CHECK ("seat" IN (1, 2)),
    "joinedAt"   TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
    -- Null until every question has been answered (or timed out).
    "finishedAt" TIMESTAMPTZ(3),
    "score"      INTEGER        NOT NULL DEFAULT 0,
    "correct"    INTEGER        NOT NULL DEFAULT 0,
    "totalMs"    INTEGER        NOT NULL DEFAULT 0
);

CREATE UNIQUE INDEX IF NOT EXISTS "gsVrDuelPlayer_duelId_seat_key"
    ON public."gsVrDuelPlayer" ("duelId", "seat");
CREATE UNIQUE INDEX IF NOT EXISTS "gsVrDuelPlayer_duelId_studentId_key"
    ON public."gsVrDuelPlayer" ("duelId", "studentId");
CREATE INDEX IF NOT EXISTS "gsVrDuelPlayer_studentId_idx"
    ON public."gsVrDuelPlayer" ("studentId");

CREATE TABLE IF NOT EXISTS public."gsVrDuelAnswer" (
    "id"            BIGSERIAL      PRIMARY KEY,
    "playerId"      BIGINT         NOT NULL REFERENCES public."gsVrDuelPlayer" ("id") ON DELETE CASCADE,
    "questionOrder" SMALLINT       NOT NULL,
    -- gsQuestionsVR id. No foreign key, like the test trackers.
    "questionId"    BIGINT         NOT NULL,
    -- The server's clock: when the question was shown and answered.
    "servedAt"      TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
    "answeredAt"    TIMESTAMPTZ(3),
    -- A-E; null when the time ran out.
    "chosenOption"  VARCHAR(1),
    "isCorrect"     BOOLEAN        NOT NULL DEFAULT false,
    "points"        SMALLINT       NOT NULL DEFAULT 0,
    "timeMs"        INTEGER
);

CREATE UNIQUE INDEX IF NOT EXISTS "gsVrDuelAnswer_playerId_questionOrder_key"
    ON public."gsVrDuelAnswer" ("playerId", "questionOrder");

COMMIT;
