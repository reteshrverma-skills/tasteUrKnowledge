import { NextRequest, NextResponse } from "next/server";
import { getSession, isReviewer } from "@/lib/auth";
import { programmeOf } from "@/lib/programme";
import { allowedLevels } from "@/lib/student";
import { StoryError, checkStory } from "@/lib/story-cloze";

/**
 * Student: mark a go at a Story Cloze. Body: { placed: { "1": "dusty", ... },
 * attemptId? }. Without attemptId it is the first check; with it, the retry.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ storyId: string }> }) {
  const session = await getSession();
  if (!session || session.userType !== "STUDENT") {
    return NextResponse.json({ error: "Only students can check a story" }, { status: 403 });
  }
  const { storyId } = await params;
  if (!/^\d{1,18}$/.test(storyId)) return NextResponse.json({ error: "Unknown story" }, { status: 404 });
  const body = await request.json().catch(() => ({}));
  const placed = body.placed && typeof body.placed === "object" ? (body.placed as Record<string, unknown>) : {};
  const attemptId = /^\d{1,18}$/.test(String(body.attemptId ?? "")) ? BigInt(body.attemptId) : null;

  try {
    const result = await checkStory(
      BigInt(storyId),
      programmeOf(session),
      await allowedLevels(session),
      session.userId,
      attemptId,
      placed,
      await isReviewer(session)
    );
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof StoryError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Check story error:", error);
    return NextResponse.json({ error: "Could not check the story" }, { status: 500 });
  }
}
