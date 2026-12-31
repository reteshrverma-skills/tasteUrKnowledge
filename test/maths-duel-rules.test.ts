import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { DEFAULT_RULES, MATHS_DUEL_STAGES, rulesProblem, type MathsDuelRules, type MathsDuelStage } from "@/lib/maths-duel-config";
import { buildMathsDuel } from "@/lib/maths-duel-questions";

const withStage = (change: object): MathsDuelRules => ({
  ...DEFAULT_RULES,
  stages: DEFAULT_RULES.stages.map((s, i) => (i === 0 ? ({ ...s, ...change } as MathsDuelStage) : s)),
});
const withPlan = (change: object): MathsDuelRules => ({ ...DEFAULT_RULES, plan: { ...DEFAULT_RULES.plan, ...change } });

describe("Maths Duel rules", () => {
  // Recorded before the settings became editable. If this fails, duels already
  // in the database would show different questions: undo the change.
  it("version 1 still turns old seeds into the same questions", () => {
    const hashes = Object.fromEntries(
      MATHS_DUEL_STAGES.map((stage) => {
        const hash = createHash("sha256");
        for (let i = 1; i <= 200; i++) hash.update(JSON.stringify(buildMathsDuel(BigInt(i * 7919), stage)));
        return [stage.stage, hash.digest("hex").slice(0, 16)];
      })
    );
    expect(hashes).toEqual({
      Starter: "6fb8335e06f74645",
      Explorer: "140ee56320522e09",
      Navigator: "064169e77019efcd",
      Challenger: "6a6e33647b5378c8",
      Master: "86e6fad0b064e3c3",
    });
  });

  it("does not depend on the key order of a stored plan", () => {
    const { multiply, divide, square, cube, squareRoot } = DEFAULT_RULES.plan;
    const stage = MATHS_DUEL_STAGES[2];
    expect(buildMathsDuel(42, stage, { squareRoot, cube, square, divide, multiply })).toEqual(buildMathsDuel(42, stage));
  });

  it("follows a changed plan", () => {
    const duel = buildMathsDuel(7, MATHS_DUEL_STAGES[0], { multiply: 1, divide: 0, square: 3, cube: 0, squareRoot: 2 });
    expect(duel.map((q) => q.kind).sort()).toEqual(["multiply", "square", "square", "square", "squareRoot", "squareRoot"]);
  });

  it("accepts the original settings and refuses bad ones", () => {
    expect(rulesProblem(DEFAULT_RULES)).toBeNull();
    expect(rulesProblem({} as MathsDuelRules)).toMatch(/Each kind/);
    expect(rulesProblem(withPlan({ cube: -1 }))).toMatch(/Each kind/);
    expect(rulesProblem(withPlan({ multiply: 10, divide: 10 }))).toMatch(/1 to 20 questions/);
    expect(rulesProblem(withPlan({ multiply: 0, divide: 0, square: 0, cube: 0, squareRoot: 0 }))).toMatch(/1 to 20 questions/);
    expect(rulesProblem(withPlan({ cube: 3 }))).toMatch(/fewer cubes/);
    expect(rulesProblem({ ...DEFAULT_RULES, stages: DEFAULT_RULES.stages.slice(1) })).toMatch(/Every stage/);
    expect(rulesProblem(withStage({ tableMax: NaN }))).toMatch(/Starter: highest times table/);
    expect(rulesProblem(withStage({ seconds: "20" }))).toMatch(/time must be/);
    expect(rulesProblem(withStage({ bonusWithin: [3, 3, 9, 12] }))).toMatch(/bonus times/);
    expect(rulesProblem(withStage({ bonusWithin: [3, 6, 9, 21] }))).toMatch(/bonus times/);
  });
});
