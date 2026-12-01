import { prisma } from "@/lib/prisma";
import { SUBJECT_ORDER } from "@/lib/english";

/**
 * Per subject, how many questions this student has answered and how many of
 * those were right. Counted the same way as the parent's progress page:
 * every answer-sheet row, skipped ones included.
 */
export async function answerCounts(
  studentId: number
): Promise<Record<(typeof SUBJECT_ORDER)[number], { total: number; correct: number }>> {
  const tally = (rows: { isAnsRight: boolean | null; _count: { _all: number } }[]) => ({
    total: rows.reduce((n, r) => n + r._count._all, 0),
    correct: rows.filter((r) => r.isAnsRight).reduce((n, r) => n + r._count._all, 0),
  });
  const [english, maths, vr, nvr] = await Promise.all([
    prisma.testTrackerEnglish.groupBy({ by: ["isAnsRight"], where: { studentId }, _count: { _all: true } }),
    prisma.testTrackerMath.groupBy({ by: ["isAnsRight"], where: { studentId }, _count: { _all: true } }),
    prisma.testTrackerVr.groupBy({ by: ["isAnsRight"], where: { studentId }, _count: { _all: true } }),
    prisma.testTrackerNvr.groupBy({ by: ["isAnsRight"], where: { studentId }, _count: { _all: true } }),
  ]);
  return {
    English: tally(english),
    Maths: tally(maths),
    Verbal: tally(vr),
    "Non-Verbal": tally(nvr),
  };
}
