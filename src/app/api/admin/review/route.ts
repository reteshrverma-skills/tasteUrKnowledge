import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { programmeOf } from "@/lib/programme";
import { reportSubjectFrom } from "@/lib/reported-questions";
import { setQuestionReviewed } from "@/lib/question-review";

/**
 * Admin-only: marks a bank question reviewed by this admin, or undoes it.
 * Only questions in the admin's own programme can be changed.
 */
export async function PATCH(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.userType !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = (await request.json().catch(() => null)) as {
    subject?: unknown;
    questionId?: unknown;
    reviewed?: unknown;
  } | null;

  const subject = reportSubjectFrom(body?.subject);
  const questionId = body?.questionId;
  const reviewed = body?.reviewed;
  if (
    !subject ||
    typeof questionId !== "number" ||
    !Number.isSafeInteger(questionId) ||
    questionId <= 0 ||
    typeof reviewed !== "boolean"
  ) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  try {
    const count = await setQuestionReviewed(subject, programmeOf(session), questionId, session.userId, reviewed);
    if (count === 0) {
      return NextResponse.json({ error: "Nothing to change - refresh the page" }, { status: 404 });
    }
    return NextResponse.json({ count });
  } catch (error) {
    console.error("Error reviewing a bank question:", error);
    return NextResponse.json({ error: "Could not save that - please try again" }, { status: 500 });
  }
}
