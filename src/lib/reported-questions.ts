import { prisma } from "@/lib/prisma";
import { vrQuestText } from "@/lib/vr-wording";
import { displayName } from "@/lib/english";
import { normaliseOption } from "@/lib/tracker";
import { PARENT_CONTACT_SELECT, parentContact, type ParentContact } from "@/lib/parent-contact";

/**
 * Questions students reported with "Answer not clear? Report it", for the
 * admin to review. A report lives on the student's own answer-sheet row:
 *
 *   flaggedUnclear true                         waiting for an admin
 *   flaggedUnclear false, flaggedUnclearAt set  reviewed by an admin
 *   flaggedUnclear false, flaggedUnclearAt null never reported, or taken back
 *
 * so the student can report the question again after a review.
 */

export const REPORT_SUBJECTS = [
  { key: "maths", label: "Maths" },
  { key: "vr", label: "Verbal" },
  { key: "nvr", label: "Non-Verbal" },
] as const;
export type ReportSubject = (typeof REPORT_SUBJECTS)[number]["key"];

/** Questions shown on one page of the queue. */
export const REPORTS_PAGE_SIZE = 50;

export function reportSubjectFrom(value: unknown): ReportSubject | null {
  return REPORT_SUBJECTS.find((s) => s.key === value)?.key ?? null;
}

const reportState = (reviewed: boolean) =>
  reviewed
    ? { flaggedUnclear: false, flaggedUnclearAt: { not: null } }
    : { flaggedUnclear: true };

const LATEST_FIRST = { _max: { flaggedUnclearAt: "desc" } } as const;

/** The ids of every reported question in this state, latest report first. */
async function reportedIds(subject: ReportSubject, programme: string, reviewed: boolean): Promise<bigint[]> {
  const where = { ...reportState(reviewed), question: { programmeCode: programme } };
  const groups =
    subject === "maths"
      ? await prisma.testTrackerMath.groupBy({ by: ["questionId"], where, orderBy: LATEST_FIRST })
      : subject === "vr"
      ? await prisma.testTrackerVr.groupBy({ by: ["questionId"], where, orderBy: LATEST_FIRST })
      : await prisma.testTrackerNvr.groupBy({ by: ["questionId"], where, orderBy: LATEST_FIRST });
  return groups.flatMap((g) => (g.questionId === null ? [] : [g.questionId]));
}

/** How many questions are waiting for review, per subject. */
export async function openReportCounts(programme: string): Promise<Record<ReportSubject, number>> {
  const [maths, vr, nvr] = await Promise.all(
    (["maths", "vr", "nvr"] as const).map((s) => reportedIds(s, programme, false))
  );
  return { maths: maths.length, vr: vr.length, nvr: nvr.length };
}

export interface QuestionContent {
  id: number;
  topic: string | null;
  subTopic: string | null;
  stage: string | null;
  quest: string | null;
  /** Raw SVG from the database: sanitise before rendering. */
  figure: string | null;
  /** Text; raw SVG for Non-Verbal, to be sanitised before rendering. */
  options: Record<"optionA" | "optionB" | "optionC" | "optionD" | "optionE", string | null>;
  answer: string | null;
  explanation: string | null;
  whyWrong: { letter: string; text: string }[];
  /** It has an animated walk-through of the answer. */
  hasGif: boolean;
}

export interface ReportedQuestion extends QuestionContent {
  reports: {
    rowId: number;
    /** The student's name with their login id, then the name alone. */
    student: string;
    child: string;
    chosen: string | null;
    at: Date | null;
    /** Who to email about it; null when no parent with an email is linked. */
    parent: ParentContact | null;
  }[];
}

const OPTIONS = { optionA: true, optionB: true, optionC: true, optionD: true, optionE: true } as const;
const WHY_WRONG = { whyWrongA: true, whyWrongB: true, whyWrongC: true, whyWrongD: true, whyWrongE: true } as const;
const COMMON = { id: true, topic: true, subTopic: true, stage: true, quest: true, ansChoice: true, ...OPTIONS } as const;

