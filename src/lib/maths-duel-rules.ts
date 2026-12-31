import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { DEFAULT_RULES, DEFAULT_VERSION, QUESTION_KINDS, rulesProblem, type MathsDuelRules } from "@/lib/maths-duel-config";

/**
 * Versions of the Maths Duel settings (gsDuelMathsRules, migration 092).
 * Version 1 is in maths-duel-config.ts; each admin save adds the next. A
 * version never changes, so one read is kept in memory for good. Which is the
 * latest is read every time: another server may have saved a new one.
 */

const known = new Map<number, MathsDuelRules>([[DEFAULT_VERSION, DEFAULT_RULES]]);

function checked(version: number, value: unknown): MathsDuelRules {
  const rules = value as MathsDuelRules;
  const problem = rulesProblem(rules);
  // Never fall back to other settings: the two players would see different questions.
  if (problem) throw new Error(`Maths Duel rules version ${version} are not valid: ${problem}`);
  known.set(version, rules);
  return rules;
}

/** The settings new duels use. */
export async function latestRules(): Promise<{ version: number; rules: MathsDuelRules }> {
  try {
    const row = await prisma.gsDuelMathsRules.findFirst({ orderBy: { version: "desc" } });
    if (!row) return { version: DEFAULT_VERSION, rules: DEFAULT_RULES };
    return { version: row.version, rules: known.get(row.version) ?? checked(row.version, row.rules) };
  } catch (error) {
    // Before migration 092 there is only version 1.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") {
      return { version: DEFAULT_VERSION, rules: DEFAULT_RULES };
    }
    throw error;
  }
}

/** The settings a stored duel was made with. */
export async function rulesOf(version: number): Promise<MathsDuelRules> {
  const held = known.get(version);
  if (held) return held;
  const row = await prisma.gsDuelMathsRules.findUnique({ where: { version } });
  if (!row) throw new Error(`Maths Duel rules version ${version} not found`);
  return checked(version, row.rules);
}

/**
 * Saves the settings as the next version. `rules` must have passed
 * rulesProblem. Returns the version, or null when someone else saved since
 * the admin opened the page.
 */
export async function saveRules(rules: MathsDuelRules, baseVersion: number, adminId: number): Promise<number | null> {
  const { version } = await latestRules();
  if (version !== baseVersion) return null;
  // Only the known fields are stored.
  const clean = {
    plan: Object.fromEntries(QUESTION_KINDS.map((k) => [k, rules.plan[k]])),
    stages: rules.stages.map(({ stage, tableMax, squareMax, cubeMax, seconds, bonusWithin }) => ({
      stage,
      tableMax,
      squareMax,
      cubeMax,
      seconds,
      bonusWithin: [...bonusWithin],
    })),
  };
  try {
    await prisma.gsDuelMathsRules.create({ data: { version: version + 1, rules: clean, createdBy: adminId } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return null;
    throw error;
  }
  return version + 1;
}
