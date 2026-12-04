import { prisma } from "@/lib/prisma";
import { cachedUntilFlush } from "@/lib/bank-cache";
import { sortDifficulties, type TestScore } from "@/lib/student";
export { allowedLevels, canAccessLevel } from "@/lib/student";

export const MATHS_SUBJECT_NAME = "Maths";

/** How many questions a subtopic round serves, when enough exist. */
export const QUESTIONS_PER_ROUND = 9;

/** A whole-topic test is longer: it draws across every subtopic in the topic. */
export const QUESTIONS_PER_TOPIC_TEST = 12;

/**
 * Colour per rung.
 *
 * Maths and English share one ladder, so they share one set of colours -
 * this used to be a second copy of the same switch, and the two drifted the
 * moment a rung was added to only one of them.
 */
export { difficultyStyle as mathsLevelStyle } from "@/lib/level-style";

/** The fields a student may see - ansChoice and explanation are withheld. */
export const mathsQuestionPublicSelect = {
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
  // Raw SVG: callers must pass it through sanitiseFigure before it reaches
  // the browser.
  imageSvg: true,
} as const;

export interface SubTopicCount {
  subTopic: string;
  count: number;
}

export interface TopicGroup {
  topic: string;
  subTopics: SubTopicCount[];
  /** Total questions across this topic at the chosen difficulty. */
  count: number;
}

/** Questions with no topic set still need somewhere to live. */
export const UNGROUPED_TOPIC = "Other";

/** Subtopics available at one difficulty, with how many questions each holds. */
export async function subTopicsForLevel(
  programme: string,
  level: string
): Promise<SubTopicCount[]> {
  const rows = await prisma.gsMathsQuestion.groupBy({
    by: ["subTopic"],
    where: {
      programmeCode: programme,
      stage: { equals: level, mode: "insensitive" },
    },
    _count: { _all: true },
  });

  return rows
    .filter((row): row is typeof row & { subTopic: string } =>
      Boolean(row.subTopic)
    )
    .map((row) => ({ subTopic: row.subTopic, count: row._count._all }))
    .sort((a, b) => a.subTopic.localeCompare(b.subTopic));
}

/**
 * Subtopics at one difficulty, grouped under their topic so the picker can
 * show one collapsible frame per topic.
 */
export const topicsForLevel = cachedUntilFlush(
  "maths-topics",
  async (programme: string, level: string): Promise<TopicGroup[]> => {
    const rows = await prisma.gsMathsQuestion.groupBy({
      by: ["topic", "subTopic"],
      where: {
        programmeCode: programme,
        stage: { equals: level, mode: "insensitive" },
      },
      _count: { _all: true },
    });

    const byTopic = new Map<string, SubTopicCount[]>();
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

/** Every difficulty that actually has questions behind it. */
export const availableMathsLevels = cachedUntilFlush(
  "maths-levels",
  async (programme: string): Promise<string[]> => {
    const rows = await prisma.gsMathsQuestion.groupBy({
      by: ["stage"],
      where: { programmeCode: programme },
      _count: { _all: true },
    });

    return sortDifficulties(rows.map((row) => row.stage));
  }
);

/**
 * Up to `QUESTIONS_PER_ROUND` questions drawn at random from one
 * subtopic/difficulty cell.
 *
 * Postgres has no `ORDER BY random()` through the Prisma query API, so the
 * matching ids are fetched and shuffled here. The cells are small (tens of
 * rows), so this stays cheap.
 */
export async function randomQuestionIds(
  programme: string,
  subTopic: string,
  level: string,
  // Subtopic names repeat across topics, so the topic keeps the draw inside
  // the frame the student opened.
  topic: string | null = null,
  take: number = QUESTIONS_PER_ROUND
): Promise<number[]> {
  const rows = await prisma.gsMathsQuestion.findMany({
    where: {
      programmeCode: programme,
      subTopic: { equals: subTopic, mode: "insensitive" },
      stage: { equals: level, mode: "insensitive" },
      ...(topic ? { topic: { equals: topic, mode: "insensitive" } } : {}),
    },
    select: { id: true },
  });

  const ids = rows.map((row) => Number(row.id));

  // Fisher-Yates: every ordering equally likely, unlike sort(() => 0.5 - rnd).
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }

  return ids.slice(0, take);
}

/**
 * Up to `take` questions drawn at random from every subtopic in a topic.
 * Same shuffle as the subtopic draw, over a wider pool.
 */
export async function randomQuestionIdsForTopic(
  programme: string,
  topic: string,
  level: string,
  take: number = QUESTIONS_PER_TOPIC_TEST
): Promise<number[]> {
  const rows = await prisma.gsMathsQuestion.findMany({
    where: {
      programmeCode: programme,
      topic: { equals: topic, mode: "insensitive" },
      stage: { equals: level, mode: "insensitive" },
    },
    select: { id: true },
  });

  const ids = rows.map((row) => Number(row.id));
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.slice(0, take);
}

/**
 * Key for the per-cell attempt map: one subtopic of one topic at one
 * difficulty. The topic is part of it because subtopic names repeat across
 * topics.
 */
export function cellKey(topic: string, subTopic: string, level: string): string {
  return `${topic.toLowerCase()}|${subTopic.toLowerCase()}|${level.toLowerCase()}`;
}

/** Key for a whole-topic test: the topic at one difficulty. */
export function topicKey(topic: string, level: string): string {
  return `topic:${topic.toLowerCase()}|${level.toLowerCase()}`;
}

/**
 * The student's three most recent scores, newest first, keyed by what the round
 * was: `cellKey` for a subtopic round, `topicKey` for a whole-topic test.
 *
 * Reads the snapshot columns on the round rather than inferring from the
 * questions, so re-tagging a question cannot move a past result.
 */
export async function recentMathsAttempts(
  studentId: number,
  maxTests = 300
): Promise<Map<string, TestScore[]>> {
  const tests = await prisma.testTrackerMathMain.findMany({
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
      ? topic
        ? cellKey(topic, test.subTopic, test.stage)
        : null
      : test.topic
      ? topicKey(test.topic, test.stage)
      : null;
    if (!key) continue;

    const bucket = byKey.get(key) ?? [];
    // Rounds arrive newest-first, so the first three seen are the ones wanted.
    if (bucket.length >= 3) continue;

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
 * open someone else's test.
 */
export async function mathsTestReview(testId: number, studentId: number) {
  const test = await prisma.testTrackerMathMain.findFirst({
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
          isSkipped: true,
          chosenOption: true,
          correctOption: true,
          flaggedUnclear: true,
          questionId: true,
          question: {
            select: {
              quest: true,
              optionA: true,
              optionB: true,
              optionC: true,
              optionD: true,
              optionE: true,
              ansChoice: true,
              explanation: true,
              imageSvg: true,
            },
          },
        },
      },
    },
  });
  if (!test) return null;

  // Which of these questions have an answer GIF - asked separately so the
  // GIFs themselves are never loaded here.
  const withGif = await prisma.gsMathsQuestion.findMany({
    where: { id: { in: test.questions.map((r) => r.questionId) }, ansGif: { not: null } },
    select: { id: true },
  });
  const gifIds = new Set(withGif.map((q) => q.id));
  return {
    ...test,
    questions: test.questions.map((r) => ({ ...r, hasGif: gifIds.has(r.questionId) })),
  };
}
