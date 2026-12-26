-- 087: drop the tracker's (table, status, date) index from 083. Nothing reads
-- the tracker by status, and the index was larger than half the table. The
-- per-question index (gsQuestionsStatusTracker_table_question_idx) stays.
-- No rows change. To bring it back:
--   CREATE INDEX "gsQuestionsStatusTracker_table_status_idx"
--     ON "gsQuestionsStatusTracker" ("subjectTableName", "status", "dateNtime");
--
--   npx prisma db execute --file prisma/sql/087_drop_tracker_status_index.sql --schema prisma/schema.prisma

DROP INDEX IF EXISTS public."gsQuestionsStatusTracker_table_status_idx";
