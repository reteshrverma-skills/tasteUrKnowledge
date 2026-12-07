import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { reportSubjectFrom } from "@/lib/reported-questions";
import { deleteUnusedGifs } from "@/lib/gif-cleanup";

/** Admin-only: deletes one subject's GIFs that no question uses any more. */
export async function DELETE(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.userType !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = (await request.json().catch(() => null)) as { subject?: unknown } | null;
  const subject = reportSubjectFrom(body?.subject);
  if (!subject) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  try {
    return NextResponse.json(await deleteUnusedGifs(subject));
  } catch (error) {
    console.error("Error deleting unused GIFs:", error);
    return NextResponse.json({ error: "Could not reach the GIF storage - please try again" }, { status: 500 });
  }
}
