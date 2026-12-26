/**
 * Admin review states, shared by the server and the review buttons in the
 * browser - kept apart from question-review.ts, which loads the database.
 */

/**
 * Where a question stands: not looked at yet, approved, published (live for
 * students), or rejected - also what Return on /admin/publish sets, with its
 * reason. Published is Non-Verbal and Verbal only for now; publishing happens on
 * /admin/publish.
 */
export const REVIEW_STATUSES = [
  { key: "todo", label: "To review" },
  { key: "approved", label: "Approved" },
  { key: "published", label: "Published" },
  { key: "rejected", label: "Rejected" },
] as const;

/** Statuses only the PUBLISHED_BANKS have. */
export const NVR_ONLY_STATUSES: readonly ReviewStatus[] = ["published"];

/** Banks that have the Published step (/admin/publish); Maths does not yet. */
export const PUBLISHED_BANKS: readonly string[] = ["nvr", "vr"];
export type ReviewStatus = (typeof REVIEW_STATUSES)[number]["key"];

export function reviewStatusFrom(value: unknown): ReviewStatus | null {
  return REVIEW_STATUSES.find((s) => s.key === value)?.key ?? null;
}

/** The longest reject reason kept. */
export const MAX_REJECT_REASON = 1000;

/** How hard a question is, picked by an admin while reviewing (difficultyLevel). */
export const DIFFICULTY_LEVELS = ["Easy", "Medium", "Hard"] as const;
export type DifficultyLevel = (typeof DIFFICULTY_LEVELS)[number];

export function difficultyLevelFrom(value: unknown): DifficultyLevel | null {
  return DIFFICULTY_LEVELS.find((d) => d === value) ?? null;
}
