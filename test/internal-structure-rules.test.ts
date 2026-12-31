import { describe, expect, it } from "vitest";
import {
  codeFrom,
  numberSections,
  setTotals,
  shortages,
  stageProblem,
  type SectionInput,
  type StageInput,
} from "@/lib/internal-structure-rules";

const navigator: SectionInput[] = [
  { subject: "ENGLISH", questionCount: 11, durationMinutes: 12 },
  { subject: "MATHS", questionCount: 12, durationMinutes: 12 },
  { subject: "VERBAL", questionCount: 12, durationMinutes: 8 },
  { subject: "NON_VERBAL", questionCount: 5, durationMinutes: 4 },
  { subject: "NON_VERBAL", questionCount: 5, durationMinutes: 4 },
];
const input = (change: Partial<StageInput> = {}): StageInput => ({
  setCount: 2,
  setMode: "SEPARATE_DAYS",
  breakMinutes: 15,
  sets: [navigator, navigator],
  ...change,
});

describe("internal test structure", () => {
  it("numbers sections in order and splits a repeated subject into parts", () => {
    const rows = numberSections(navigator);
    expect(rows.map((r) => r.sectionOrder)).toEqual([1, 2, 3, 4, 5]);
    expect(rows.map((r) => r.part)).toEqual([1, 1, 1, 1, 2]);
  });

  it("totals a set", () => {
    expect(setTotals(navigator)).toEqual({ questions: 45, minutes: 40, pace: 53 });
  });

  it("accepts a good structure and refuses bad ones", () => {
    expect(stageProblem(input())).toBeNull();
    expect(stageProblem(input({ setCount: 1 }))).toMatch(/Every set/);
    expect(stageProblem(input({ setCount: 3 }))).toMatch(/1 or 2 sets/);
    expect(stageProblem(input({ sets: [navigator, []] }))).toMatch(/Set 2 needs/);
    expect(stageProblem(input({ breakMinutes: NaN }))).toMatch(/break/);
    const bad = (s: object) => input({ sets: [navigator, [{ ...navigator[1], ...s } as SectionInput]] });
    expect(stageProblem(bad({ questionCount: 0 }))).toMatch(/questions must be/);
    expect(stageProblem(bad({ questionCount: "5" }))).toMatch(/questions must be/);
    expect(stageProblem(bad({ durationMinutes: 1.5 }))).toMatch(/minutes must be/);
    expect(stageProblem(bad({ subject: "ART" }))).toMatch(/choose a subject/);
  });

  it("reports what the bank cannot fill", () => {
    const stock = { MATHS: 24, VERBAL: 23, NON_VERBAL: 100, passages: [25, 10] };
    const out = shortages([navigator, navigator], stock);
    expect(out).toHaveLength(2);
    expect(out[0]).toMatch(/Verbal Reasoning: needs 24/);
    expect(out[1]).toMatch(/English: needs 2 passages/);
    expect(shortages([navigator], stock)).toEqual([]);
  });

  it("makes a code from a name", () => {
    expect(codeFrom("West Midlands")).toBe("WEST_MIDLANDS");
    expect(codeFrom("  King's Lynn & Wash ")).toBe("KINGS_LYNN_WASH");
    expect(codeFrom("11 !!")).toBeNull();
  });
});
