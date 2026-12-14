import { NextRequest, NextResponse } from "next/server";
import { StoryError, saveStory } from "@/lib/story-cloze";
import { adminOrError, draftFrom } from "../admin-guard";

/** Admin: save changes to a Story Fill-in. It goes back to draft for review. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ storyId: string }> }) {
  const admin = await adminOrError();
  if (admin instanceof NextResponse) return admin;
  const { storyId } = await params;
  if (!/^\d{1,18}$/.test(storyId)) return NextResponse.json({ error: "Unknown story" }, { status: 404 });
  const body = await request.json().catch(() => ({}));
  try {
    const id = await saveStory(BigInt(storyId), admin.programme, admin.session.userId, draftFrom(body), "admin");
    return NextResponse.json({ id });
  } catch (error) {
    if (error instanceof StoryError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Save story error:", error);
    return NextResponse.json({ error: "Could not save the story" }, { status: 500 });
  }
}
