import { prisma } from "@/lib/prisma";
import { displayName } from "@/lib/english";
import { sortDifficulties } from "@/lib/student";
import { questionContents, type QuestionContent, type ReportSubject } from "@/lib/reported-questions";

/**
 * Admin review of the question banks (/admin/review): an admin goes through
 * the Maths, Verbal and Non-Verbal questions of their programme and marks each
 * one reviewed. The question row keeps when and by which admin
 * (adminReviewedAt / adminReviewedBy, migration 064); undoing clears both.
 */

/** Questions shown on one page. */
export const REVIEW_PAGE_SIZE = 20;

export interface ReviewFilter {
  reviewed: boolean;
  stage: string | null;
  topic: string | null;
}

export interface BankQuestion extends QuestionContent {
  reviewedAt: Date | null;
  /** The admin's name, or null when not reviewed or that account is gone. */
  reviewedBy: string | null;
}

function whereOf(programme: string, f: Partial<ReviewFilter>) {
  return {
    programmeCode: programme,
    ...(f.reviewed === undefined ? {} : { adminReviewedAt: f.reviewed ? { not: null } : null }),
    ...(f.stage ? { stage: f.stage } : {}),
    ...(f.topic ? { topic: f.topic } : {}),
  };
}

/** How many questions wait for review and how many are reviewed, within the stage and topic chosen. */
export async function reviewCounts(
  subject: ReportSubject,
  programme: string,
  f: Omit<ReviewFilter, "reviewed">
): Promise<{ toReview: number; reviewed: number }> {
  const count = (reviewed: boolean) => {
    const where = whereOf(programme, { ...f, reviewed });
    return subject === "maths"
      ? prisma.gsMathsQuestion.count({ where })
      : subject === "vr"
      ? prisma.gsVrQuestion.count({ where })
      : prisma.gsNvrQuestion.count({ where });
  };
  const [toReview, reviewed] = await Promise.all([count(false), count(true)]);
  return { toReview, reviewed };
}

/** The stages, and the topics at the chosen stage, for the filters. */
export async function reviewFilterOptions(
  subject: ReportSubject,
  programme: string,
  stage: string | null
): Promise<{ stages: string[]; topics: string[] }> {
  const where = { programmeCode: programme };
  // groupBy is awaited on its own line: used directly as an argument, Prisma
  // cannot work out its type.
  let pairs: { stage: string | null; topic: string | null }[];
  if (subject === "maths") {
    const rows = await prisma.gsMathsQuestion.groupBy({ by: ["stage", "topic"], where });
    pairs = rows;
  } else if (subject === "vr") {
    const rows = await prisma.gsVrQuestion.groupBy({ by: ["stage", "topic"], where });
    pairs = rows;
  } else {
    const rows = await prisma.gsNvrQuestion.groupBy({ by: ["stage", "topic"], where });
    pairs = rows;
  }
  const stages = sortDifficulties([...new Set(pairs.flatMap((p) => (p.stage ? [p.stage] : [])))]);
  const topics = [
    ...new Set(pairs.flatMap((p) => (p.topic && (!stage || p.stage === stage) ? [p.topic] : []))),
  ].sort((a, b) => a.localeCompare(b));
  return { stages, topics };
}

/** One page of questions, by topic, subtopic and id, with who reviewed each. */
export async function reviewQuestions(
  subject: ReportSubject,
  programme: string,
  f: ReviewFilter,
  page: number
): Promise<BankQuestion[]> {
  const args = {
    where: whereOf(programme, f),
    orderBy: [{ topic: "asc" as const }, { subTopic: "asc" as const }, { id: "asc" as const }],
    skip: (page - 1) * REVIEW_PAGE_SIZE,
    take: REVIEW_PAGE_SIZE,
    select: { id: true, adminReviewedAt: true, adminReviewedBy: true },
  };
  const rows =
    subject === "maths"
      ? await prisma.gsMathsQuestion.findMany(args)
      : subject === "vr"
      ? await prisma.gsVrQuestion.findMany(args)
      : await prisma.gsNvrQuestion.findMany(args);
  if (rows.length === 0) return [];

  const adminIds = [...new Set(rows.flatMap((r) => (r.adminReviewedBy === null ? [] : [r.adminReviewedBy])))];
  const [contents, admins] = await Promise.all([
    questionContents(subject, rows.map((r) => r.id)),
    prisma.userProfile.findMany({
      where: { id: { in: adminIds } },
      select: { id: true, fName: true, mName: true, lName: true, profileName: true },
    }),
  ]);
  const nameById = new Map(admins.map((a) => [a.id, displayName(a)]));
  const rowById = new Map(rows.map((r) => [Number(r.id), r]));
  return contents.map((q) => {
    const r = rowById.get(q.id);
    return {
      ...q,
      reviewedAt: r?.adminReviewedAt ?? null,
      reviewedBy: (r?.adminReviewedBy != null && nameById.get(r.adminReviewedBy)) || null,
    };
  });
}

/**
 * Marks one question in the admin's programme reviewed by them, or undoes the
 * review. Returns how many rows changed: 0 when it is not in the programme or
 * is already in that state.
 */
export async function setQuestionReviewed(
  subject: ReportSubject,
  programme: string,
  questionId: number,
  adminId: number,
  reviewed: boolean
): Promise<number> {
  const args = {
    where: { id: BigInt(questionId), programmeCode: programme, adminReviewedAt: reviewed ? null : { not: null } },
    data: reviewed
      ? { adminReviewedAt: new Date(), adminReviewedBy: BigInt(adminId) }
      : { adminReviewedAt: null, adminReviewedBy: null },
  };
  const { count } =
    subject === "maths"
      ? await prisma.gsMathsQuestion.updateMany(args)
      : subject === "vr"
      ? await prisma.gsVrQuestion.updateMany(args)
      : await prisma.gsNvrQuestion.updateMany(args);
  return count;
}
