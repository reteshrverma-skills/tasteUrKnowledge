/**
 * Maths Duel settings: what each stage asks, and how long a question lasts.
 * Pure data - no database, safe to import anywhere.
 *
 * A duel's questions are rebuilt from its seed every time they are needed
 * (maths-duel-questions.ts), using these settings. So settings are versioned:
 * the ones below are version 1 and must never change, as old duels use them.
 * Admins save later versions on /admin/config/maths-duel (maths-duel-rules.ts).
 */

/** The version of the settings in this file. */
export const DEFAULT_VERSION = 1;

/** Every multiplication and division uses a table times 2 to 12. */
export const MULTIPLIER_MIN = 2;
export const MULTIPLIER_MAX = 12;
/** Tables, squares and roots start at 2 at every stage. */
export const RANGE_MIN = 2;

export interface MathsDuelStage {
  stage: "Starter" | "Explorer" | "Navigator" | "Challenger" | "Master";
  /** Highest times table: questions use tables 2 to tableMax. */
  tableMax: number;
  /** Squares and square roots of 2 to squareMax. */
  squareMax: number;
  /** Cubes of 2 to cubeMax. */
  cubeMax: number;
  /** Time for each question. */
  seconds: number;
  /**
   * Speed bonus for a right answer: within the first step +5, then +4, +3,
   * +2; slower than the last step, no bonus.
   */
  bonusWithin: readonly [number, number, number, number];
}

export const MATHS_DUEL_STAGES: readonly MathsDuelStage[] = [
  { stage: "Starter", tableMax: 10, squareMax: 10, cubeMax: 5, seconds: 20, bonusWithin: [3, 6, 9, 12] },
  { stage: "Explorer", tableMax: 20, squareMax: 20, cubeMax: 6, seconds: 20, bonusWithin: [3, 6, 9, 12] },
  { stage: "Navigator", tableMax: 30, squareMax: 30, cubeMax: 8, seconds: 30, bonusWithin: [5, 10, 15, 20] },
  { stage: "Challenger", tableMax: 40, squareMax: 40, cubeMax: 10, seconds: 30, bonusWithin: [5, 10, 15, 20] },
  { stage: "Master", tableMax: 50, squareMax: 50, cubeMax: 12, seconds: 30, bonusWithin: [5, 10, 15, 20] },
];

/**
 * The kinds of question, in the order the builder lists them. The order is
 * part of how a seed becomes questions: never change it.
 */
export const QUESTION_KINDS = ["multiply", "divide", "square", "cube", "squareRoot"] as const;
export type MathsQuestionKind = (typeof QUESTION_KINDS)[number];
export type QuestionPlan = Readonly<Record<MathsQuestionKind, number>>;

export const KIND_NAMES: Record<MathsQuestionKind, string> = {
  multiply: "Multiplication",
  divide: "Division",
  square: "Squares",
  cube: "Cubes",
  squareRoot: "Square roots",
};

/** How many of each kind of question a duel has (10 in all), in random order. */
export const QUESTION_PLAN: QuestionPlan = { multiply: 4, divide: 2, square: 2, cube: 1, squareRoot: 1 };

export const planTotal = (plan: QuestionPlan) => QUESTION_KINDS.reduce((n, kind) => n + plan[kind], 0);

export const QUESTION_COUNT = planTotal(QUESTION_PLAN);

/** One version of the settings. */
export interface MathsDuelRules {
  plan: QuestionPlan;
  stages: readonly MathsDuelStage[];
}

export const DEFAULT_RULES: MathsDuelRules = { plan: QUESTION_PLAN, stages: MATHS_DUEL_STAGES };

/** Limits on what an admin can save. */
export const LIMITS = {
  perKind: 10,
  questions: 20,
  tableMax: [5, 100],
  squareMax: [3, 100],
  cubeMax: [3, 30],
  seconds: [5, 120],
} as const;

const whole = (n: unknown, [min, max]: readonly [number, number]) =>
  Number.isInteger(n) && (n as number) >= min && (n as number) <= max;

/** Checks a version of the settings; returns the problem, or null when it is fine. */
export function rulesProblem(rules: MathsDuelRules): string | null {
  const plan = rules?.plan;
  if (!plan || QUESTION_KINDS.some((k) => !whole(plan[k], [0, LIMITS.perKind]))) {
    return `Each kind of question must be 0 to ${LIMITS.perKind}`;
  }
  const total = planTotal(plan);
  if (total < 1 || total > LIMITS.questions) return `A duel must have 1 to ${LIMITS.questions} questions`;
  if (!Array.isArray(rules.stages) || rules.stages.length !== MATHS_DUEL_STAGES.length) return "Every stage is needed";
  for (const [i, { stage }] of MATHS_DUEL_STAGES.entries()) {
    const s = rules.stages[i];
    if (s?.stage !== stage) return "Every stage is needed, in order";
    const range = (label: string, n: unknown, limit: readonly [number, number]) =>
      whole(n, limit) ? null : `${stage}: ${label} must be ${limit[0]} to ${limit[1]}`;
    const bad =
      range("highest times table", s.tableMax, LIMITS.tableMax) ??
      range("highest square", s.squareMax, LIMITS.squareMax) ??
      range("highest cube", s.cubeMax, LIMITS.cubeMax) ??
      range("time", s.seconds, LIMITS.seconds);
    if (bad) return bad;
    // Twice as many numbers as questions, so a duel does not repeat itself.
    if (s.squareMax - RANGE_MIN + 1 < 2 * Math.max(plan.square, plan.squareRoot)) {
      return `${stage}: raise the highest square, or ask fewer squares and square roots`;
    }
    if (s.cubeMax - RANGE_MIN + 1 < 2 * plan.cube) return `${stage}: raise the highest cube, or ask fewer cubes`;
    const b = s.bonusWithin;
    if (!Array.isArray(b) || b.length !== 4 || b.some((n, j) => !whole(n, [j ? b[j - 1] + 1 : 1, s.seconds]))) {
      return `${stage}: bonus times must go up, and end by ${s.seconds} seconds`;
    }
  }
  return null;
}

/** The settings for a stage, matched without regard to case; null if unknown. */
export function mathsDuelStage(stage: string | null | undefined, rules: MathsDuelRules = DEFAULT_RULES): MathsDuelStage | null {
  const wanted = stage?.trim().toLowerCase();
  return rules.stages.find((s) => s.stage.toLowerCase() === wanted) ?? null;
}

/** Bonus points for a right answer after elapsedMs, at this stage. */
export function mathsSpeedBonus(stage: MathsDuelStage, elapsedMs: number): number {
  const i = stage.bonusWithin.findIndex((s) => elapsedMs <= s * 1000);
  return i === -1 ? 0 : 5 - i;
}
