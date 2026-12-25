import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { programmeOf } from "@/lib/programme";
import { reportSubjectFrom } from "@/lib/reported-questions";
import {
  MAX_REJECT_REASON,
  difficultyLevelFrom,
  questionStageFrom,
  setQuestionDifficulty,
  setQuestionStage,
  setQuestionReview,
  type ReviewAction,
} from "@/lib/question-review";

/**
 * Admin-only: approves or rejects (with a reason) a bank question as this
 * admin, or undoes its review (publishing is on /api/admin/publish). Action "difficulty" with level "Easy" |
 * "Medium" | "Hard" | null sets how hard it is instead, and action "stage"
 * with stage "Starter" … "Master" moves it to another stage.
 * Only questions in the admin's own programme can be changed.
 */
export async function PATCH(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.userType !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = (await request.json().catch(() => null)) as {
    subject?: unknown;
    questionId?: unknown;
    action?: unknown;
    reason?: unknown;
    level?: unknown;
    stage?: unknown;
  } | null;

  const subject = reportSubjectFrom(body?.subject);
  const questionId = body?.questionId;
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  if (
    !subject ||
    typeof questionId !== "number" ||
    !Number.isSafeInteger(questionId) ||
    questionId <= 0 ||
    !["approve", "reject", "undo", "difficulty", "stage"].includes(String(body?.action))
  ) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (body?.action === "stage") {
    const stage = questionStageFrom(body.stage);
    if (!stage) return NextResponse.json({ error: "Invalid stage" }, { status: 400 });
    try {
      const count = await setQuestionStage(subject, programmeOf(session), questionId, stage);
      if (count === 0) return NextResponse.json({ error: "Nothing to change - refresh the page" }, { status: 404 });
      return NextResponse.json({ count });
    } catch (error) {
      console.error("Error setting question stage:", error);
      return NextResponse.json({ error: "Could not save that - please try again" }, { status: 500 });
    }
  }
  if (body?.action === "difficulty") {
    const level = body.level === null ? null : difficultyLevelFrom(body.level);
    if (body.level !== null && !level) return NextResponse.json({ error: "Invalid difficulty" }, { status: 400 });
    try {
      const count = await setQuestionDifficulty(subject, programmeOf(session), questionId, level);
      if (count === 0) return NextResponse.json({ error: "Nothing to change - refresh the page" }, { status: 404 });
      return NextResponse.json({ count });
    } catch (error) {
      console.error("Error setting question difficulty:", error);
      return NextResponse.json({ error: "Could not save that - please try again" }, { status: 500 });
    }
  }
  if (body?.action === "reject" && !reason) {
    return NextResponse.json({ error: "Write why it is rejected" }, { status: 400 });
  }
  if (reason.length > MAX_REJECT_REASON) {
    return NextResponse.json({ error: `Keep the reason under ${MAX_REJECT_REASON} characters` }, { status: 400 });
  }
  const action: ReviewAction =
    body?.action === "reject" ? { kind: "reject", reason } : { kind: body?.action === "undo" ? "undo" : "approve" };

  try {
    const count = await setQuestionReview(subject, programmeOf(session), questionId, session.userId, action);
    if (count === 0) {
      return NextResponse.json({ error: "Nothing to change - refresh the page" }, { status: 404 });
    }
    return NextResponse.json({ count });
  } catch (error) {
    console.error("Error reviewing a bank question:", error);
    return NextResponse.json({ error: "Could not save that - please try again" }, { status: 500 });
  }
}
