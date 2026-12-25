import { prisma } from "@/lib/prisma";
import { drawByMix, questionMix } from "@/lib/question-mix";
import { cachedUntilFlush } from "@/lib/bank-cache";
import { sortDifficulties, RECENT_SCORES } from "@/lib/student";

import type { TestScore } from "@/lib/student";
export { allowedLevels, canAccessLevel } from "@/lib/student";
export { difficultyStyle as nvrLevelStyle } from "@/lib/level-style";

/**
 * The subject as the dashboard tile spells it, and as the question bank
 * spells it. They differ, so both live here rather than being guessed at the
 * call site.
 */
export const NVR_SUBJECT_NAME = "Non-Verbal";
export const NVR_SUBJECT_FULL = "Non-Verbal Reasoning";

/**
 * The fields a student may see.
 *
 * ansChoice and ansExplain are withheld until the round is graded, exactly as
 * in the other two subjects - the answer key never reaches the browser.
 */
export const nvrQuestionPublicSelect = {
  id: true,
  topic: true,
  subTopic: true,
  typeOfQuestion: true,
  quest: true,
  stemFormat: true,
  stemFigure: true,
  optionFormat: true,
  optionA: true,
  optionB: true,
  optionC: true,
  optionD: true,
  optionE: true,
  stage: true,
} as const;

export interface NvrSubTopicCount {
  subTopic: string;
  count: number;
}

export interface NvrTopicGroup {
  topic: string;
  subTopics: NvrSubTopicCount[];
  /** Total questions across this topic at the chosen difficulty. */
  count: number;
}

/**
 * Students only ever see Non-Verbal questions an admin has published
 * (status P, migration 081 - approved first, then published): the levels,
 * topics, counts and draws below all filter on it. Marking a finished round
 * does not, so a question unpublished mid-round is still marked.
 */
export const NVR_APPROVED = { status: "P" } as const;

/** The approval filter: none for a Reviewer, who tests questions before approval. */
export function nvrApproval(reviewer: boolean) {
  return reviewer ? {} : NVR_APPROVED;
}

/** Every difficulty that actually has approved questions behind it. */
export const availableNvrLevels = cachedUntilFlush(
  "nvr-levels",
  async (programme: string, reviewer: boolean): Promise<string[]> => {
    const rows = await prisma.gsNvrQuestion.groupBy({
      by: ["stage"],
      where: { programmeCode: programme, ...nvrApproval(reviewer) },
      _count: { _all: true },
    });

    return sortDifficulties(rows.map((row) => row.stage));
  }
);

/** How many questions each stage has, keyed by lower-case stage name. */
export const nvrLevelCounts = cachedUntilFlush(
  "nvr-level-counts",
  async (programme: string, reviewer: boolean): Promise<Record<string, number>> => {
    const rows = await prisma.gsNvrQuestion.groupBy({
      by: ["stage"],
      where: { programmeCode: programme, ...nvrApproval(reviewer) },
      _count: { _all: true },
    });
    const out: Record<string, number> = {};
    for (const r of rows) {
      if (r.stage) out[r.stage.toLowerCase()] = (out[r.stage.toLowerCase()] ?? 0) + r._count._all;
    }
    return out;
  }
);

/**
 * Subtopics at one difficulty, grouped under their topic so the picker can
 * show one collapsible frame per topic - the same shape as Maths.
 */
export const nvrTopicsForLevel = cachedUntilFlush(
  "nvr-topics",
  async (programme: string, level: string, reviewer: boolean): Promise<NvrTopicGroup[]> => {
    const rows = await prisma.gsNvrQuestion.groupBy({
      by: ["topic", "subTopic"],
      where: {
        programmeCode: programme,
        ...nvrApproval(reviewer),
        stage: { equals: level, mode: "insensitive" },
      },
      _count: { _all: true },
    });

    const byTopic = new Map<string, NvrSubTopicCount[]>();
    for (const row of rows) {
      const bucket = byTopic.get(row.topic) ?? [];
      bucket.push({ subTopic: row.subTopic, count: row._count._all });
      byTopic.set(row.topic, bucket);
    }

    return Array.from(byTopic.entries())
      .map(([topic, subTopics]) => ({
        topic,
        subTopics: subTopics.sort((a, b) => a.subTopic.localeCompare(b.subTopic)),
        count: subTopics.reduce((total, s) => total + s.count, 0),
      }))
      .sort((a, b) => a.topic.localeCompare(b.topic));
  }
);

