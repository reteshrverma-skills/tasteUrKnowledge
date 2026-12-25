import { randomInt } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { asAdmin } from "@/lib/status-tracker";
import { RECENT_SCORES, canAccessLevel, type LevelAccess } from "@/lib/student";
import {
  draftProblems,
  fromMarkup,
  sameWord,
  segmentsOf,
  toMarkup,
  type Segment,
  type StoryDraft,
} from "@/lib/story-cloze-rules";

/**
 * Story Cloze (English): stories with numbered blanks and a word bank
 * (tables in migration 074). Admins write or generate them and approve them;
 * students place a word in each blank, check, get one retry for the wrong
 * ones, then see the answers with a reason for each.
 *
 * The browser only ever gets the story with markers and a shuffled bank of
 * answers plus extra words - never which word goes where. Marking is here.
 */

export * from "@/lib/story-cloze-rules";

/**
 * Where a story stands. Stored as one letter (migration 085): draft N,
 * approved A, rejected R (also what Return on the Publish screen sets, reason
 * in rejectReason), published P (students see P only).
 */
export type StoryStatus = "draft" | "approved" | "rejected" | "published";

export const STORY_LETTER = {
  draft: "N",
  approved: "A",
  rejected: "R",
  published: "P",
} as const satisfies Record<StoryStatus, string>;

/** The status a stored letter stands for; anything unknown reads as draft. */
export function storyStatusOf(letter: string): StoryStatus {
  return (Object.keys(STORY_LETTER) as StoryStatus[]).find((k) => STORY_LETTER[k] === letter) ?? "draft";
}

export class StoryError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

function shuffled<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

export async function adminStories(programme: string, stage: string | null, status: StoryStatus | null) {
  const rows = await prisma.gsStoryCloze.findMany({
    where: { programmeCode: programme, ...(stage ? { stage } : {}), ...(status ? { status: STORY_LETTER[status] } : {}) },
    orderBy: { id: "desc" },
    select: {
      id: true,
      title: true,
      stage: true,
      status: true,
      source: true,
      updatedAt: true,
      story: true,
      distractors: true,
      rejectReason: true,
      blanks: { orderBy: { blankNo: "asc" }, select: { blankNo: true, answer: true, explanation: true } },
      _count: { select: { blanks: true, attempts: true } },
    },
  });
  return rows.map((r) => ({ ...r, id: Number(r.id), status: storyStatusOf(r.status) }));
}

/** How many stories per stage (all statuses) and per status within the chosen stage. */
export async function adminStoryCounts(programme: string, stage: string | null) {
  const rows = await prisma.gsStoryCloze.groupBy({
    by: ["stage", "status"],
    where: { programmeCode: programme },
    _count: { _all: true },
  });
  const byStage: Record<string, number> = {};
  const byStatus: Record<string, number> = {};
  for (const r of rows) {
    // A stage's count is all its stories, whatever their status.
    byStage[r.stage] = (byStage[r.stage] ?? 0) + r._count._all;
    const key = storyStatusOf(r.status);
    if (!stage || r.stage === stage) byStatus[key] = (byStatus[key] ?? 0) + r._count._all;
  }
  return { byStage, byStatus };
}

/** One story for the editor, with its story in [[answer]] form. */
export async function adminStory(id: bigint, programme: string) {
  const s = await prisma.gsStoryCloze.findFirst({
    where: { id, programmeCode: programme },
    select: {
      id: true,
      title: true,
      story: true,
      stage: true,
      distractors: true,
      status: true,
      rejectReason: true,
      source: true,
      reviewedAt: true,
      reviewer: { select: { profileName: true } },
      blanks: { orderBy: { blankNo: "asc" }, select: { blankNo: true, answer: true, explanation: true } },
      _count: { select: { attempts: true } },
    },
  });
  if (!s) return null;
  const answers = Object.fromEntries(s.blanks.map((b) => [b.blankNo, b.answer]));
  return {
    id: Number(s.id),
    title: s.title,
    stage: s.stage,
    markup: toMarkup(s.story, answers),
    explanations: s.blanks.map((b) => b.explanation ?? ""),
    distractors: s.distractors,
    status: storyStatusOf(s.status),
    rejectReason: s.rejectReason,
    source: s.source,
    reviewedAt: s.reviewedAt,
    reviewedBy: s.reviewer?.profileName ?? null,
    attempts: s._count.attempts,
  };
}

