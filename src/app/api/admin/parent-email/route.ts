import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { sendSupportEmail } from "@/lib/email";
import { MAX_NOTE_LENGTH, progressEmailBody, progressEmailSubject, progressReport } from "@/lib/progress-email";

/**
 * Admin-only: emails a student's parent the child's practice time per subject
 * and open focus topics. The parent's address is looked up here.
 */
export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.userType !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = (await request.json().catch(() => null)) as { studentId?: unknown; note?: unknown } | null;
  const studentId = body?.studentId;
  const note = typeof body?.note === "string" ? body.note.trim() : "";
  if (typeof studentId !== "number" || !Number.isSafeInteger(studentId) || studentId <= 0) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (note.length > MAX_NOTE_LENGTH) {
    return NextResponse.json({ error: `Keep the note under ${MAX_NOTE_LENGTH} characters` }, { status: 400 });
  }

  try {
    const report = await progressReport(studentId);
    if (!report) return NextResponse.json({ error: "Student not found - refresh the page" }, { status: 404 });
    if (!report.parent) return NextResponse.json({ error: "This student has no parent email" }, { status: 400 });

    const sent = await sendSupportEmail(
      report.parent.email,
      progressEmailSubject(report.child),
      progressEmailBody(report.parent.greeting, report, note)
    );
    if (!sent) return NextResponse.json({ error: "The email was not sent - please try again" }, { status: 502 });
    return NextResponse.json({ sentTo: report.parent.email });
  } catch (error) {
    console.error("Error emailing a parent a progress update:", error);
    return NextResponse.json({ error: "The email was not sent - please try again" }, { status: 500 });
  }
}
