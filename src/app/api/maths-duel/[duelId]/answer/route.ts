import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { DuelError, answerQuestion } from "@/lib/maths-duel";

/**
 * Answers the open Maths Duel question. Body: { order, option } where option
 * is A-E. Graded against the rebuilt set on the server's clock; says only whether
 * it was right and the points, never the right answer.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ duelId: string }> }) {
  const session = await getSession();
  if (!session || session.userType !== "STUDENT") {
    return NextResponse.json({ error: "Only students can play Maths Duel" }, { status: 403 });
  }
  const { duelId } = await params;
  if (!/^\d{1,18}$/.test(duelId)) return NextResponse.json({ error: "Unknown duel" }, { status: 404 });
  const body = await request.json().catch(() => ({}));
  const order = Number(body.order);
  if (!Number.isInteger(order) || order < 1 || order > 50) {
    return NextResponse.json({ error: "Unknown question" }, { status: 400 });
  }

  try {
    return NextResponse.json(await answerQuestion(BigInt(duelId), session.userId, order, body.option));
  } catch (error) {
    if (error instanceof DuelError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Maths Duel answer error:", error);
    return NextResponse.json({ error: "Could not save the answer" }, { status: 500 });
  }
}
