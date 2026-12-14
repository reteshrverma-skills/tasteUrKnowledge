import { NextRequest, NextResponse } from "next/server";
import { StoryError, saveStory } from "@/lib/story-cloze";
import { adminOrError, draftFrom } from "./admin-guard";

/** Admin: create a Story Fill-in as a draft. Returns { id }. */
export async function POST(request: NextRequest) {
  const admin = await adminOrError();
  if (admin instanceof NextResponse) return admin;
  const body = await request.json().catch(() => ({}));
  try {
    const id = await saveStory(null, admin.programme, admin.session.userId, draftFrom(body), body.source === "ai" ? "ai" : "admin");
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    if (error instanceof StoryError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Create story error:", error);
    return NextResponse.json({ error: "Could not save the story" }, { status: 500 });
  }
}
