/**
 * Maths Duel settings: what each stage asks, and how long a question lasts.
 * Pure data - no database, safe to import anywhere.
 *
 * A duel's questions are rebuilt from its seed every time they are needed
 * (maths-duel-questions.ts), using these settings. Changing a range or the
 * plan therefore changes the questions of duels still open. Do it when few
 * duels are open, or raise GENERATOR_VERSION and keep the old rules for
 * duels made with the old version.
 */

/** Bump when the rules below change in a way open duels must not see. */
export const GENERATOR_VERSION = 1;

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

/** How many of each kind of question a duel has (10 in all), in random order. */
export const QUESTION_PLAN = {
  multiply: 4,
  divide: 2,
  square: 2,
  cube: 1,
  squareRoot: 1,
} as const;

export type MathsQuestionKind = keyof typeof QUESTION_PLAN;

export const QUESTION_COUNT = Object.values(QUESTION_PLAN).reduce((a, b) => a + b, 0);

/** The settings for a stage, matched without regard to case; null if unknown. */
export function mathsDuelStage(stage: string | null | undefined): MathsDuelStage | null {
  const wanted = stage?.trim().toLowerCase();
  return MATHS_DUEL_STAGES.find((s) => s.stage.toLowerCase() === wanted) ?? null;
}

/** Bonus points for a right answer after elapsedMs, at this stage. */
export function mathsSpeedBonus(stage: MathsDuelStage, elapsedMs: number): number {
  const i = stage.bonusWithin.findIndex((s) => elapsedMs <= s * 1000);
  return i === -1 ? 0 : 5 - i;
}
