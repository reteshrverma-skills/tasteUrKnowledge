/**
 * The structure of internal tests (migration 091) without the database, so
 * the admin form in the browser can use it too. internal-structure.ts reads
 * and saves it.
 *
 * An admin edits a set as a plain list of sections. The order is the position
 * in the list, and a subject listed twice becomes Part 1 and Part 2, so gaps
 * and duplicates cannot happen.
 */

export const STAGES = ["Starter", "Explorer", "Navigator", "Challenger", "Master"] as const;
export type Stage = (typeof STAGES)[number];

export const SUBJECTS = ["ENGLISH", "MATHS", "VERBAL", "NON_VERBAL"] as const;
export type Subject = (typeof SUBJECTS)[number];

export const SUBJECT_NAMES: Record<Subject, string> = {
  ENGLISH: "English",
  MATHS: "Maths",
  VERBAL: "Verbal Reasoning",
  NON_VERBAL: "Non-Verbal Reasoning",
};

export const SET_MODES = ["TOGETHER", "SEPARATE_DAYS", "CHOICE"] as const;
export type SetMode = (typeof SET_MODES)[number];

export const SET_MODE_NAMES: Record<SetMode, string> = {
  TOGETHER: "Both sets together, with a break",
  SEPARATE_DAYS: "One set a day",
  CHOICE: "Child or parent chooses",
};

/** Limits, matching the tables' checks. */
export const MAX_QUESTIONS = 100;
export const MAX_MINUTES = 120;
export const MAX_BREAK = 120;
export const MAX_PARTS = 9;
export const MAX_NAME = 60;

export interface SectionInput {
  subject: Subject;
  questionCount: number;
  durationMinutes: number;
}

export interface StageInput {
  setCount: number;
  setMode: SetMode;
  breakMinutes: number;
  /** One list per set, in the order they are sat. */
  sets: SectionInput[][];
}

const whole = (n: unknown, min: number, max: number) => Number.isInteger(n) && (n as number) >= min && (n as number) <= max;

/** Checks an admin's structure for one stage; returns the problem, or null when it is fine. */
export function stageProblem(input: StageInput): string | null {
  if (input.setCount !== 1 && input.setCount !== 2) return "A test has 1 or 2 sets";
  if (!SET_MODES.includes(input.setMode)) return "Choose how the sets are sat";
  if (!whole(input.breakMinutes, 0, MAX_BREAK)) return `The break must be 0 to ${MAX_BREAK} minutes`;
  if (!Array.isArray(input.sets) || input.sets.length !== input.setCount) return "Every set needs its sections";
  for (const [i, sections] of input.sets.entries()) {
    if (!Array.isArray(sections) || sections.length === 0) return `Set ${i + 1} needs at least one section`;
    for (const s of sections) {
      if (!s || !SUBJECTS.includes(s.subject)) return `Set ${i + 1}: choose a subject for every section`;
      const label = `Set ${i + 1} ${SUBJECT_NAMES[s.subject]}`;
      if (!whole(s.questionCount, 1, MAX_QUESTIONS)) return `${label}: questions must be 1 to ${MAX_QUESTIONS}`;
      if (!whole(s.durationMinutes, 1, MAX_MINUTES)) return `${label}: minutes must be 1 to ${MAX_MINUTES}`;
    }
    for (const subject of SUBJECTS) {
      if (sections.filter((s) => s.subject === subject).length > MAX_PARTS) {
        return `Set ${i + 1} ${SUBJECT_NAMES[subject]}: at most ${MAX_PARTS} parts`;
      }
    }
  }
  return null;
}

/** Gives each section its order in the set and its part within the subject. */
export function numberSections<T extends { subject: Subject }>(sections: T[]): (T & { sectionOrder: number; part: number })[] {
  const seen = new Map<Subject, number>();
  return sections.map((s, i) => {
    const part = (seen.get(s.subject) ?? 0) + 1;
    seen.set(s.subject, part);
    return { ...s, sectionOrder: i + 1, part };
  });
}

/** Questions, minutes and seconds per question of a set. */
export function setTotals(sections: SectionInput[]): { questions: number; minutes: number; pace: number | null } {
  const questions = sections.reduce((n, s) => n + s.questionCount, 0);
  const minutes = sections.reduce((n, s) => n + s.durationMinutes, 0);
  return { questions, minutes, pace: questions > 0 ? Math.round((minutes * 60) / questions) : null };
}

/** What the banks hold for a stage: approved or published content only. */
export interface BankStock {
  MATHS: number;
  VERBAL: number;
  NON_VERBAL: number;
  /** How many questions each approved passage has. */
  passages: number[];
}

/** Subjects the banks cannot fill for even one test of this structure. */
export function shortages(sets: SectionInput[][], stock: BankStock): string[] {
  const out: string[] = [];
  const need = (sections: SectionInput[], subject: Subject) =>
    sections.filter((s) => s.subject === subject).reduce((n, s) => n + s.questionCount, 0);
  for (const subject of ["MATHS", "VERBAL", "NON_VERBAL"] as const) {
    const total = sets.reduce((n, set) => n + need(set, subject), 0);
    if (total > stock[subject]) out.push(`${SUBJECT_NAMES[subject]}: needs ${total} questions, the bank has ${stock[subject]}`);
  }
  // Each set with English takes its own passage; match the biggest need first.
  const english = sets.map((set) => need(set, "ENGLISH")).filter((n) => n > 0).sort((a, b) => b - a);
  const passages = [...stock.passages].sort((a, b) => b - a);
  if (english.some((n, i) => (passages[i] ?? 0) < n)) {
    out.push(`English: needs ${english.length} passage${english.length === 1 ? "" : "s"} with enough questions (${english.join(" and ")})`);
  }
  return out;
}

/** A stored code from a name: "West Midlands" -> "WEST_MIDLANDS"; null when no usable letters. */
export function codeFrom(name: string): string | null {
  const code = name
    .normalize("NFKD")
    .toUpperCase()
    .replace(/[\u0300-\u036f']/g, "")
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^[_0-9]+|_+$/g, "")
    .slice(0, 40)
    .replace(/_+$/, "");
  return code || null;
}
