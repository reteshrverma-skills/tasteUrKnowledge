-- Remove 370 NVR questions by id (list supplied as id.txt, 2026-12-07).
--
-- 17 student answer rows in "testTrackerNvr" point at these questions and the
-- foreign key is ON DELETE RESTRICT, so those answers are removed with them.
-- Both are copied to backup tables first, so anything can be put back.
--
-- Stops with an error, changing nothing, if any count is not what is expected.
--
-- Run once:  npx prisma db execute --file prisma/sql/067_remove_nvr_questions_by_id.sql --schema prisma/schema.prisma

BEGIN;

CREATE TEMP TABLE del_ids (id BIGINT PRIMARY KEY) ON COMMIT DROP;
INSERT INTO del_ids (id)
SELECT unnest(ARRAY[
    320, 332, 333, 338, 430, 433, 448, 454, 455, 456, 458, 489, 498, 500, 603, 605, 608, 612,
    615, 616, 617, 618, 620, 623, 633, 639, 640, 643, 692, 903, 905, 947, 1015, 1042, 1054,
    1057, 1062, 1065, 1067, 1101, 1103, 1104, 1105, 1106, 1107, 1109, 1110, 1111, 1114, 1118,
    1120, 1121, 1122, 1126, 1127, 1130, 1134, 1135, 1136, 1137, 1139, 1145, 1165, 1197, 1407,
    1430, 1518, 1523, 1525, 1528, 1531, 1535, 1536, 1538, 1539, 1540, 1541, 1542, 1545, 1552,
    1553, 1558, 1562, 1570, 1601, 1602, 1606, 1607, 1608, 1609, 1610, 1612, 1613, 1614, 1616,
    1617, 1618, 1619, 1620, 1621, 1622, 1623, 1628, 1630, 1631, 1633, 1634, 1636, 1638, 1639,
    1643, 1645, 1648, 1652, 1657, 1658, 1683, 1748, 1801, 1805, 1809, 1813, 1823, 1829, 1830,
    1831, 1834, 1835, 1839, 1840, 1844, 1846, 1847, 1852, 1853, 1854, 1856, 1878, 1905, 1912,
    1917, 1918, 1948, 1958, 1959, 2001, 2002, 2003, 2007, 2010, 2012, 2014, 2017, 2018, 2023,
    2024, 2025, 2027, 2028, 2030, 2032, 2034, 2035, 2037, 2038, 2039, 2055, 2056, 2059, 2375,
    2385, 2395, 2400, 2410, 2415, 2420, 2430, 2445, 2450, 2453, 2455, 2459, 2463, 2465, 2467,
    2469, 2493, 2495, 2497, 2502, 2506, 2508, 2510, 2513, 2515, 2517, 2518, 2519, 2599, 2603,
    2613, 2615, 2617, 2647, 2662, 2663, 2664, 2715, 2725, 2726, 2727, 2729, 2734, 2735, 2736,
    2770, 2779, 2780, 2781, 2783, 2784, 2786, 2787, 2788, 2789, 2790, 2912, 3027, 3029, 3031,
    3032, 3033, 3035, 3036, 3038, 3040, 3041, 3090, 3154, 3200, 3213, 3218, 3223, 3229, 3312,
    3409, 3415, 3427, 3457, 3465, 3486, 3494, 3500, 3552, 3556, 3561, 3563, 3575, 3580, 3581,
    3591, 3592, 3593, 3597, 3599, 3609, 3652, 3656, 3669, 3687, 3877, 3902, 3903, 3908, 3912,
    3921, 3931, 4006, 4010, 4012, 4013, 4016, 4017, 4018, 4019, 4024, 4025, 4032, 4034, 4040,
    4042, 4043, 4045, 4054, 4060, 4067, 4105, 4106, 4107, 4108, 4109, 4110, 4111, 4112, 4113,
    4114, 4115, 4117, 4119, 4120, 4122, 4123, 4124, 4125, 4127, 4128, 4136, 4139, 4152, 4154,
    4155, 4158, 4159, 4160, 4161, 4166, 4167, 4168, 4169, 4170, 4171, 4172, 4177, 4178, 4189,
    4191, 4192, 4193, 4196, 4200, 4203, 4204, 4210, 4212, 4213, 4216, 4257, 4259, 4260, 4264,
    4265, 4267, 4270, 4273, 4282, 4283, 4289, 4297, 4298, 4347, 4594, 4599, 4914, 4920, 5551,
    5638, 5678, 5679, 5680, 6494
]::bigint[]);

-- 1. Back up the questions and the answers that point at them.
CREATE TABLE public."gsNvrQuestions_del_backup_20261207" AS
SELECT q.* FROM public."gsNvrQuestions" q WHERE q.id IN (SELECT id FROM del_ids);

CREATE TABLE public."testTrackerNvr_del_backup_20261207" AS
SELECT t.* FROM public."testTrackerNvr" t WHERE t."questionId" IN (SELECT id FROM del_ids);

DO $$
DECLARE
  ids_n INT := (SELECT COUNT(*) FROM del_ids);
  q_n   INT := (SELECT COUNT(*) FROM public."gsNvrQuestions_del_backup_20261207");
  t_n   INT := (SELECT COUNT(*) FROM public."testTrackerNvr_del_backup_20261207");
BEGIN
  RAISE NOTICE 'ids: %, questions backed up: %, answers backed up: %', ids_n, q_n, t_n;
  IF ids_n <> 370 OR q_n <> 370 THEN
    RAISE EXCEPTION 'Expected 370 questions, found % ids and % questions - nothing changed', ids_n, q_n;
  END IF;
END $$;

-- 2. Remove the answers that point at them, then the questions.
DELETE FROM public."testTrackerNvr" t
 WHERE t."questionId" IN (SELECT id FROM del_ids);

DELETE FROM public."gsNvrQuestions" q
 WHERE q.id IN (SELECT id FROM del_ids);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public."gsNvrQuestions" WHERE id IN (SELECT id FROM del_ids))
     OR EXISTS (SELECT 1 FROM public."testTrackerNvr" WHERE "questionId" IN (SELECT id FROM del_ids)) THEN
    RAISE EXCEPTION 'Something was not removed - nothing changed';
  END IF;
END $$;

COMMIT;

-- ---------------------------------------------------------------------------
-- To put everything back (run on its own, only if needed):
--
--   BEGIN;
--   INSERT INTO public."gsNvrQuestions" SELECT * FROM public."gsNvrQuestions_del_backup_20261207";
--   INSERT INTO public."testTrackerNvr" SELECT * FROM public."testTrackerNvr_del_backup_20261207";
--   COMMIT;
--
-- Once you are sure, free the space the backups hold:
--
--   DROP TABLE public."gsNvrQuestions_del_backup_20261207";
--   DROP TABLE public."testTrackerNvr_del_backup_20261207";
-- ---------------------------------------------------------------------------
