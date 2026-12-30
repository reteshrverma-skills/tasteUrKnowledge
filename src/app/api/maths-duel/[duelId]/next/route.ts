import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { DuelError, nextQuestion } from "@/lib/maths-duel";

/**
 * The student's current Maths Duel question, timed from when it is first
 * served. POST, not GET: serving a question starts its clock.
 */
export async function POST(_request: NextRequest, { params }: { params: Promise<{ duelId: string }> }) {
  const session = await getSession();
  if (!session || session.userType !== "STUDENT") {
    return NextResponse.json({ error: "Only students can play Maths Duel" }, { status: 403 });
  }
  const { duelId } = await params;
  if (!/^\d{1,18}$/.test(duelId)) return NextResponse.json({ error: "Unknown duel" }, { status: 404 });

  try {
    return NextResponse.json(await nextQuestion(BigInt(duelId), session.userId));
  } catch (error) {
    if (error instanceof DuelError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Maths Duel next error:", error);
    return NextResponse.json({ error: "Could not load the question" }, { status: 500 });
  }
}