/** The question rows, in one shape whichever bank they are from. Never reads the large ansGif. */
async function questionRows(subject: ReportSubject, ids: bigint[]) {
  const where = { id: { in: ids } };
  const noWhyWrong = { whyWrongA: null, whyWrongB: null, whyWrongC: null, whyWrongD: null, whyWrongE: null };
  // Which have an answer GIF is asked apart, so the GIFs are never loaded.
  const gifArgs = { where: { ...where, ansGif: { not: null } }, select: { id: true } } as const;
  if (subject === "maths") {
    const [rows, withGif] = await Promise.all([
      prisma.gsMathsQuestion.findMany({ where, select: { ...COMMON, explanation: true, imageSvg: true } }),
      prisma.gsMathsQuestion.findMany(gifArgs),
    ]);
    const gifIds = new Set(withGif.map((q) => q.id));
    return rows.map(({ imageSvg, ...q }) => ({
      ...noWhyWrong,
      ...q,
      figure: imageSvg,
      hasGif: gifIds.has(q.id),
    }));
  }
  if (subject === "vr") {
    const [rows, withGif] = await Promise.all([
      prisma.gsVrQuestion.findMany({ where, select: { ...COMMON, ...WHY_WRONG, explanation: true } }),
      prisma.gsVrQuestion.findMany(gifArgs),
    ]);
    const gifIds = new Set(withGif.map((q) => q.id));
    return rows.map((q) => ({ ...q, quest: vrQuestText(q.quest, q.subTopic), figure: null, hasGif: gifIds.has(q.id) }));
  }
  const [rows, withGif] = await Promise.all([
    prisma.gsNvrQuestion.findMany({
      where,
      select: { ...COMMON, ...WHY_WRONG, ansExplain: true, stemFigure: true },
    }),
    prisma.gsNvrQuestion.findMany(gifArgs),
  ]);
  const gifIds = new Set(withGif.map((q) => q.id));
  return rows.map(({ ansExplain, stemFigure, ...q }) => ({
    ...q,
    explanation: ansExplain,
    figure: stemFigure,
    hasGif: gifIds.has(q.id),
  }));
}

/** A bank row as the pages show it. */
function contentOf(q: Awaited<ReturnType<typeof questionRows>>[number]): QuestionContent {
  const answer = normaliseOption(q.ansChoice);
  return {
    id: Number(q.id),
    topic: q.topic,
    subTopic: q.subTopic,
    stage: q.stage,
    quest: q.quest,
    figure: q.figure,
    options: {
      optionA: q.optionA,
      optionB: q.optionB,
      optionC: q.optionC,
      optionD: q.optionD,
      optionE: q.optionE,
    },
    answer,
    explanation: q.explanation,
    whyWrong: (["A", "B", "C", "D", "E"] as const).flatMap((letter) => {
      const text = q[`whyWrong${letter}`]?.trim();
      return text && letter !== answer ? [{ letter, text }] : [];
    }),
    hasGif: q.hasGif,
  };
}

/** These questions as the pages show them, in the order of `ids`; missing ones are left out. */
export async function questionContents(subject: ReportSubject, ids: bigint[]): Promise<QuestionContent[]> {
  const byId = new Map((await questionRows(subject, ids)).map((q) => [q.id, q]));
  return ids.flatMap((id) => {
    const q = byId.get(id);
    return q ? [contentOf(q)] : [];
  });
}

/** One question, or null when it is no longer in the bank. */
export async function questionContent(subject: ReportSubject, id: bigint): Promise<QuestionContent | null> {
  const [row] = await questionRows(subject, [id]);
  return row ? contentOf(row) : null;
}

