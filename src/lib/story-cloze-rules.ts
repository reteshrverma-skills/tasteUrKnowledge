/**
 * Story Fill-in rules shared by the server and the admin editor in the
 * browser (kept apart from story-cloze.ts, which loads the database).
 *
 * Admins write a story with each answer in double brackets -
 * "they found a [[dusty]] wooden box" - and it is stored with numbered
 * markers instead: "they found a {{1}} wooden box", with the answers kept
 * separately so they never reach a student's browser before marking.
 */

export const MIN_BLANKS = 3;
export const MAX_BLANKS = 10;
export const MAX_DISTRACTORS = 6;
export const MAX_WORD = 60;
export const MAX_STORY = 6000;

/** The stages, in ladder order (no database import, so safe in the browser). */
export const STORY_STAGES = ["Starter", "Explorer", "Navigator", "Challenger", "Master"] as const;

const MARKUP = /\[\[([^\[\]]+?)\]\]/g;
const MARKER = /\{\{(\d+)\}\}/g;

/** "a [[dusty]] box" → { story: "a {{1}} box", answers: ["dusty"] }. */
export function fromMarkup(text: string): { story: string; answers: string[] } {
  const answers: string[] = [];
  const story = text.replace(MARKUP, (_, word: string) => {
    answers.push(word.trim());
    return `{{${answers.length}}}`;
  });
  return { story, answers };
}

/** The stored story back in [[answer]] form, for editing. */
export function toMarkup(story: string, answers: Record<number, string>): string {
  return story.replace(MARKER, (_, n: string) => `[[${answers[Number(n)] ?? ""}]]`);
}

export type Segment = { text: string } | { blank: number };

/** The stored story as text pieces and blanks, in reading order. */
export function segmentsOf(story: string): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  for (const m of story.matchAll(MARKER)) {
    if (m.index! > last) out.push({ text: story.slice(last, m.index) });
    out.push({ blank: Number(m[1]) });
    last = m.index! + m[0].length;
  }
  if (last < story.length) out.push({ text: story.slice(last) });
  return out;
}

/** Comparing a placed word with the answer: case and outer spaces ignored. */
export function sameWord(a: string | null | undefined, b: string | null | undefined): boolean {
  return Boolean(a && b) && a!.trim().toLowerCase() === b!.trim().toLowerCase();
}

/** "sleepy, angry; tiny" → ["sleepy", "angry", "tiny"]. */
export function wordList(text: string): string[] {
  return text
    .split(/[,;\n]/)
    .map((w) => w.trim())
    .filter(Boolean);
}

export interface StoryDraft {
  title: string;
  stage: string;
  /** The story in [[answer]] form. */
  markup: string;
  /** One per blank, in order; may be blank. */
  explanations: string[];
  distractors: string[];
}

/** Every problem with a draft, as messages an admin can act on. */
export function draftProblems(d: StoryDraft): string[] {
  const problems: string[] = [];
  if (!d.title.trim()) problems.push("Give the story a title.");
  if (!STORY_STAGES.includes(d.stage as (typeof STORY_STAGES)[number])) problems.push("Choose a stage.");
  if (d.markup.length > MAX_STORY) problems.push(`Keep the story under ${MAX_STORY} characters.`);
  const { answers } = fromMarkup(d.markup);
  if (answers.length < MIN_BLANKS || answers.length > MAX_BLANKS) {
    problems.push(`Mark between ${MIN_BLANKS} and ${MAX_BLANKS} answers with [[double brackets]] - you have ${answers.length}.`);
  }
  if (answers.some((a) => !a || a.length > MAX_WORD)) problems.push("Each answer must be 1 to 60 characters.");
  const seen = new Set<string>();
  for (const a of answers) {
    const k = a.toLowerCase();
    if (seen.has(k)) problems.push(`"${a}" is used for two blanks - each answer must be different.`);
    seen.add(k);
  }
  if (d.distractors.length > MAX_DISTRACTORS) problems.push(`Use at most ${MAX_DISTRACTORS} extra words.`);
  for (const w of d.distractors) {
    const k = w.toLowerCase();
    if (w.length > MAX_WORD) problems.push(`"${w.slice(0, 20)}…" is too long for an extra word.`);
    else if (seen.has(k)) problems.push(`"${w}" is already an answer or listed twice.`);
    seen.add(k);
  }
  return problems;
}
