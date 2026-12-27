import { prisma } from "@/lib/prisma";
import { asAdmin } from "@/lib/status-tracker";
import { clearBankCache } from "@/lib/bank-cache";
import { NVR_STAGES } from "@/lib/level-style";
import { displayName } from "@/lib/english";
import { sortDifficulties } from "@/lib/student";
import { difficultyLevelFrom, type DifficultyLevel, type ReviewStatus } from "@/lib/review-status";
import { questionContents, type QuestionContent, type ReportSubject } from "@/lib/reported-questions";

/**
 * Admin review of the question banks (/admin/review): an admin goes through
 * the Maths, Verbal and Non-Verbal questions of their programme and marks each
 * one approved or rejected, with a reason. The question row keeps when and by
 * which admin (adminReviewedAt / adminReviewedBy, migration 064) and, for a
 * rejection, why (adminRejectReason, migration 066). Undoing clears all three.
 * The one-letter status (migration 075) says the same at a glance - N new,
 * A approved, R rejected - and is what the lists filter on. P published
 * (migration 081) follows A: for Non-Verbal, students see only P. Return on the
 * Publish screen rejects it (R) with a reason, kept in adminRejectReason. Publishing and returning live in lib/publish.ts.
 */

export {
  DIFFICULTY_LEVELS,
  MAX_REJECT_REASON,
  NVR_ONLY_STATUSES,
  PUBLISHED_BANKS,
  REVIEW_STATUSES,
  difficultyLevelFrom,
  reviewStatusFrom,
  type DifficultyLevel,
  type ReviewStatus,
} from "@/lib/review-status";

/** Questions shown on one page. */
export const REVIEW_PAGE_SIZE = 20;

export interface ReviewFilter {
  status: ReviewStatus;
  stage: string | null;
  topic: string | null;
  subTopic: string | null;
  /** One question by its database id; the other filters are then ignored. */
  id?: number | null;
}

export interface BankQuestion extends QuestionContent {
  status: ReviewStatus;
  reviewedAt: Date | null;
  /** The admin's name, or null when not reviewed or that account is gone. */
  reviewedBy: string | null;
  rejectReason: string | null;
  difficultyLevel: DifficultyLevel | null;
}

/** The status letter stored on a question (migration 075). */
export const STATUS_LETTER = { todo: "N", approved: "A", rejected: "R", published: "P" } as const satisfies Record<ReviewStatus, string>;

const STATUS_WHERE = {
  todo: { status: STATUS_LETTER.todo },
  approved: { status: STATUS_LETTER.approved },
  rejected: { status: STATUS_LETTER.rejected },
  published: { status: STATUS_LETTER.published },
} as const;

function whereOf(programme: string, f: Partial<ReviewFilter>) {
  if (f.id) {
    return { programmeCode: programme, id: BigInt(f.id), ...(f.status ? STATUS_WHERE[f.status] : {}) };
  }
  return {
    programmeCode: programme,
    ...(f.status ? STATUS_WHERE[f.status] : {}),
    ...(f.stage ? { stage: f.stage } : {}),
    ...(f.topic ? { topic: f.topic } : {}),
    ...(f.subTopic ? { subTopic: f.subTopic } : {}),
  };
}

/** How many questions are in each status, within the stage, topic and subtopic chosen. */
export async function reviewCounts(
  subject: ReportSubject,
  programme: string,
  f: Omit<ReviewFilter, "status">
): Promise<Record<ReviewStatus, number>> {
  const count = (status: ReviewStatus) => {
    const where = whereOf(programme, { ...f, status });
    return subject === "maths"
      ? prisma.gsMathsQuestion.count({ where })
      : subject === "vr"
      ? prisma.gsVrQuestion.count({ where })
      : prisma.gsNvrQuestion.count({ where });
  };
  const [todo, approved, rejected, published] = await Promise.all([
    count("todo"),
    count("approved"),
    count("rejected"),
    count("published"),
  ]);
  return { todo, approved, rejected, published };
}

/** How many questions are Easy / Medium / Hard / not set, within the stage, topic and subtopic chosen. */
export async function difficultyCounts(
  subject: ReportSubject,
  programme: string,
  f: Omit<ReviewFilter, "status">
): Promise<Record<DifficultyLevel | "none", number>> {
  const where = whereOf(programme, f);
  let rows: { difficultyLevel: string | null; _count: { _all: number } }[];
  if (subject === "maths") {
    const r = await prisma.gsMathsQuestion.groupBy({ by: ["difficultyLevel"], where, _count: { _all: true } });
    rows = r;
  } else if (subject === "vr") {
    const r = await prisma.gsVrQuestion.groupBy({ by: ["difficultyLevel"], where, _count: { _all: true } });
    rows = r;
  } else {
    const r = await prisma.gsNvrQuestion.groupBy({ by: ["difficultyLevel"], where, _count: { _all: true } });
    rows = r;
  }
  const counts: Record<DifficultyLevel | "none", number> = { Easy: 0, Medium: 0, Hard: 0, none: 0 };
  for (const r of rows) counts[difficultyLevelFrom(r.difficultyLevel) ?? "none"] += r._count._all;
  return counts;
}

/**
 * The stages, the topics at the chosen stage, and the subtopics at the chosen
 * stage and topic (or at the stage, when no topic is chosen), for the filters.
 */
