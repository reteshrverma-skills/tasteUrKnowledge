import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { MIX_KEYS, mixProblem, saveQuestionMix, type MixKey } from "@/lib/question-mix";

/** Admin: save one series' Easy / Medium / Hard numbers ({ key, easy, medium, hard }). */
export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.userType !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await request.json().catch(() => ({}));
  if (!(MIX_KEYS as readonly string[]).includes(body.key)) {
    return NextResponse.json({ error: "Unknown series" }, { status: 400 });
  }
  const mix = { easy: Number(body.easy), medium: Number(body.medium), hard: Number(body.hard) };
  const problem = mixProblem(mix);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });

  try {
    await saveQuestionMix(body.key as MixKey, mix, session.userId);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Save question mix error:", error);
    return NextResponse.json({ error: "Could not save the numbers" }, { status: 500 });
  }
}