/**
 * Every question in one topic at one difficulty, answer key included - for the
 * admin's review only, never a student route. Figures still need
 * sanitiseFigure before render.
 */
export async function nvrQuestionsForTopic(topic: string, level: string) {
  return prisma.gsNvrQuestion.findMany({
    where: {
      topic: { equals: topic, mode: "insensitive" },
      stage: { equals: level, mode: "insensitive" },
    },
    orderBy: [{ subTopic: "asc" }, { id: "asc" }],
    select: {
      id: true,
      subTopic: true,
      typeOfQuestion: true,
      quest: true,
      stemFigure: true,
      optionA: true,
      optionB: true,
      optionC: true,
      optionD: true,
      optionE: true,
      ansChoice: true,
      ansExplain: true,
    },
  });
}

/** A practice round from one subtopic at one difficulty, by the admin's Easy / Medium / Hard mix. */
export async function randomNvrQuestionIds(
  programme: string,
  subTopic: string,
  level: string,
  // Subtopic names repeat across topics ("Compare" sits under several), so
  // the topic keeps the draw inside the frame the student opened.
  topic: string | null = null,
  reviewer = false
): Promise<number[]> {
  const [rows, mix] = await Promise.all([
    prisma.gsNvrQuestion.findMany({
      where: {
        programmeCode: programme,
        ...nvrApproval(reviewer),
        subTopic: { equals: subTopic, mode: "insensitive" },
        stage: { equals: level, mode: "insensitive" },
        ...(topic ? { topic: { equals: topic, mode: "insensitive" } } : {}),
      },
      select: { id: true, difficultyLevel: true },
    }),
    questionMix("practice"),
  ]);
  return drawByMix(rows, mix).map((row) => Number(row.id));
}

/** A Mixed practice round across every subtopic of one topic, by the "mixed" mix. */
export async function randomNvrQuestionIdsForTopic(
  programme: string,
  topic: string,
  level: string,
  reviewer = false
): Promise<number[]> {
  const [rows, mix] = await Promise.all([
    prisma.gsNvrQuestion.findMany({
      where: {
        programmeCode: programme,
        ...nvrApproval(reviewer),
        topic: { equals: topic, mode: "insensitive" },
        stage: { equals: level, mode: "insensitive" },
      },
      select: { id: true, difficultyLevel: true },
    }),
    questionMix("mixed"),
  ]);
  return drawByMix(rows, mix).map((row) => Number(row.id));
}

/**
 * Strips anything executable out of stored SVG before it is rendered.
 *
 * The database already refuses such markup (see the nvr_no_markup check in
 * migration 018), so this is the second line rather than the only one - a
 * figure that somehow got in by another route still cannot run here.
 *
 * Only shapes and their geometry survive, which is all an NVR figure needs.
 */
const ALLOWED_SVG_TAGS =
  /^(svg|g|path|rect|circle|ellipse|line|polyline|polygon|text|tspan|defs|marker|title|desc)$/i;

