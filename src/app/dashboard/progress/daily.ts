import { prisma } from "@/lib/prisma";
import { SUBJECT_ORDER } from "@/lib/english";

/** How many days the Grammar School progress charts cover, today included. */
export const DAILY_DAYS = 30;

/** Days are counted in UK time, so a 23:30 round lands on the day it was sat. */
const TZ = "Europe/London";

export type DailyPoint = { day: string; attempted: number; right: number };
export type SubjectDaily = { subject: (typeof SUBJECT_ORDER)[number]; points: DailyPoint[] };

type Row = { day: string; attempted: bigint | number; right: bigint | number };

/**
 * Per subject, per day over the last DAILY_DAYS days: how many questions the
 * student answered and how many of those were right. Days with nothing
 * answered come back as zeros, so every subject has the same run of days.
 */
export async function dailyProgress(studentId: number): Promise<SubjectDaily[]> {
  const days = lastDays(DAILY_DAYS);
  const from = days[0];

  // The round's start time dates every answer in it. VR stores UTC without a
  // time zone; the others are timestamptz.
  const [english, maths, vr, nvr] = await Promise.all([
    prisma.$queryRaw<Row[]>`
      SELECT to_char((m."testStartTime" AT TIME ZONE ${TZ})::date, 'YYYY-MM-DD') AS day,
             COUNT(*) AS attempted, COUNT(*) FILTER (WHERE q."isAnsRight") AS right
        FROM "gsTestTrackerEnglish" q JOIN "gsTestTrackerEnglishMain" m ON m."id" = q."testId"
       WHERE q."studentId" = ${studentId}
         AND (m."testStartTime" AT TIME ZONE ${TZ})::date >= ${from}::date
       GROUP BY 1`,
    prisma.$queryRaw<Row[]>`
      SELECT to_char((m."testStartTime" AT TIME ZONE ${TZ})::date, 'YYYY-MM-DD') AS day,
             COUNT(*) AS attempted, COUNT(*) FILTER (WHERE q."isAnsRight") AS right
        FROM "gsTestTrackerMath" q JOIN "gsTestTrackerMathMain" m ON m."id" = q."testId"
       WHERE q."studentId" = ${studentId}
         AND (m."testStartTime" AT TIME ZONE ${TZ})::date >= ${from}::date
       GROUP BY 1`,
    prisma.$queryRaw<Row[]>`
      SELECT to_char(((m."testStartTime" AT TIME ZONE 'UTC') AT TIME ZONE ${TZ})::date, 'YYYY-MM-DD') AS day,
             COUNT(*) AS attempted, COUNT(*) FILTER (WHERE q."isAnsRight") AS right
        FROM "gsTestTrackerVR" q JOIN "gsTestTrackerVRMain" m ON m."id" = q."testId"
       WHERE q."studentId" = ${studentId}
         AND ((m."testStartTime" AT TIME ZONE 'UTC') AT TIME ZONE ${TZ})::date >= ${from}::date
       GROUP BY 1`,
    prisma.$queryRaw<Row[]>`
      SELECT to_char((m."testStartTime" AT TIME ZONE ${TZ})::date, 'YYYY-MM-DD') AS day,
             COUNT(*) AS attempted, COUNT(*) FILTER (WHERE q."isAnsRight") AS right
        FROM "gsTestTrackerNvr" q JOIN "gsTestTrackerNvrMain" m ON m."id" = q."testId"
       WHERE q."studentId" = ${studentId}
         AND (m."testStartTime" AT TIME ZONE ${TZ})::date >= ${from}::date
       GROUP BY 1`,
  ]);

  const fill = (rows: Row[]): DailyPoint[] => {
    const byDay = new Map(rows.map((r) => [r.day, r]));
    return days.map((day) => {
      const r = byDay.get(day);
      return { day, attempted: Number(r?.attempted ?? 0), right: Number(r?.right ?? 0) };
    });
  };

  return [
    { subject: "English", points: fill(english) },
    { subject: "Maths", points: fill(maths) },
    { subject: "Verbal", points: fill(vr) },
    { subject: "Non-Verbal", points: fill(nvr) },
  ];
}

/** The last n UK calendar days as YYYY-MM-DD, oldest first, today last. */
function lastDays(n: number): string[] {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
  const [y, m, d] = today.split("-").map(Number);
  return Array.from({ length: n }, (_, i) =>
    new Date(Date.UTC(y, m - 1, d - (n - 1 - i))).toISOString().slice(0, 10)
  );
}
