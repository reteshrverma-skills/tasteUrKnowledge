import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { DuelError, stagePlayers } from "@/lib/maths-duel";

/** The players a student can invite at ?stage=, by nickname only; ?q= searches nicknames. */
export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session || session.userType !== "STUDENT") {
    return NextResponse.json({ error: "Only students can play Maths Duel" }, { status: 403 });
  }
  const stage = request.nextUrl.searchParams.get("stage") ?? "";
  const search = request.nextUrl.searchParams.get("q") ?? "";
  try {
    return NextResponse.json({ players: await stagePlayers(session.programme, session.userId, stage, search) });
  } catch (error) {
    if (error instanceof DuelError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Maths Duel players error:", error);
    return NextResponse.json({ error: "Could not load the players" }, { status: 500 });
  }
}
