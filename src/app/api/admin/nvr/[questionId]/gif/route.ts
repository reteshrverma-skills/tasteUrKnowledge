import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { programmeOf } from "@/lib/programme";
import { answerGifResponse } from "@/lib/answer-gif";

/**
 * Admin-only: the answer walk-through GIF for one Non-Verbal question in the
 * admin's own programme, served as an image.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ questionId: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.userType !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { questionId } = await params;
  const id = Number(questionId);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Invalid question ID" }, { status: 400 });
  }

  const q = await prisma.gsNvrQuestion.findFirst({
    where: { id, programmeCode: programmeOf(session) },
    select: { ansGif: true },
  });
  return answerGifResponse(q?.ansGif, "private, no-cache");
}
