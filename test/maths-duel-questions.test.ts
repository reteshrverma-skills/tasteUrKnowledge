import { describe, expect, it } from "vitest";
import { MATHS_DUEL_STAGES, QUESTION_COUNT, QUESTION_PLAN, mathsDuelStage, mathsSpeedBonus } from "@/lib/maths-duel-config";
import { buildMathsDuel, formatNumber } from "@/lib/maths-duel-questions";

const toNumber = (s: string) => Number(s.replace(/,/g, ""));

describe("Maths Duel questions", () => {
  it("rebuilds exactly the same duel from the same seed", () => {
    for (const stage of MATHS_DUEL_STAGES) {
      expect(buildMathsDuel(BigInt(123456789), stage)).toEqual(buildMathsDuel(BigInt(123456789), stage));
    }
  });

  it("gives different duels for different seeds", () => {
    const stage = mathsDuelStage("Navigator")!;
    expect(buildMathsDuel(BigInt(1), stage)).not.toEqual(buildMathsDuel(BigInt(2), stage));
  });

  it("follows the plan, the stage ranges and the answer key, over many seeds", () => {
    for (const stage of MATHS_DUEL_STAGES) {
      for (let seed = 1; seed <= 100; seed++) {
        const duel = buildMathsDuel(BigInt(seed * 7919), stage);
        expect(duel).toHaveLength(QUESTION_COUNT);
        for (const [kind, n] of Object.entries(QUESTION_PLAN)) {
          expect(duel.filter((q) => q.kind === kind)).toHaveLength(n);
        }
        for (const q of duel) {
          // Five different positive whole-number choices, the right one under its letter.
          expect(q.options).toHaveLength(5);
          expect(new Set(q.options).size).toBe(5);
          const values = q.options.map(toNumber);
          for (const v of values) expect(Number.isInteger(v) && v > 0).toBe(true);
          expect(values["ABCDE".indexOf(q.correct)]).toBe(q.answer);

          const nums = q.text.match(/[\d,]+/g)!.map(toNumber);
          if (q.kind === "multiply") {
            const [x, y] = nums;
            expect(x * y).toBe(q.answer);
            expect(Math.min(x, y)).toBeGreaterThanOrEqual(2);
            expect(Math.max(x, y)).toBeLessThanOrEqual(Math.max(stage.tableMax, 12));
          } else if (q.kind === "divide") {
            const [p, by] = nums;
            expect(by * q.answer).toBe(p);
          } else if (q.kind === "square") {
            expect(nums[0] ** 2).toBe(q.answer);
            expect(nums[0]).toBeLessThanOrEqual(stage.squareMax);
          } else if (q.kind === "cube") {
            expect(nums[0] ** 3).toBe(q.answer);
            expect(nums[0]).toBeLessThanOrEqual(stage.cubeMax);
          } else {
            expect(q.answer ** 2).toBe(nums[0]);
            expect(q.answer).toBeLessThanOrEqual(stage.squareMax);
          }
        }
      }
    }
  }, 20_000);

  it("formats numbers with commas", () => {
    expect(formatNumber(56)).toBe("56");
    expect(formatNumber(2500)).toBe("2,500");
    expect(formatNumber(125000)).toBe("125,000");
  });

  it("scales the speed bonus to the stage's clock", () => {
    const starter = mathsDuelStage("starter")!;
    const master = mathsDuelStage("Master")!;
    expect(mathsSpeedBonus(starter, 2500)).toBe(5);
    expect(mathsSpeedBonus(starter, 12000)).toBe(2);
    expect(mathsSpeedBonus(starter, 12001)).toBe(0);
    expect(mathsSpeedBonus(master, 9000)).toBe(4);
    expect(mathsSpeedBonus(master, 25000)).toBe(0);
  });
});