/**
 * Creates a story (id null) or saves changes to one. A saved change always
 * returns the story to draft, so it is reviewed again before students see it.
 * A story students have already tried keeps its number of blanks.
 */
export async function saveStory(
  id: bigint | null,
  programme: string,
  adminId: number,
  draft: StoryDraft,
  source: "admin" | "ai"
): Promise<number> {
  const problems = draftProblems(draft);
  if (problems.length) throw new StoryError(problems[0]);
  const { story, answers } = fromMarkup(draft.markup);
  const blanks = answers.map((answer, i) => ({
    blankNo: i + 1,
    answer,
    explanation: draft.explanations[i]?.trim() || null,
  }));
  const data = {
    title: draft.title.trim(),
    story,
    stage: draft.stage,
    distractors: draft.distractors.map((w) => w.trim()),
    status: STORY_LETTER.draft,
    rejectReason: null,
    reviewedAt: null,
    reviewedBy: null,
  };

  if (id === null) {
    const created = await asAdmin(
      adminId,
      prisma.gsStoryCloze.create({
        data: { ...data, programmeCode: programme, source, createdBy: BigInt(adminId), blanks: { create: blanks } },
        select: { id: true },
      })
    );
    return Number(created.id);
  }

  const existing = await prisma.gsStoryCloze.findFirst({
    where: { id, programmeCode: programme },
    select: { status: true, _count: { select: { blanks: true, attempts: true } } },
  });
  if (!existing) throw new StoryError("That story was not found", 404);
  // Saving sends a story back to draft, which would take it off students.
  if (existing.status === STORY_LETTER.published) {
    throw new StoryError("This story is published. Return it from the Publish page before changing it.", 409);
  }
  if (existing._count.attempts > 0 && existing._count.blanks !== blanks.length) {
    throw new StoryError(
      `Students have already tried this story, so it must keep ${existing._count.blanks} blanks.`
    );
  }
  await prisma.$transaction([
    // Names the admin for the status tracker (migration 083).
    prisma.$queryRaw`SELECT set_config('app.admin_id', ${String(adminId)}, true)`,
    prisma.gsStoryCloze.update({ where: { id }, data }),
    ...blanks.map((b) =>
      prisma.gsStoryClozeBlank.upsert({
        where: { storyId_blankNo: { storyId: id, blankNo: b.blankNo } },
        create: { storyId: id, ...b },
        update: { answer: b.answer, explanation: b.explanation },
      })
    ),
    // Only reached when nobody has tried the story (checked above).
    prisma.gsStoryClozeBlank.deleteMany({ where: { storyId: id, blankNo: { gt: blanks.length } } }),
  ]);
  return Number(id);
}

/**
 * Approve, reject (with a reason) or return a story to draft. A published
 * story is left alone: only Return on the Publish screen takes it back.
 */
export async function setStoryStatus(
  id: bigint,
  programme: string,
  adminId: number,
  status: "draft" | "approved" | "rejected",
  reason: string | null
) {
  if (status === "rejected" && !reason?.trim()) throw new StoryError("Give a reason for rejecting");
  const { count } = await asAdmin(
    adminId,
    prisma.gsStoryCloze.updateMany({
      where: { id, programmeCode: programme, status: { not: STORY_LETTER.published } },
      data: {
        status: STORY_LETTER[status],
        rejectReason: status === "rejected" ? reason!.trim().slice(0, 1000) : null,
        reviewedAt: status === "draft" ? null : new Date(),
        reviewedBy: status === "draft" ? null : BigInt(adminId),
      },
    })
  );
  if (!count) throw new StoryError("That story was not found, or it is published", 404);
}

/** Titles already used at a stage, so a generated story picks a new one. */
export async function storyTitles(programme: string, stage: string): Promise<string[]> {
  const rows = await prisma.gsStoryCloze.findMany({
    where: { programmeCode: programme, stage },
    select: { title: true },
    take: 300,
  });
  return rows.map((r) => r.title);
}

// ---------------------------------------------------------------------------
// Students
// ---------------------------------------------------------------------------

const APPROVED = { status: STORY_LETTER.published } as const;

/** Published only - except for a Reviewer, who tests every story whatever its status. */
function storyApproval(reviewer: boolean) {
  return reviewer ? {} : APPROVED;
}

