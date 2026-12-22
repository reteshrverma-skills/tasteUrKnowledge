import { prisma } from "@/lib/prisma";
import { DEFAULT_MIX, MIX_KEYS, type MixKey, type QuestionMix } from "@/lib/question-mix-rules";

/**
 * How many Easy / Medium / Hard questions each kind of question series
 * draws (gsQuestionMix, migration 078), and the draw itself.
 *
 *   practice  one subtopic round in Maths, Verbal or Non-Verbal
 *   mixed     Mixed practice across a whole topic
 *   duel      one Word Duel
 *
 * A round is the three numbers added up. Each level's quota is filled from
 * that level first; any gap is filled from questions with no difficulty set,
 * then from the other levels - so a round is only short when the whole pool is.
 */

export {
  DEFAULT_MIX,
  MIX_KEYS,
  MIX_LABELS,
  MIX_MAX_PER_LEVEL,
  MIX_MAX_TOTAL,
  drawByMix,
  mixProblem,
  mixTotal,
  type MixKey,
  type QuestionMix,
} from "@/lib/question-mix-rules";

// Held in memory: read on almost every round, changed rarely. Saving clears it.
const cache: { value?: Promise<Record<MixKey, QuestionMix>> } = ((
  globalThis as unknown as { __questionMix?: { value?: Promise<Record<MixKey, QuestionMix>> } }
).__questionMix ??= {});

async function loadMixes(): Promise<Record<MixKey, QuestionMix>> {
  const out = { ...DEFAULT_MIX };
  try {
    const rows = await prisma.gsQuestionMix.findMany({ select: { mixKey: true, easy: true, medium: true, hard: true } });
    for (const r of rows) {
      if ((MIX_KEYS as readonly string[]).includes(r.mixKey)) {
        out[r.mixKey as MixKey] = { easy: r.easy, medium: r.medium, hard: r.hard };
      }
    }
  } catch (error) {
    // Before migration 078 runs, fall back to the defaults rather than fail every round.
    console.error("Question mix not readable, using defaults:", error);
  }
  return out;
}

/** Every series' numbers. */
export function questionMixes(): Promise<Record<MixKey, QuestionMix>> {
  cache.value ??= loadMixes().catch((error) => {
    cache.value = undefined;
    throw error;
  });
  return cache.value;
}

export async function questionMix(key: MixKey): Promise<QuestionMix> {
  return (await questionMixes())[key];
}

export async function saveQuestionMix(key: MixKey, m: QuestionMix, adminId: number) {
  await prisma.gsQuestionMix.upsert({
    where: { mixKey: key },
    create: { mixKey: key, ...m, updatedBy: BigInt(adminId) },
    update: { ...m, updatedAt: new Date(), updatedBy: BigInt(adminId) },
  });
  cache.value = undefined;
}
