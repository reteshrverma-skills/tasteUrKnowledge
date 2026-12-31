import {
  MULTIPLIER_MAX,
  MULTIPLIER_MIN,
  QUESTION_KINDS,
  QUESTION_PLAN,
  RANGE_MIN,
  type MathsDuelStage,
  type MathsQuestionKind,
  type QuestionPlan,
} from "@/lib/maths-duel-config";

/**
 * Builds a Maths Duel's questions from its seed. The same seed, stage
 * settings and plan always give the same questions, options and right answers, so nothing is
 * stored: both players, and the results page, rebuild them on the server.
 *
 * Only the seeded generator below may supply randomness here - never
 * Math.random - or the two players would see different questions.
 */

export interface MathsDuelQuestion {
  kind: MathsQuestionKind;
  /** e.g. "23 × 7 = ?" */
  text: string;
  answer: number;
  /** Five choices, A to E, as shown. */
  options: string[];
  /** The letter of the right choice. */
  correct: "A" | "B" | "C" | "D" | "E";
  /** One line on how it is worked out, shown after the duel. */
  explanation: string;
}

const LETTERS = ["A", "B", "C", "D", "E"] as const;

/** A small, fast, seeded random generator (mulberry32): 0 <= n < 1. */
function seeded(seed: bigint | number): () => number {
  const big = BigInt(seed);
  let state = Number((big ^ (big >> BigInt(32))) & BigInt(0xffffffff)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rng = () => number;

/** A whole number from min to max, both included. */
const between = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));

function shuffle<T>(rng: Rng, items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** 2500 -> "2,500". Written out so it never depends on the server's locale. */
export function formatNumber(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** 56 -> 65; null when the digits read the same either way. */
function swapped(n: number): number | null {
  const s = String(n);
  if (s.length < 2) return null;
  const r = Number(s.split("").reverse().join(""));
  return r !== n && !s.endsWith("0") ? r : null;
}

/** Four wrong answers: likely slips first, then near numbers if needed. */
function wrongAnswers(rng: Rng, answer: number, likely: (number | null)[]): number[] {
  const seen = new Set([answer]);
  const out: number[] = [];
  for (const n of shuffle(rng, likely.filter((n): n is number => n !== null))) {
    if (out.length === 4) break;
    if (Number.isInteger(n) && n > 0 && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  }
  for (let step = 1; out.length < 4; step++) {
    for (const n of [answer + step, answer - step]) {
      if (out.length < 4 && n > 0 && !seen.has(n)) {
        seen.add(n);
        out.push(n);
      }
    }
  }
  return out;
}

/** One question of a kind, avoiding anything in `used`. */
function makeQuestion(rng: Rng, kind: MathsQuestionKind, stage: MathsDuelStage, used: Set<string>) {
  // A few tries to find something not asked already in this duel.
  for (let attempt = 0; ; attempt++) {
    const q = draft(rng, kind, stage);
    if (!used.has(q.key) || attempt >= 30) {
      used.add(q.key);
      return q;
    }
  }
}

function draft(rng: Rng, kind: MathsQuestionKind, stage: MathsDuelStage) {
  const table = () => between(rng, RANGE_MIN, stage.tableMax);
  const multiplier = () => between(rng, MULTIPLIER_MIN, MULTIPLIER_MAX);

  switch (kind) {
    case "multiply": {
      const a = table();
      const b = multiplier();
      const p = a * b;
      const [x, y] = rng() < 0.5 ? [a, b] : [b, a];
      return {
        key: `x${Math.min(a, b)}-${Math.max(a, b)}`,
        text: `${x} × ${y} = ?`,
        answer: p,
        likely: [a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b, p + 10, p - 10, swapped(p), p + 1, p - 1],
        explanation: `${x} × ${y} = ${formatNumber(p)}`,
      };
    }
    case "divide": {
      const a = table();
      const b = multiplier();
      const p = a * b;
      // Divide by the table or by the multiplier; either way it divides exactly.
      const [by, answer] = rng() < 0.5 ? [a, b] : [b, a];
      return {
        key: `x${Math.min(a, b)}-${Math.max(a, b)}`,
        text: `${formatNumber(p)} ÷ ${by} = ?`,
        answer,
        likely: [answer + 1, answer - 1, answer + 2, answer - 2, answer + 10, answer - 10, swapped(answer)],
        explanation: `${formatNumber(p)} ÷ ${by} = ${answer}, because ${by} × ${answer} = ${formatNumber(p)}`,
      };
    }
    case "square": {
      const n = between(rng, RANGE_MIN, stage.squareMax);
      const sq = n * n;
      return {
        key: `sq${n}`,
        text: `${n}² = ?`,
        answer: sq,
        likely: [(n + 1) ** 2, (n - 1) ** 2, n * 2, n * (n + 1), n * (n - 1), sq + 10, sq - 10, swapped(sq)],
        explanation: `${n}² = ${n} × ${n} = ${formatNumber(sq)}`,
      };
    }
    case "cube": {
      const n = between(rng, RANGE_MIN, stage.cubeMax);
      const cu = n ** 3;
      return {
        key: `cu${n}`,
        text: `${n}³ = ?`,
        answer: cu,
        likely: [n * n, n * 3, (n + 1) ** 3, (n - 1) ** 3, cu + 10, cu - 10, swapped(cu)],
        explanation: `${n}³ = ${n} × ${n} × ${n} = ${formatNumber(cu)}`,
      };
    }
    case "squareRoot": {
      const n = between(rng, RANGE_MIN, stage.squareMax);
      const sq = n * n;
      return {
        key: `rt${n}`,
        text: `√${formatNumber(sq)} = ?`,
        answer: n,
        likely: [n + 1, n - 1, n + 2, n - 2, sq % 2 === 0 ? sq / 2 : null, n + 10, n - 10],
        explanation: `√${formatNumber(sq)} = ${n}, because ${n} × ${n} = ${formatNumber(sq)}`,
      };
    }
  }
}

/** The duel's questions, in the order both players see them. */
export function buildMathsDuel(
  seed: bigint | number,
  stage: MathsDuelStage,
  plan: QuestionPlan = QUESTION_PLAN
): MathsDuelQuestion[] {
  const rng = seeded(seed);
  const kinds = shuffle(
    rng,
    // Listed in QUESTION_KINDS order, never the plan's own key order.
    QUESTION_KINDS.flatMap((kind) => Array.from({ length: plan[kind] }, () => kind))
  );
  const used = new Set<string>();
  return kinds.map((kind) => {
    const q = makeQuestion(rng, kind, stage, used);
    const choices = shuffle(rng, [q.answer, ...wrongAnswers(rng, q.answer, q.likely)]);
    return {
      kind,
      text: q.text,
      answer: q.answer,
      options: choices.map(formatNumber),
      correct: LETTERS[choices.indexOf(q.answer)],
      explanation: q.explanation,
    };
  });
}