/** Approved stories at the stages this student may open, with their last scores. */
export async function studentStories(programme: string, access: LevelAccess, studentId: number, reviewer = false) {
  const rows = await prisma.gsStoryCloze.findMany({
    where: { programmeCode: programme, ...storyApproval(reviewer) },
    orderBy: { id: "desc" },
    select: {
      id: true,
      title: true,
      stage: true,
      _count: { select: { blanks: true } },
      attempts: {
        where: { studentId: BigInt(studentId), submittedAt: { not: null } },
        orderBy: { submittedAt: "desc" },
        take: RECENT_SCORES,
        select: { id: true, finalScore: true, total: true },
      },
    },
  });
  return rows
    .filter((r) => canAccessLevel(access, r.stage))
    .map((r) => ({
      id: Number(r.id),
      title: r.title,
      stage: r.stage,
      blanks: r._count.blanks,
      recent: r.attempts.map((a) => ({
        id: Number(a.id),
        percentage: Math.round(((a.finalScore ?? 0) / Math.max(1, a.total)) * 100),
      })),
    }));
}

export interface PlayableStory {
  id: number;
  title: string;
  stage: string;
  segments: Segment[];
  blanks: number[];
  /** The answers and the extra words, shuffled - not tied to any blank. */
  bank: string[];
}

/** A story ready to play: no answers attached to blanks. Null if not open to them. */
export async function playableStory(
  id: bigint,
  programme: string,
  access: LevelAccess,
  reviewer = false
): Promise<PlayableStory | null> {
  const s = await prisma.gsStoryCloze.findFirst({
    where: { id, programmeCode: programme, ...storyApproval(reviewer) },
    select: {
      id: true,
      title: true,
      story: true,
      stage: true,
      distractors: true,
      blanks: { orderBy: { blankNo: "asc" }, select: { blankNo: true, answer: true } },
    },
  });
  if (!s || !canAccessLevel(access, s.stage)) return null;
  return {
    id: Number(s.id),
    title: s.title,
    stage: s.stage,
    segments: segmentsOf(s.story),
    blanks: s.blanks.map((b) => b.blankNo),
    bank: shuffled([...s.blanks.map((b) => b.answer), ...s.distractors]),
  };
}

export interface RevealedBlank {
  blankNo: number;
  answer: string;
  explanation: string | null;
  yourWord: string | null;
  right: boolean;
  rightFirst: boolean;
}

export type CheckResult =
  | { final: false; attemptId: number; right: Record<number, boolean>; score: number; total: number }
  | { final: true; attemptId: number; score: number; firstScore: number; total: number; blanks: RevealedBlank[] };

/**
 * Marks a go at a story. The first check records the words placed and, if
 * any are wrong, says only which ones (the retry). The second check - or a
 * first check with everything right - finishes the go and reveals the answers.
 * On the retry, blanks that were already right keep their word.
 */