/** One page of reported questions, latest report first, with who reported each. */
export async function reportedQuestions(
  subject: ReportSubject,
  programme: string,
  reviewed: boolean
): Promise<{ total: number; questions: ReportedQuestion[] }> {
  const allIds = await reportedIds(subject, programme, reviewed);
  const ids = allIds.slice(0, REPORTS_PAGE_SIZE);
  if (ids.length === 0) return { total: 0, questions: [] };

  const args = {
    where: { ...reportState(reviewed), questionId: { in: ids } },
    orderBy: { flaggedUnclearAt: "desc" },
    select: { id: true, questionId: true, studentId: true, chosenOption: true, flaggedUnclearAt: true },
  } as const;
  const [rows, reports] = await Promise.all([
    questionRows(subject, ids),
    subject === "maths"
      ? prisma.testTrackerMath.findMany(args)
      : subject === "vr"
      ? prisma.testTrackerVr.findMany(args)
      : prisma.testTrackerNvr.findMany(args),
  ]);

  // Looked up apart: Verbal's answer rows have no relation to the student.
  const studentIds = [...new Set(reports.flatMap((r) => (r.studentId === null ? [] : [r.studentId])))];
  const students = await prisma.userProfile.findMany({
    where: { id: { in: studentIds } },
    select: { id: true, fName: true, mName: true, lName: true, profileName: true, ...PARENT_CONTACT_SELECT },
  });
  const parentById = new Map(students.map((s) => [s.id, parentContact(s)]));
  const childById = new Map(students.map((s) => [s.id, displayName(s)]));
  const nameById = new Map(students.map((s) => [s.id, `${displayName(s)} (@${s.profileName})`]));
  const rowById = new Map(rows.map((q) => [q.id, q]));

  const questions = ids.flatMap((id) => {
    const q = rowById.get(id);
    if (!q) return [];
    return [
      {
        ...contentOf(q),
        reports: reports
          .filter((r) => r.questionId === id)
          .map((r) => ({
            rowId: Number(r.id),
            student: (r.studentId !== null && nameById.get(r.studentId)) || "Deleted student",
            child: (r.studentId !== null && childById.get(r.studentId)) || "Student",
            chosen: normaliseOption(r.chosenOption),
            at: r.flaggedUnclearAt,
            parent: (r.studentId !== null && parentById.get(r.studentId)) || null,
          })),
      },
    ];
  });
  return { total: allIds.length, questions };
}

/**
 * Marks every waiting report of a question reviewed, or puts its reviewed ones
 * back in the queue. flaggedUnclearAt is kept, which is what records that the
 * report existed. Returns how many reports changed.
 */
export async function setReportsReviewed(
  subject: ReportSubject,
  programme: string,
  questionId: number,
  reviewed: boolean
): Promise<number> {
  const args = {
    where: {
      ...reportState(!reviewed),
      questionId: BigInt(questionId),
      question: { programmeCode: programme },
    },
    data: { flaggedUnclear: !reviewed },
  };
  const { count } =
    subject === "maths"
      ? await prisma.testTrackerMath.updateMany(args)
      : subject === "vr"
      ? await prisma.testTrackerVr.updateMany(args)
      : await prisma.testTrackerNvr.updateMany(args);
  return count;
}

export interface StudentReport {
  subject: ReportSubject;
  /** The answer-sheet row the report is on. */
  rowId: number;
  /** The round it was answered in. */
  testId: number | null;
  question: QuestionContent;
  chosen: string | null;
  at: Date;
  /** An admin has marked it reviewed. */
  reviewed: boolean;
}

/** Every question this student reported, in all subjects, latest report first. */
export async function studentReports(studentId: number): Promise<StudentReport[]> {
  const args = {
    where: { studentId: BigInt(studentId), flaggedUnclearAt: { not: null } },
    select: {
      id: true,
      testId: true,
      questionId: true,
      chosenOption: true,
      flaggedUnclear: true,
      flaggedUnclearAt: true,
    },
  } as const;

  const perSubject = await Promise.all(
    REPORT_SUBJECTS.map(async ({ key: subject }): Promise<StudentReport[]> => {
      const rows =
        subject === "maths"
          ? await prisma.testTrackerMath.findMany(args)
          : subject === "vr"
          ? await prisma.testTrackerVr.findMany(args)
          : await prisma.testTrackerNvr.findMany(args);
      if (rows.length === 0) return [];

      const ids = [...new Set(rows.flatMap((r) => (r.questionId === null ? [] : [r.questionId])))];
      const questions = new Map((await questionRows(subject, ids)).map((q) => [q.id, q]));
      return rows.flatMap((r) => {
        const q = r.questionId === null ? undefined : questions.get(r.questionId);
        if (!q || !r.flaggedUnclearAt) return [];
        return [
          {
            subject,
            rowId: Number(r.id),
            testId: r.testId === null ? null : Number(r.testId),
            question: contentOf(q),
            chosen: normaliseOption(r.chosenOption),
            at: r.flaggedUnclearAt,
            reviewed: !r.flaggedUnclear,
          },
        ];
      });
    })
  );
  return perSubject.flat().sort((a, b) => b.at.getTime() - a.at.getTime());
}
