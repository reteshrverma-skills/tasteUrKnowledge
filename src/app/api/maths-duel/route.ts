import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import {
  DuelError,
  challengePlayer,
  joinDuelByCode,
  normaliseCode,
  playRandomDuel,
  rematch,
  releaseDuel,
  startFriendDuel,
} from "@/lib/maths-duel";

/**
 * Starts or joins a Maths Duel. Students only. Body, one of:
 *   { mode: "friend", stage }   - a new duel to share by its code
 *   { mode: "challenge", stage, opponentId } - duel the player picked
 *   { mode: "random", stage }   - join a waiting random duel, or start one
 *   { mode: "join", code }      - join a friend's duel
 *   { mode: "rematch", duelId } - a new duel with the same opponent
 *   { mode: "release", duelId } - give up a duel not started yet
 * Returns { id } of the duel to open.
 */
export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session || session.userType !== "STUDENT") {
    return NextResponse.json({ error: "Only students can play Maths Duel" }, { status: 403 });
  }
  const body = await request.json().catch(() => ({}));
  const stage = typeof body.stage === "string" ? body.stage : "";

  try {
    let id: bigint;
    if (body.mode === "friend") id = await startFriendDuel(session.userId, session.programme, stage);
    else if (body.mode === "challenge" && Number.isSafeInteger(body.opponentId) && body.opponentId > 0) {
      id = await challengePlayer(session.userId, session.programme, stage, body.opponentId);
    } else if (body.mode === "random") id = await playRandomDuel(session.userId, session.programme, stage);
    else if (body.mode === "join") {
      const code = normaliseCode(body.code);
      if (!code) return NextResponse.json({ error: "A code is 6 letters and numbers" }, { status: 400 });
      id = await joinDuelByCode(session.userId, session.programme, code);
    } else if (body.mode === "release" && /^\d{1,18}$/.test(String(body.duelId))) {
      await releaseDuel(session.userId, BigInt(body.duelId));
      return NextResponse.json({ success: true });
    } else if (body.mode === "rematch" && /^\d{1,18}$/.test(String(body.duelId))) {
      id = await rematch(session.userId, session.programme, BigInt(body.duelId));
    } else {
      return NextResponse.json({ error: "Unknown request" }, { status: 400 });
    }
    return NextResponse.json({ id: Number(id) });
  } catch (error) {
    if (error instanceof DuelError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Maths Duel start error:", error);
    return NextResponse.json({ error: "Could not start the duel" }, { status: 500 });
  }
}
