/**
 * The Easy / Medium / Hard mix without the database, so the admin form in
 * the browser can use it too. question-mix.ts reads and saves the numbers.
 */

export const MIX_KEYS = ["practice", "mixed", "duel"] as const;
export type MixKey = (typeof MIX_KEYS)[number];

export interface QuestionMix {
  easy: number;
  medium: number;
  hard: number;
}

export const MIX_LABELS: Record<MixKey, { title: string; detail: string }> = {
  practice: { title: "Practice", detail: "One subtopic round in Maths, Verbal and Non-Verbal" },
  mixed: { title: "Mixed practice", detail: "A whole-topic round in Maths, Verbal and Non-Verbal" },
  duel: { title: "Word Duel", detail: "Each new duel (synonyms and antonyms)" },
};

/** Used until the table exists, or when a row is missing. */
export const DEFAULT_MIX: Record<MixKey, QuestionMix> = {
  practice: { easy: 3, medium: 3, hard: 3 },
  mixed: { easy: 4, medium: 4, hard: 4 },
  duel: { easy: 4, medium: 3, hard: 2 },
};

/** Limits, matching the table's checks. */
export const MIX_MAX_PER_LEVEL = 20;
export const MIX_MAX_TOTAL = 30;

export const mixTotal = (m: QuestionMix) => m.easy + m.medium + m.hard;

/** Checks an admin's numbers; returns the problem, or null when they are fine. */
export function mixProblem(m: QuestionMix): string | null {
  for (const n of [m.easy, m.medium, m.hard]) {
    if (!Number.isInteger(n) || n < 0 || n > MIX_MAX_PER_LEVEL) return `Each number must be 0 to ${MIX_MAX_PER_LEVEL}`;
  }
  const total = mixTotal(m);
  if (total < 1 || total > MIX_MAX_TOTAL) return `A round must have 1 to ${MIX_MAX_TOTAL} questions`;
  return null;
}

// ---------------------------------------------------------------------------
// The draw
// ---------------------------------------------------------------------------

function shuffled<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

type Level = "easy" | "medium" | "hard";

function levelOf(difficulty: string | null | undefined): Level | null {
  const d = difficulty?.trim().toLowerCase();
  return d === "easy" || d === "medium" || d === "hard" ? d : null;
}

/**
 * Picks a round from `pool` by the mix, in random order. Each level's quota
 * comes from that level; a shortfall is made up from questions with no
 * difficulty, then from whatever else is left.
 */
export function drawByMix<T extends { difficultyLevel: string | null }>(pool: T[], mix: QuestionMix): T[] {
  const buckets: Record<Level | "none", T[]> = { easy: [], medium: [], hard: [], none: [] };
  for (const q of shuffled(pool)) buckets[levelOf(q.difficultyLevel) ?? "none"].push(q);

  const picked: T[] = [];
  let short = 0;
  for (const level of ["easy", "medium", "hard"] as const) {
    const take = buckets[level].splice(0, mix[level]);
    picked.push(...take);
    short += mix[level] - take.length;
  }
  if (short > 0) {
    const rest = [...buckets.none, ...shuffled([...buckets.easy, ...buckets.medium, ...buckets.hard])];
    picked.push(...rest.slice(0, short));
  }
  return shuffled(picked);
}
