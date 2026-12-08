/**
 * Admin review states, shared by the server and the review buttons in the
 * browser - kept apart from question-review.ts, which loads the database.
 */

/** Where a question stands: not looked at yet, approved, or rejected. */
export const REVIEW_STATUSES = [
  { key: "todo", label: "To review" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
] as const;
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