export async function checkStory(
  id: bigint,
  programme: string,
  access: LevelAccess,
  studentId: number,
  attemptId: bigint | null,
  placed: Record<string, unknown>,
  reviewer = false
): Promise<CheckResult> {
  const s = await prisma.gsStoryCloze.findFirst({
    where: { id, programmeCode: programme, ...storyApproval(reviewer) },
    select: {
      stage: true,
      blanks: { orderBy: { blankNo: "asc" }, select: { blankNo: true, answer: true, explanation: true } },
    },
  });
  if (!s || !canAccessLevel(access, s.stage)) throw new StoryError("That story is not open to you", 404);
  const wordFor = (n: number) => {
    const v = placed[String(n)];
    return typeof v === "string" && v.trim() ? v.trim().slice(0, 60) : null;
  };
  const total = s.blanks.length;
  const me = BigInt(studentId);

  if (attemptId === null) {
    const marks = s.blanks.map((b) => ({ blankNo: b.blankNo, word: wordFor(b.blankNo), right: sameWord(wordFor(b.blankNo), b.answer) }));
    const score = marks.filter((m) => m.right).length;
    const allRight = score === total;
    const attempt = await prisma.gsStoryClozeAttempt.create({
      data: {
        storyId: id,
        studentId: me,
        total,
        firstScore: score,
        ...(allRight ? { finalScore: score, submittedAt: new Date() } : {}),
        blanks: {
          create: marks.map((m) => ({
            blankNo: m.blankNo,
            firstWord: m.word,
            rightFirst: m.right,
            ...(allRight ? { finalWord: m.word, rightFinal: true } : {}),
          })),
        },
      },
      select: { id: true },
    });
    if (allRight) {
      return {
        final: true,
        attemptId: Number(attempt.id),
        score,
        firstScore: score,
        total,
        blanks: s.blanks.map((b) => ({
          blankNo: b.blankNo,
          answer: b.answer,
          explanation: b.explanation,
          yourWord: wordFor(b.blankNo),
          right: true,
          rightFirst: true,
        })),
      };
    }
    return {
      final: false,
      attemptId: Number(attempt.id),
      right: Object.fromEntries(marks.map((m) => [m.blankNo, m.right])),
      score,
      total,
    };
  }

  // The retry: finish the go.
  const attempt = await prisma.gsStoryClozeAttempt.findFirst({
    where: { id: attemptId, storyId: id, studentId: me },
    select: { submittedAt: true, firstScore: true, blanks: { select: { blankNo: true, firstWord: true, rightFirst: true } } },
  });
  if (!attempt) throw new StoryError("That go was not found", 404);
  if (attempt.submittedAt) throw new StoryError("This go has already been marked - start a new one", 409);
  const first = new Map(attempt.blanks.map((b) => [b.blankNo, b]));

  const revealed: RevealedBlank[] = s.blanks.map((b) => {
    const before = first.get(b.blankNo);
    const word = before?.rightFirst ? before.firstWord : wordFor(b.blankNo);
    return {
      blankNo: b.blankNo,
      answer: b.answer,
      explanation: b.explanation,
      yourWord: word,
      right: sameWord(word, b.answer),
      rightFirst: Boolean(before?.rightFirst),
    };
  });
  const score = revealed.filter((r) => r.right).length;

  const { count } = await prisma.gsStoryClozeAttempt.updateMany({
    where: { id: attemptId, submittedAt: null },
    data: { finalScore: score, submittedAt: new Date(), retried: true },
  });
  if (!count) throw new StoryError("This go has already been marked - start a new one", 409);
  await prisma.$transaction(
    revealed.map((r) =>
      prisma.gsStoryClozeAttemptBlank.updateMany({
        where: { attemptId, blankNo: r.blankNo },
        data: { finalWord: r.yourWord, rightFinal: r.right },
      })
    )
  );
  return { final: true, attemptId: Number(attemptId), score, firstScore: attempt.firstScore, total, blanks: revealed };
}

/**
 * One finished go at a story, for its review page: the story with the words
 * the student placed, and every answer with its reason. Scoped to the
 * student, so a guessed id cannot open someone else's go.
 */
export async function storyAttemptReview(attemptId: bigint, studentId: number) {
  const a = await prisma.gsStoryClozeAttempt.findFirst({
    where: { id: attemptId, studentId: BigInt(studentId), submittedAt: { not: null } },
    select: {
      submittedAt: true,
      firstScore: true,
      finalScore: true,
      total: true,
      retried: true,
      blanks: { select: { blankNo: true, firstWord: true, finalWord: true, rightFirst: true, rightFinal: true } },
      story: {
        select: {
          id: true,
          title: true,
          story: true,
          stage: true,
          blanks: { orderBy: { blankNo: "asc" }, select: { blankNo: true, answer: true, explanation: true } },
        },
      },
    },
  });
  if (!a) return null;
  const placed = new Map(a.blanks.map((b) => [b.blankNo, b]));
  return {
    storyId: Number(a.story.id),
    title: a.story.title,
    stage: a.story.stage,
    submittedAt: a.submittedAt!,
    score: a.finalScore ?? 0,
    firstScore: a.firstScore,
    total: a.total,
    retried: a.retried,
    segments: segmentsOf(a.story.story),
    blanks: a.story.blanks.map((b) => {
      const p = placed.get(b.blankNo);
      return {
        blankNo: b.blankNo,
        answer: b.answer,
        explanation: b.explanation,
        yourWord: p?.finalWord ?? p?.firstWord ?? null,
        right: Boolean(p?.rightFinal),
        rightFirst: Boolean(p?.rightFirst),
      };
    }),
  };
}
