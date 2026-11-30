import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { answerGifResponse } from "@/lib/answer-gif";

/**
 * The answer walk-through GIF for one Verbal Reasoning answer-sheet row.
 *
 * Looked up by the tracker row and scoped to the signed-in student. ansGif is
 * either a blob path in Azure (e.g. "grammar11/vr/2251.gif") or, like NVR, a
 * base64 data URI. Either way the browser only ever talks to this site.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ rowId: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { rowId } = await params;
  const id = Number(rowId);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Invalid row" }, { status: 400 });
  }

  const row = await prisma.testTrackerVr.findFirst({
    where: { id: BigInt(id), studentId: BigInt(session.userId) },
    select: { question: { select: { ansGif: true } } },
  });
  return answerGifResponse(row?.question?.ansGif);
}
