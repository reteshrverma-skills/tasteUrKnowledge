import { prisma } from "@/lib/prisma";
import { drawByMix, questionMix } from "@/lib/question-mix";
import { vrQuestText } from "@/lib/vr-wording";
import { cachedUntilFlush } from "@/lib/bank-cache";
import { normaliseOption } from "@/lib/tracker";
import { sortDifficulties, type TestScore, RECENT_SCORES } from "@/lib/student";
export { allowedLevels, canAccessLevel } from "@/lib/student";
export { difficultyStyle as vrLevelStyle } from "@/lib/level-style";

/**
 * Verbal Reasoning: standalone MCQs picked by difficulty, topic and subtopic,
 * the same shape as Maths.
 *
 * The VR tables use BIGINT ids, which Prisma reads as BigInt. BigInt cannot go
 * through JSON, so ids are turned into numbers on the way out of this module
 * and back into BigInt on the way in. Ids this size are far inside the range
 * a JS number holds exactly.
 */

/** The name on the subject tile, matched case-insensitively. */
export const VR_SUBJECT_NAME = "Verbal";
export const VR_SUBJECT_FULL = "Verbal Reasoning";

/** Questions with no topic set still need somewhere to live. */
const UNGROUPED_TOPIC = "Other";

export function isVrSubject(name: string): boolean {
  const n = name.trim().toLowerCase();
  return n === VR_SUBJECT_NAME.toLowerCase() || n === VR_SUBJECT_FULL.toLowerCase();
}

/** Accepts only BigInt-safe whole numbers from a browser. */
export function toVrId(value: unknown): bigint | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0
    ? BigInt(value)
    : null;
}

/** The fields a student may see - the answer and explanations are withheld. */
const publicSelect = {
  id: true,
  topic: true,
  subTopic: true,
  quest: true,
  optionA: true,
  optionB: true,
  optionC: true,
  optionD: true,
  optionE: true,
  stage: true,
} as const;

export interface VrSubTopicCount {
  subTopic: string;
  count: number;
}

export interface VrTopicGroup {
  topic: string;
  subTopics: VrSubTopicCount[];
  /** Total questions across this topic at the chosen difficulty. */
  count: number;
}

/**
 * Students only ever see Verbal questions an admin has published (status P,
 * migration 088 - approved first, then published on /admin/publish): the
 * levels, topics, counts and draws below all filter on it. Marking a finished
 * round does not, so a question returned mid-round is still marked.
 */
export const VR_PUBLISHED = { status: "P" } as const;

/** The publish filter: none for a Reviewer, who tests questions before they are published. */
export function vrApproval(reviewer: boolean) {
  return reviewer ? {} : VR_PUBLISHED;
}

/** Every difficulty on the ladder that actually has published questions behind it. */
export const availableVrLevels = cachedUntilFlush(
  "vr-levels",
  async (programme: string, reviewer: boolean): Promise<string[]> => {
    const rows = await prisma.gsVrQuestion.groupBy({
      by: ["stage"],
      where: { programmeCode: programme, ...vrApproval(reviewer) },
      _count: { _all: true },
    });
    return sortDifficulties(rows.map((row) => row.stage));
  }
);

/** How many questions each stage has, keyed by lower-case stage name. */
export const vrLevelCounts = cachedUntilFlush(
  "vr-level-counts",
  async (programme: string, reviewer: boolean): Promise<Record<string, number>> => {
    const rows = await prisma.gsVrQuestion.groupBy({
      by: ["stage"],
      where: { programmeCode: programme, ...vrApproval(reviewer) },
      _count: { _all: true },
    });
    const out: Record<string, number> = {};
    for (const r of rows) {
      if (r.stage) out[r.stage.toLowerCase()] = (out[r.stage.toLowerCase()] ?? 0) + r._count._all;
    }
    return out;
  }
);

