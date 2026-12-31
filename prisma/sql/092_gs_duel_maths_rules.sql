-- Maths Duel settings, changed by admins on /admin/config/maths-duel.
--
-- An open duel rebuilds its questions from its seed and these settings, so a
-- saved version is never changed: each save adds a new row. New duels use the
-- highest version; a duel keeps the one in gsDuelMaths."generatorVersion".
-- Version 1 is the original settings, kept in src/lib/maths-duel-config.ts,
-- so this table starts empty and its versions start at 2.
--
--   rules  {"plan": {"multiply": 4, ...}, "stages": [{"stage": "Starter", ...}]}
--
-- The database refuses UPDATE of the rules and DELETE.
--
-- Additive only: one new table. Running it again does nothing.
--
-- Run once:  npx prisma db execute --file prisma/sql/092_gs_duel_maths_rules.sql --schema prisma/schema.prisma

BEGIN;

CREATE TABLE IF NOT EXISTS public."gsDuelMathsRules" (
    "version"   SMALLINT       PRIMARY KEY CHECK ("version" >= 2),
    "rules"     JSONB          NOT NULL CHECK (jsonb_typeof("rules") = 'object'),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
    "createdBy" BIGINT         REFERENCES public."userProfile" ("id") ON DELETE SET NULL
);

CREATE OR REPLACE FUNCTION public."gsDuelMathsRules_keep"() RETURNS trigger
LANGUAGE plpgsql AS $fn$
BEGIN
    -- createdBy may still be cleared when that admin's account goes.
    IF TG_OP = 'UPDATE' AND NEW."version" = OLD."version" AND NEW."rules" = OLD."rules" THEN
        RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Saved Maths Duel rules cannot be changed or deleted: duels depend on them';
END
$fn$;

CREATE OR REPLACE TRIGGER "gsDuelMathsRules_keep"
    BEFORE UPDATE OR DELETE ON public."gsDuelMathsRules"
    FOR EACH ROW EXECUTE FUNCTION public."gsDuelMathsRules_keep"();

COMMIT;