export function sanitiseFigure(markup: string | null): string {
  if (!markup) return "";

  return (
    markup
      // Any tag that is not a plain shape goes, content and all.
      .replace(/<\/?([a-zA-Z][\w:-]*)\b[^>]*>/g, (tag, name: string) =>
        ALLOWED_SVG_TAGS.test(name) ? tag : ""
      )
      // Event handlers, in any casing or spacing.
      .replace(/\son[a-zA-Z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/g, "")
      // javascript: in href, xlink:href, style or anywhere else.
      .replace(/\s(?:xlink:)?href\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
      .replace(/javascript:/gi, "")
  );
}

/**
 * Gives an <svg> with a pixel width and height but no viewBox one, so CSS can
 * shrink it to fit instead of clipping it or forcing a scroll bar.
 */
export function withViewBox(markup: string): string {
  return markup.replace(/<svg\b[^>]*>/i, (tag) => {
    if (/\sviewBox\s*=/i.test(tag)) return tag;
    const w = tag.match(/\swidth\s*=\s*["']?([\d.]+)(?:px)?["']?/i)?.[1];
    const h = tag.match(/\sheight\s*=\s*["']?([\d.]+)(?:px)?["']?/i)?.[1];
    if (!w || !h) return tag;
    return tag.replace(/^<svg\b/i, `<svg viewBox="0 0 ${w} ${h}"`);
  });
}

/**
 * Key for the per-cell attempt map: one subtopic of one topic at one
 * difficulty. The topic is part of it because subtopic names repeat across
 * topics.
 */
export function nvrCellKey(
  topic: string,
  subTopic: string,
  level: string
): string {
  return `${topic.toLowerCase()}|${subTopic.toLowerCase()}|${level.toLowerCase()}`;
}

/** Key for a whole-topic test: the topic at one difficulty. */
export function nvrTopicKey(topic: string, level: string): string {
  return `topic:${topic.toLowerCase()}|${level.toLowerCase()}`;
}

/**
 * The student's three most recent scores, newest first, keyed by what the
 * round was. Same shape as recentMathsAttempts, so the picker renders the
 * chips identically.
 */
export async function recentNvrAttempts(
  studentId: number,
  maxTests = 300
): Promise<Map<string, TestScore[]>> {
  const tests = await prisma.testTrackerNvrMain.findMany({
    where: { studentId },
    orderBy: { testStartTime: "desc" },
    take: maxTests,
    select: {
      id: true,
      topic: true,
      subTopic: true,
      stage: true,
      questions: {
        select: { isAnsRight: true, question: { select: { topic: true } } },
      },
    },
  });

  const byKey = new Map<string, TestScore[]>();

  for (const test of tests) {
    if (test.questions.length === 0 || !test.stage) continue;

    // Subtopic rounds saved before the topic was recorded fall back to the
    // topic of their questions.
    const topic = test.topic ?? test.questions[0].question.topic;

    const key = test.subTopic
      ? nvrCellKey(topic, test.subTopic, test.stage)
      : test.topic
      ? nvrTopicKey(test.topic, test.stage)
      : null;
    if (!key) continue;

    const bucket = byKey.get(key) ?? [];
    // Rounds arrive newest-first, so the first RECENT_SCORES seen are the ones wanted.
    if (bucket.length >= RECENT_SCORES) continue;

    const correct = test.questions.filter((q) => q.isAnsRight).length;
    bucket.push({
      testId: Number(test.id),
      percentage: Math.round((correct / test.questions.length) * 100),
    });
    byKey.set(key, bucket);
  }

  return byKey;
}

/**
 * One past round with every question, the answer given and the right answer,
 * in the order it was presented. Scoped to the student, so a guessed id cannot
 * open someone else's test. Figures still need sanitiseFigure before render.
 */
export async function nvrTestReview(testId: number, studentId: number) {
  const test = await prisma.testTrackerNvrMain.findFirst({
    where: { id: testId, studentId },
    select: {
      id: true,
      testStartTime: true,
      topic: true,
      subTopic: true,
      stage: true,
      completionReason: true,
      questions: {
        orderBy: [{ questionOrder: "asc" }, { id: "asc" }],
        select: {
          id: true,
          isAnsRight: true,
          chosenOption: true,
          correctOption: true,
          flaggedUnclear: true,
          questionId: true,
          question: {
            select: {
              quest: true,
              stemFigure: true,
              optionA: true,
              optionB: true,
              optionC: true,
              optionD: true,
              optionE: true,
              ansChoice: true,
              ansExplain: true,
              whyWrongA: true,
              whyWrongB: true,
              whyWrongC: true,
              whyWrongD: true,
              whyWrongE: true,
            },
          },
        },
      },
    },
  });
  if (!test) return null;

  // Which of these questions have an answer GIF - asked separately so the
  // GIFs themselves (tens of KB each) are never loaded here.
  const withGif = await prisma.gsNvrQuestion.findMany({
    where: { id: { in: test.questions.map((r) => r.questionId) }, ansGif: { not: null } },
    select: { id: true },
  });
  const gifIds = new Set(withGif.map((q) => q.id));
  return {
    ...test,
    questions: test.questions.map((r) => ({ ...r, hasGif: gifIds.has(r.questionId) })),
  };
}