/** Subtopics at one difficulty, grouped under their topic. */
export const vrTopicsForLevel = cachedUntilFlush(
  "vr-topics",
  async (programme: string, level: string, reviewer: boolean): Promise<VrTopicGroup[]> => {
    const rows = await prisma.gsVrQuestion.groupBy({
      by: ["topic", "subTopic"],
      where: {
        programmeCode: programme,
        ...vrApproval(reviewer),
        stage: { equals: level, mode: "insensitive" },
      },
      _count: { _all: true },
    });

    const byTopic = new Map<string, VrSubTopicCount[]>();
    for (const row of rows) {
      if (!row.subTopic) continue;
      const topic = row.topic?.trim() || UNGROUPED_TOPIC;
      const bucket = byTopic.get(topic) ?? [];
      bucket.push({ subTopic: row.subTopic, count: row._count._all });
      byTopic.set(topic, bucket);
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
 * A random round: one subtopic of one topic, or - with no subtopic - a wider
 * test across every subtopic of the topic. Returned in the shuffled order,
 * ids as numbers.
 */
export async function randomVrRound(
  programme: string,
  level: string,
  topic: string | null,
  subTopic: string | null,
  reviewer = false
) {
  const rows = await prisma.gsVrQuestion.findMany({
    where: {
      programmeCode: programme,
      ...vrApproval(reviewer),
      stage: { equals: level, mode: "insensitive" },
      ...(subTopic
        ? { subTopic: { equals: subTopic, mode: "insensitive" } }
        : {}),
      // Subtopic names repeat across topics, so the topic keeps the draw
      // inside the frame the student opened.
      ...(topic ? { topic: { equals: topic, mode: "insensitive" } } : {}),
    },
    select: { id: true, difficultyLevel: true },
  });

  // One subtopic is a practice round; a whole topic is Mixed practice.
  const mix = await questionMix(subTopic ? "practice" : "mixed");
  const ids = drawByMix(rows, mix).map((row) => row.id);
  if (ids.length === 0) return [];

  const questions = await prisma.gsVrQuestion.findMany({
    where: { id: { in: ids } },
    select: publicSelect,
  });
  const byId = new Map(questions.map((q) => [q.id, q]));
  return ids
    .map((id) => byId.get(id))
    .filter((q): q is NonNullable<typeof q> => Boolean(q))
    .map((q) => ({ ...q, id: Number(q.id), quest: vrQuestText(q.quest, q.subTopic) }));
}

/** The answer and explanations for graded questions, keyed by numeric id. */
export async function vrAnswerKey(programme: string, ids: bigint[]) {
  const rows = await prisma.gsVrQuestion.findMany({
    // Only this programme's questions can be graded in this programme.
    where: { id: { in: ids }, programmeCode: programme },
    select: {
      id: true,
      quest: true,
      subTopic: true,
      ansChoice: true,
      explanation: true,
      whyWrongA: true,
      whyWrongB: true,
      whyWrongC: true,
      whyWrongD: true,
      whyWrongE: true,
    },
  });
  return new Map(
    rows.map((q) => [
      Number(q.id),
      { ...q, id: Number(q.id), quest: vrQuestText(q.quest, q.subTopic), ansChoice: normaliseOption(q.ansChoice) },
    ])
  );
}

/** Why `option` is wrong for this question, when the bank says. */
export function whyWrong(
  q: Partial<Record<`whyWrong${"A" | "B" | "C" | "D" | "E"}`, string | null>>,
  option: string | null
): string | null {
  const letter = normaliseOption(option);
  if (!letter) return null;
  return q[`whyWrong${letter as "A" | "B" | "C" | "D" | "E"}`]?.trim() || null;
}

/** Key for the per-cell attempt map: one subtopic of one topic at one level. */
export function vrCellKey(topic: string, subTopic: string, level: string): string {
  return `${topic.toLowerCase()}|${subTopic.toLowerCase()}|${level.toLowerCase()}`;
}

/** Key for a whole-topic test: the topic at one difficulty. */
export function vrTopicKey(topic: string, level: string): string {
  return `topic:${topic.toLowerCase()}|${level.toLowerCase()}`;
}

/** The student's three most recent scores per cell and per topic, newest first. */
export async function recentVrAttempts(
  studentId: number,
  maxTests = 300
): Promise<Map<string, TestScore[]>> {
  const tests = await prisma.testTrackerVrMain.findMany({
    where: { studentId: BigInt(studentId) },
    orderBy: { testStartTime: "desc" },
    take: maxTests,
    select: {
      id: true,
      topic: true,
      subTopic: true,
      stage: true,
      questions: { select: { isAnsRight: true } },
    },
  });

  const byKey = new Map<string, TestScore[]>();
  for (const test of tests) {
    if (test.questions.length === 0 || !test.stage || !test.topic) {
      continue;
    }
    const key = test.subTopic
      ? vrCellKey(test.topic, test.subTopic, test.stage)
      : vrTopicKey(test.topic, test.stage);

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
 * in the order presented. Scoped to the student, so a guessed id cannot open
 * someone else's test.
 */
export async function vrTestReview(testId: number, studentId: number) {
  const test = await prisma.testTrackerVrMain.findFirst({
    where: { id: BigInt(testId), studentId: BigInt(studentId) },
    select: {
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
              subTopic: true,
              optionA: true,
              optionB: true,
              optionC: true,
              optionD: true,
              optionE: true,
              ansChoice: true,
              explanation: true,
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
  // GIFs themselves are never loaded here.
  const ids = test.questions.flatMap((r) => (r.questionId == null ? [] : [r.questionId]));
  const withGif = await prisma.gsVrQuestion.findMany({
    where: { id: { in: ids }, ansGif: { not: null } },
    select: { id: true },
  });
  const gifIds = new Set(withGif.map((q) => q.id));
  return {
    ...test,
    questions: test.questions.map((r) => ({
      ...r,
      question: r.question && { ...r.question, quest: vrQuestText(r.question.quest, r.question.subTopic) },
      hasGif: r.questionId != null && gifIds.has(r.questionId),
    })),
  };
}
