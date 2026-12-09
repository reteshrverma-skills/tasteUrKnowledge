-- A nickname a parent can give their child (Children Profile). The child's
-- own screens show it in place of the first name. Unique across everyone,
-- ignoring case ("Ace" and "ace" cannot both exist); null for no nickname.
--
-- Additive only: one nullable column and one index, no existing row changes.
-- Running it again does nothing.
--
-- Run this BEFORE deploying the matching schema.prisma.
--
-- Run once:  npx prisma db execute --file prisma/sql/071_student_nickname.sql --schema prisma/schema.prisma

BEGIN;

ALTER TABLE public."userProfile" ADD COLUMN IF NOT EXISTS "nickName" VARCHAR(20);

CREATE UNIQUE INDEX IF NOT EXISTS "userProfile_nickName_lower_key"
    ON public."userProfile" (lower("nickName"))
    WHERE "nickName" IS NOT NULL;

COMMIT;
