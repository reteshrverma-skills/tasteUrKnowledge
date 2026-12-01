import { prisma } from "@/lib/prisma";

const SUBJECTS = [
  ["ENGLISH", "English"],
  ["MATHS", "Maths"],
  ["VERBAL", "Verbal"],
  ["NON_VERBAL", "Non-Verbal"],
] as const;

export type MockResult = {
  id: string;
  name: string;
  completedAt: Date;
  marks: number;
  total: number;
  /** Marks per subject across both sets, in the usual subject order. */
  subjects: { name: string; correct: number; total: number }[];
};

/** The student's finished mock papers, newest first, with a per-subject split. */
export async function mockResults(studentId: number): Promise<MockResult[]> {
  const finals = await prisma.mockTestFinalResult.findMany({
    where: { studentId },
    orderBy: { completedAt: "desc" },
    select: {
      testId: true,
      marksObtained: true,
      totalMarks: true,
      completedAt: true,
      test: { select: { name: true } },
    },
  });
  if (finals.length === 0) return [];

  const sections = await prisma.mockTestSectionAttempt.findMany({
    where: { attempt: { studentId, testId: { in: finals.map((f) => f.testId) } } },
    select: { correct: true, total: true, attempt: { select: { testId: true } }, section: { select: { subject: true } } },
  });

  return finals.map((f) => {
    const own = sections.filter((s) => s.attempt.testId === f.testId);
    return {
      id: String(f.testId),
      name: f.test.name,
      completedAt: f.completedAt,
      marks: f.marksObtained,
      total: f.totalMarks,
      subjects: SUBJECTS.flatMap(([code, name]) => {
        const rows = own.filter((s) => s.section.subject === code);
        const total = rows.reduce((n, s) => n + (s.total ?? 0), 0);
        return total > 0 ? [{ name, correct: rows.reduce((n, s) => n + (s.correct ?? 0), 0), total }] : [];
      }),
    };
  });
}
