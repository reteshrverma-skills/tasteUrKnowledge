import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { canonicalLevel } from "@/lib/student";
import { storyTitles } from "@/lib/story-cloze";
import { StoryGenerationError, generateStory } from "@/lib/story-cloze-generator";
import { adminOrError } from "../admin-guard";

/**
 * Admin: draft a Story Fill-in with Claude. Saves nothing - the draft fills
 * the editor, and the admin saves it (as a draft) after reviewing it.
 */
export async function POST(request: NextRequest) {
  const admin = await adminOrError();
  if (admin instanceof NextResponse) return admin;
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: "AI generation is not set up: ANTHROPIC_API_KEY is missing" }, { status: 503 });
  }
  const body = await request.json().catch(() => ({}));
  const stage = canonicalLevel(body.stage);
  if (!stage) return NextResponse.json({ error: "Choose a stage" }, { status: 400 });
  const instructions = typeof body.instructions === "string" ? body.instructions.slice(0, 1000) : null;

  try {
    const draft = await generateStory({
      stage,
      instructions,
      avoidTitles: await storyTitles(admin.programme, stage),
    });
    return NextResponse.json(draft);
  } catch (error) {
    console.error("Generate story error:", error);
    const message =
      error instanceof StoryGenerationError
        ? error.message
        : error instanceof Anthropic.RateLimitError
        ? "Claude is busy right now. Wait a minute and try again."
        : error instanceof Anthropic.AuthenticationError
        ? "The Anthropic API key was rejected. Check ANTHROPIC_API_KEY."
        : "Generation failed. Please try again.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
