-- 090: name the duel tables by game, Words and Maths, under gsDuel.
--
--   gsVrDuel           -> gsDuelWords          (Word Duel, migration 073)
--   gsVrDuelPlayer     -> gsDuelWordsPlayer
--   gsVrDuelAnswer     -> gsDuelWordsAnswer
--   gsMathsDuel        -> gsDuelMaths          (Maths Duel, migration 089 -
--   gsMathsDuelPlayer  -> gsDuelMathsPlayer     only if it was run with the
--   gsMathsDuelAnswer  -> gsDuelMathsAnswer     old names; 089 now creates
--                                               the new ones directly)
--
-- Rename only: no data moves, and columns, keys and defaults are unchanged.
-- Id sequences, indexes and constraints (keys, foreign keys, checks and
-- not-null) are renamed too, so their names match the tables. Safe to run
-- twice: each step is skipped when already done.
--
-- Deploy the app built with this schema at the same time: until then the
-- running app still looks for the old names and Word Duel fails.
--
-- Run with:
--   npx prisma db execute --file prisma/sql/090_duel_table_names.sql --schema prisma/schema.prisma

BEGIN;

DO $$
DECLARE
  pair TEXT[];
  old_name TEXT;
  new_name TEXT;
  r RECORD;
BEGIN
  -- Each old name is matched with the underscore after it, so 'gsVrDuel_'
  -- never catches 'gsVrDuelPlayer_...'. The order does not matter.
  FOREACH pair SLICE 1 IN ARRAY ARRAY[
    ARRAY['gsVrDuel',          'gsDuelWords'],
    ARRAY['gsVrDuelPlayer',    'gsDuelWordsPlayer'],
    ARRAY['gsVrDuelAnswer',    'gsDuelWordsAnswer'],
    ARRAY['gsMathsDuel',       'gsDuelMaths'],
    ARRAY['gsMathsDuelPlayer', 'gsDuelMathsPlayer'],
    ARRAY['gsMathsDuelAnswer', 'gsDuelMathsAnswer']
  ]
  LOOP
    old_name := pair[1];
    new_name := pair[2];

    -- The table
    IF to_regclass(format('public.%I', old_name)) IS NOT NULL
       AND to_regclass(format('public.%I', new_name)) IS NULL THEN
      EXECUTE format('ALTER TABLE public.%I RENAME TO %I', old_name, new_name);
    END IF;
    CONTINUE WHEN to_regclass(format('public.%I', new_name)) IS NULL;

    -- Its constraints: primary key, foreign keys, checks, not-null.
    FOR r IN
      SELECT c.conname
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname = 'public'
        AND t.relname = new_name
        AND c.conname LIKE replace(old_name, '_', '\_') || '\_%'
    LOOP
      EXECUTE format('ALTER TABLE public.%I RENAME CONSTRAINT %I TO %I',
                     new_name, r.conname, new_name || substr(r.conname, length(old_name) + 1));
    END LOOP;

    -- Its indexes and id sequence (not already renamed with a constraint).
    FOR r IN
      SELECT c.relname, c.relkind
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relkind IN ('i', 'S')
        AND c.relname LIKE replace(old_name, '_', '\_') || '\_%'
    LOOP
      EXECUTE format('ALTER %s public.%I RENAME TO %I',
                     CASE r.relkind WHEN 'i' THEN 'INDEX' ELSE 'SEQUENCE' END,
                     r.relname, new_name || substr(r.relname, length(old_name) + 1));
    END LOOP;
  END LOOP;
END $$;

COMMIT;

-- Check afterwards (should list only gsDuel... names):
-- SELECT relname, relkind FROM pg_class
--  WHERE relname ILIKE 'gs%duel%' ORDER BY relname;