export async function reviewFilterOptions(
  subject: ReportSubject,
  programme: string,
  stage: string | null,
  topic: string | null = null
): Promise<{ stages: string[]; topics: string[]; subTopics: string[] }> {
  const where = { programmeCode: programme };
  // groupBy is awaited on its own line: used directly as an argument, Prisma
  // cannot work out its type.
  let rows: { stage: string | null; topic: string | null; subTopic: string | null }[];
  if (subject === "maths") {
    const r = await prisma.gsMathsQuestion.groupBy({ by: ["stage", "topic", "subTopic"], where });
    rows = r;
  } else if (subject === "vr") {
    const r = await prisma.gsVrQuestion.groupBy({ by: ["stage", "topic", "subTopic"], where });
    rows = r;
  } else {
    const r = await prisma.gsNvrQuestion.groupBy({ by: ["stage", "topic", "subTopic"], where });
    rows = r;
  }
  const atStage = rows.filter((r) => !stage || r.stage === stage);
  const sorted = (values: (string | null)[]) =>
    [...new Set(values.flatMap((v) => (v ? [v] : [])))].sort((a, b) => a.localeCompare(b));
  return {
    stages: sortDifficulties([...new Set(rows.flatMap((r) => (r.stage ? [r.stage] : [])))]),
    topics: sorted(atStage.map((r) => r.topic)),
    subTopics: sorted(atStage.filter((r) => !topic || r.topic === topic).map((r) => r.subTopic)),
  };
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
    select: { id: true, status: true, adminReviewedAt: true, adminReviewedBy: true, adminRejectReason: true, difficultyLevel: true },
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
    const rejectReason = r?.adminRejectReason ?? null;
    return {
      ...q,
      status:
        r?.status === STATUS_LETTER.approved
          ? "approved"
          : r?.status === STATUS_LETTER.rejected
          ? "rejected"
          : r?.status === STATUS_LETTER.published
          ? "published"
          : "todo",
      rejectReason,
      difficultyLevel: difficultyLevelFrom(r?.difficultyLevel),
      reviewedAt: r?.adminReviewedAt ?? null,
      reviewedBy: (r?.adminReviewedBy != null && nameById.get(r.adminReviewedBy)) || null,
    };
  });
}

export type ReviewAction = { kind: "approve" } | { kind: "reject"; reason: string } | { kind: "undo" };

/**
 * Approves or rejects (with a reason) one question in the admin's programme,
 * as this admin, or undoes its review. A published question is left alone:
 * it is taken off students only by Return on the Publish screen. Returns how
 * many rows changed: 0 when it is not in the programme, is published, or
 * there is no review to undo.
 */
export async function setQuestionReview(
  subject: ReportSubject,
  programme: string,
  questionId: number,
  adminId: number,
  action: ReviewAction
): Promise<number> {
  const args = {
    where: {
      id: BigInt(questionId),
      programmeCode: programme,
      status: { not: STATUS_LETTER.published },
      ...(action.kind === "undo" ? { status: { notIn: [STATUS_LETTER.published, STATUS_LETTER.todo] } } : {}),
    },
    data:
      action.kind === "undo"
        ? { status: STATUS_LETTER.todo, adminReviewedAt: null, adminReviewedBy: null, adminRejectReason: null }
        : {
            status: action.kind === "reject" ? STATUS_LETTER.rejected : STATUS_LETTER.approved,
            adminReviewedAt: new Date(),
            adminReviewedBy: BigInt(adminId),
            adminRejectReason: action.kind === "reject" ? action.reason : null,
          },
  };
  // asAdmin names the admin for the status tracker (migration 083).
  const { count } = await asAdmin(
    adminId,
    subject === "maths"
      ? prisma.gsMathsQuestion.updateMany(args)
      : subject === "vr"
      ? prisma.gsVrQuestion.updateMany(args)
      : prisma.gsNvrQuestion.updateMany(args)
  );
  // Students see only published Non-Verbal questions, so the cached level and
  // topic lists must pick up the change now rather than at 03:00.
  if (count && subject === "nvr") clearBankCache("nvr-");
  return count;
}

/**
 * Sets how hard one question in the admin's programme is (Easy / Medium /
 * Hard), or clears it with null. Independent of approve / reject. Returns how
 * many rows changed: 0 when it is not in the programme.
 */
export async function setQuestionDifficulty(
  subject: ReportSubject,
  programme: string,
  questionId: number,
  level: DifficultyLevel | null
): Promise<number> {
  const args = {
    where: { id: BigInt(questionId), programmeCode: programme },
    data: { difficultyLevel: level },
  };
  const { count } =
    subject === "maths"
      ? await prisma.gsMathsQuestion.updateMany(args)
      : subject === "vr"
      ? await prisma.gsVrQuestion.updateMany(args)
      : await prisma.gsNvrQuestion.updateMany(args);
  return count;
}

/** A stage name as stored on a question ("Starter" … "Master"), or null. */
export function questionStageFrom(value: unknown): (typeof NVR_STAGES)[number] | null {
  return NVR_STAGES.find((s) => s === value) ?? null;
}

/**
 * Moves one question in the admin's programme to another stage. Returns how
 * many rows changed: 0 when it is not in the programme.
 */
export async function setQuestionStage(
  subject: ReportSubject,
  programme: string,
  questionId: number,
  stage: (typeof NVR_STAGES)[number]
): Promise<number> {
  const args = {
    where: { id: BigInt(questionId), programmeCode: programme },
    data: { stage },
  };
  const { count } =
    subject === "maths"
      ? await prisma.gsMathsQuestion.updateMany(args)
      : subject === "vr"
      ? await prisma.gsVrQuestion.updateMany(args)
      : await prisma.gsNvrQuestion.updateMany(args);
  // Levels and topic lists per stage are cached; rebuild them now, not at 03:00.
  if (count) clearBankCache();
  return count;
}
