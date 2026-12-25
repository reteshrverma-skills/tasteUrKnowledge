import { NextRequest, NextResponse } from "next/server";
import { StoryError, setStoryStatus } from "@/lib/story-cloze";
import { adminOrError } from "../../admin-guard";

const STATUSES = ["draft", "approved", "rejected"] as const;

/** Admin: approve, reject ({ reason }) or return a story to draft. Publishing is on /api/admin/publish. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ storyId: string }> }) {
  const admin = await adminOrError();
  if (admin instanceof NextResponse) return admin;
  const { storyId } = await params;
  if (!/^\d{1,18}$/.test(storyId)) return NextResponse.json({ error: "Unknown story" }, { status: 404 });
  const body = await request.json().catch(() => ({}));
  if (!STATUSES.includes(body.status as (typeof STATUSES)[number])) return NextResponse.json({ error: "Unknown status" }, { status: 400 });
  try {
    await setStoryStatus(
      BigInt(storyId),
      admin.programme,
      admin.session.userId,
      body.status,
      typeof body.reason === "string" ? body.reason : null
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof StoryError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Story status error:", error);
    return NextResponse.json({ error: "Could not change the status" }, { status: 500 });
  }
}
