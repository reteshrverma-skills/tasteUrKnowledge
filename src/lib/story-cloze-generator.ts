import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { DEFAULT_COPYRIGHT_GUIDANCE } from "@/lib/comp-generator";
import { fromMarkup, sameWord, type StoryDraft } from "@/lib/story-cloze-rules";

/**
 * Drafts a Story Fill-in with Claude for an admin to review: a short story
 * with its answers in [[double brackets]], a reason for each answer and some
 * extra words that fit no blank. Nothing is saved here - the draft fills the
 * admin editor, and saving goes through the same route as a typed story.
 */

const MODEL = "claude-opus-5-5";

export const GENERATED_BLANKS = 5;
export const GENERATED_DISTRACTORS = 3;

export class StoryGenerationError extends Error {}

/** What each stage asks of the reader and of the missing words. */
const STAGE_SPEC: Record<string, { words: string; vocab: string }> = {
  Starter: { words: "120-170", vocab: "everyday adjectives, verbs and feelings a young reader knows (e.g. dusty, excited, tiny)" },
  Explorer: { words: "150-200", vocab: "slightly richer describing and feeling words (e.g. curious, ancient, cautiously)" },
  Navigator: { words: "180-240", vocab: "precise vocabulary where context decides the word (e.g. astonished, reluctant, glistening)" },
  Challenger: { words: "200-260", vocab: "ambitious vocabulary with close alternatives that only one context fits (e.g. apprehensive, ornate)" },
  Master: { words: "220-300", vocab: "advanced 11+ vocabulary, including subtle shades of meaning (e.g. tentatively, resplendent, wary)" },
};

const schema = {
  type: "object",
  additionalProperties: false,
  required: ["title", "story", "explanations", "distractors"],
  properties: {
    title: { type: "string" },
    story: {
      type: "string",
      description: `The story with exactly ${GENERATED_BLANKS} answers written in double square brackets, e.g. "a [[dusty]] wooden box".`,
    },
    explanations: {
      type: "array",
      description: "One short sentence per bracketed answer, in story order, saying why that word fits.",
      items: { type: "string" },
    },
    distractors: {
      type: "array",
      description: `${GENERATED_DISTRACTORS} extra words of the same kind that fit none of the blanks.`,
      items: { type: "string" },
    },
  },
};

let client: Anthropic | null = null;

export async function generateStory({
  stage,
  instructions,
  avoidTitles = [],
}: {
  stage: string;
  instructions?: string | null;
  avoidTitles?: string[];
}): Promise<StoryDraft> {
  const spec = STAGE_SPEC[stage];
  if (!spec) throw new StoryGenerationError("Choose a stage");
  client ??= new Anthropic();

  const system = `You write short "fill in the blanks" vocabulary stories for UK primary school children preparing for 11+ style English tests.

Write an original, child-safe story in British English with a short title. Remove exactly ${GENERATED_BLANKS} single words and mark each one with double square brackets in the story, e.g. "they found a [[dusty]] wooden box". Spread the blanks through the story. Each removed word must be different, and the sentence around it must make it clearly the best choice from the whole word bank - so a child who understands the story can place every word.

Also give ${GENERATED_DISTRACTORS} extra words of the same kind (same parts of speech as the answers) that are plausible but fit none of the blanks once the story is read carefully. They must not be synonyms that would also fit a blank.

${DEFAULT_COPYRIGHT_GUIDANCE}`;

  const request = instructions?.trim()
    ? `\nThe admin's request (follow it where it fits the rules):\n<admin_request>\n${instructions.trim()}\n</admin_request>\n`
    : "";
  const avoid = avoidTitles.length
    ? `\nTitles already used at this stage - choose a different title and subject: ${avoidTitles.slice(0, 100).join("; ")}`
    : "";

  const prompt = `Stage "${stage}". Story length: ${spec.words} words. Missing words: ${spec.vocab}.${request}${avoid}`;

  const message = await client.messages.create({
    model: MODEL,
    max_tokens: 4000,
    output_config: { format: { type: "json_schema", schema } },
    system,
    messages: [{ role: "user", content: prompt }],
  });

  if (message.stop_reason === "refusal") {
    throw new StoryGenerationError("Claude declined to write this story. Try a different theme.");
  }
  const text = message.content.map((b) => (b.type === "text" ? b.text : "")).join("");

  let raw: { title: string; story: string; explanations: string[]; distractors: string[] };
  try {
    raw = z
      .object({
        title: z.string().trim().min(1),
        story: z.string().trim().min(1),
        explanations: z.array(z.string()),
        distractors: z.array(z.string().trim().min(1)),
      })
      .parse(JSON.parse(text));
  } catch {
    throw new StoryGenerationError("Claude's answer could not be read as a story. Try again.");
  }

  const { answers } = fromMarkup(raw.story);
  if (answers.length !== GENERATED_BLANKS) {
    throw new StoryGenerationError(`Claude marked ${answers.length} blanks instead of ${GENERATED_BLANKS}. Try again.`);
  }
  return {
    title: raw.title,
    stage,
    markup: raw.story,
    explanations: answers.map((_, i) => raw.explanations[i]?.trim() ?? ""),
    // An extra word that repeats an answer would make two right choices.
    distractors: raw.distractors.filter((d) => !answers.some((a) => sameWord(a, d))).slice(0, GENERATED_DISTRACTORS),
  };
}
