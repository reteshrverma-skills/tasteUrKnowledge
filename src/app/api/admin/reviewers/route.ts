import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { programmeOf } from "@/lib/programme";
import { setReviewer } from "@/lib/reviewers";

/** Admin: turn a student's Reviewer switch on or off ({ studentId, on }). */
export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.userType !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await request.json().catch(() => ({}));
  const studentId = Number(body.studentId);
  if (!Number.isInteger(studentId) || studentId <= 0 || typeof body.on !== "boolean") {
    return NextResponse.json({ error: "Choose a student" }, { status: 400 });
  }
  try {
    const ok = await setReviewer(programmeOf(session), studentId, body.on);
    if (!ok) return NextResponse.json({ error: "That student was not found" }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Set reviewer error:", error);
    return NextResponse.json({ error: "Could not change the Reviewer switch" }, { status: 500 });
  }
}
