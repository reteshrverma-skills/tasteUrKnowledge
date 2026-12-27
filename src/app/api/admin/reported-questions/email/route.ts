import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { sendSupportEmail } from "@/lib/email";
import { programmeOf } from "@/lib/programme";
import {
  MAX_RESPONSE_LENGTH,
  reportEmailBody,
  reportEmailQuestion,
  reportEmailSubject,
  reportForEmail,
} from "@/lib/report-email";
import { reportSubjectFrom } from "@/lib/reported-questions";

/**
 * Admin-only: emails the admin's response about one report to the parent of
 * the student who made it. The address is looked up here from the report.
 */
export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.userType !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = (await request.json().catch(() => null)) as {
    subject?: unknown;
    rowId?: unknown;
    message?: unknown;
  } | null;

  const subject = reportSubjectFrom(body?.subject);
  const rowId = body?.rowId;
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!subject || typeof rowId !== "number" || !Number.isSafeInteger(rowId) || rowId <= 0) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (!message) return NextResponse.json({ error: "Write a response first" }, { status: 400 });
  if (message.length > MAX_RESPONSE_LENGTH) {
    return NextResponse.json({ error: `Keep it under ${MAX_RESPONSE_LENGTH} characters` }, { status: 400 });
  }

  try {
    const report = await reportForEmail(subject, programmeOf(session), rowId);
    if (!report) {
      return NextResponse.json({ error: "Report not found - refresh the page" }, { status: 404 });
    }
    if (!report.parent) {
      return NextResponse.json({ error: "This student has no parent email" }, { status: 400 });
    }
    const sent = await sendSupportEmail(
      report.parent.email,
      reportEmailSubject(subject, report.question.id),
      reportEmailBody(
        report.parent.greeting,
        report.child,
        message,
        reportEmailQuestion(subject, report.question, report.chosen)
      )
    );
    if (!sent) {
      return NextResponse.json({ error: "The email was not sent - please try again" }, { status: 502 });
    }
    return NextResponse.json({ sentTo: report.parent.email });
  } catch (error) {
    console.error("Error emailing a parent about a report:", error);
    return NextResponse.json({ error: "The email was not sent - please try again" }, { status: 500 });
  }
}
