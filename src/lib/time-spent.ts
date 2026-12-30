import { prisma } from "@/lib/prisma";

/**
 * Time a student spent practising, per subject, for today, this week (from
 * Monday) and this month (from the 1st), on UK time.
 *
 * Built from what is already recorded:
 *   Maths, Verbal, Non-Verbal  each question's timeSpentOnQuestion
 *   English                    comprehension: reading time + each question's time;
 *                              Story Cloze: start to submission
 *   Verbal                     Word Duel: each finished turn's total time
 *   Maths                      Maths Duel: each finished turn's total time
 *
 * One question counts for at most QUESTION_CAP_SECONDS and one story for at
 * most STORY_CAP_SECONDS, so a tab left open does not read as hours of work.
 */

export const TIME_SUBJECTS = ["English", "Maths", "Verbal", "Non-Verbal"] as const;
export type TimeSubject = (typeof TIME_SUBJECTS)[number];
export type TimeTotals = Record<TimeSubject, number>;

export interface TimeSpent {
  today: TimeTotals;
  week: TimeTotals;
  month: TimeTotals;
}

const QUESTION_CAP_SECONDS = 5 * 60;
const STORY_CAP_SECONDS = 30 * 60;
const UK = "Europe/London";

/** Midnight UK time on the given UK calendar day, as an instant. */
function ukMidnight(year: number, month: number, day: number): Date {
  const wall = Date.UTC(year, month - 1, day);
  // London's offset at that moment: +1h in BST, 0 in GMT.
  const name = new Intl.DateTimeFormat("en-GB", { timeZone: UK, timeZoneName: "shortOffset" })
    .formatToParts(wall)
    .find((p) => p.type === "timeZoneName")?.value;
  const hours = Number(name?.replace("GMT", "") || 0);
  return new Date(wall - hours * 3_600_000);
}

/** The start of today, this week (Monday) and this month (the 1st), UK time. */
export function periodStarts(now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: UK, year: "numeric", month: "numeric", day: "numeric", weekday: "short" })
      .formatToParts(now)
      .map((p) => [p.type, p.value])
  );
  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);
  const sinceMonday = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(parts.weekday);
  // Date.UTC handles a Monday that falls in the previous month.
  const monday = new Date(Date.UTC(year, month - 1, day - sinceMonday));
  return {
    today: ukMidnight(year, month, day),
    week: ukMidnight(monday.getUTCFullYear(), monday.getUTCMonth() + 1, monday.getUTCDate()),
    month: ukMidnight(year, month, 1),
  };
}

const zero = (): TimeTotals => ({ English: 0, Maths: 0, Verbal: 0, "Non-Verbal": 0 });

const capped = (seconds: unknown, cap: number) => {
  const n = Number(seconds ?? 0);
  return Number.isFinite(n) && n > 0 ? Math.min(n, cap) : 0;
};

const questionSeconds = (qs: { timeSpentOnQuestion: unknown }[]) =>
  qs.reduce((n, q) => n + capped(q.timeSpentOnQuestion, QUESTION_CAP_SECONDS), 0);

/** Seconds per subject for today, this week and this month. */
export async function timeSpent(studentId: number): Promise<TimeSpent> {
  const starts = periodStarts();
  const from = starts.week < starts.month ? starts.week : starts.month;
  const id = BigInt(studentId);
  const q = { select: { timeSpentOnQuestion: true } } as const;

  const [maths, vr, nvr, english, stories, duels, mathsDuels] = await Promise.all([
    prisma.testTrackerMathMain.findMany({
      where: { studentId: id, testStartTime: { gte: from } },
      select: { testStartTime: true, questions: q },
    }),
    prisma.testTrackerVrMain.findMany({
      where: { studentId: id, testStartTime: { gte: from } },
      select: { testStartTime: true, questions: q },
    }),
    prisma.testTrackerNvrMain.findMany({
      where: { studentId: id, testStartTime: { gte: from } },
      select: { testStartTime: true, questions: q },
    }),
    prisma.testTrackerEnglishMain.findMany({
      where: { studentId: id, testStartTime: { gte: from } },
      select: { testStartTime: true, passageReadSeconds: true, questions: q },
    }),
    prisma.gsStoryClozeAttempt.findMany({
      where: { studentId: id, startedAt: { gte: from }, submittedAt: { not: null } },
      select: { startedAt: true, submittedAt: true },
    }),
    prisma.gsDuelWordsPlayer.findMany({
      where: { studentId: id, finishedAt: { gte: from } },
      select: { finishedAt: true, totalMs: true },
    }),
    prisma.gsDuelMathsPlayer.findMany({
      where: { studentId: id, finishedAt: { gte: from } },
      select: { finishedAt: true, totalMs: true },
    }),
  ]);

  const out: TimeSpent = { today: zero(), week: zero(), month: zero() };
  const add = (subject: TimeSubject, at: Date | null, seconds: number) => {
    if (!at || seconds <= 0) return;
    if (at >= starts.today) out.today[subject] += seconds;
    if (at >= starts.week) out.week[subject] += seconds;
    if (at >= starts.month) out.month[subject] += seconds;
  };

  for (const r of maths) add("Maths", r.testStartTime, questionSeconds(r.questions));
  for (const r of vr) add("Verbal", r.testStartTime, questionSeconds(r.questions));
  for (const r of nvr) add("Non-Verbal", r.testStartTime, questionSeconds(r.questions));
  for (const r of english) {
    add("English", r.testStartTime, capped(r.passageReadSeconds, STORY_CAP_SECONDS) + questionSeconds(r.questions));
  }
  for (const r of stories) {
    const seconds = (r.submittedAt!.getTime() - r.startedAt.getTime()) / 1000;
    add("English", r.startedAt, capped(seconds, STORY_CAP_SECONDS));
  }
  for (const r of duels) add("Verbal", r.finishedAt, r.totalMs / 1000);
  for (const r of mathsDuels) add("Maths", r.finishedAt, r.totalMs / 1000);

  for (const period of [out.today, out.week, out.month]) {
    for (const s of TIME_SUBJECTS) period[s] = Math.round(period[s]);
  }
  return out;
}
