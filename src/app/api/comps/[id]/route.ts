import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionOrThrow, isReviewer } from "@/lib/auth";
import { questionPublicSelect, randomCompQuestionIds } from "@/lib/english";
import { allowedLevels, canAccessLevel } from "@/lib/student";

/**
 * One comprehension and a random round of questions from it.
 *
 * A comprehension holds a bank of around fifty questions; a round asks nine of
 * them, drawn fresh each time so the same passage stays worth repeating. The
 * questions are selected without `ansChoice`, so the answer key never reaches
 * the browser.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionOrThrow();

    const { id } = await params;
    const compId = Number(id);

    if (!Number.isInteger(compId)) {
      return NextResponse.json(
        { error: "Comprehension not found" },
        { status: 404 }
      );
    }

    const comp = await prisma.gsEnglishComp.findUnique({
      where: { id: compId },
      select: {
        id: true,
        label: true,
        compStory: true,
        yearName: true,
        subjectName: true,
        stage: true,
        approvedByAdmin: true,
        programmeCode: true,
      },
    });

    // Unapproved passages are hidden from students; admins can still open
    // them to check one before approving it.
    // Hidden from students until approved, and only ever shown inside the
    // student's own programme. Admins can open any passage to check it.
    // A Reviewer may open passages still waiting for approval, in their own programme.
    const isAdmin = session.userType === "ADMIN";
    const reviewer = await isReviewer(session);
    if (
      !comp ||
      (!isAdmin &&
        ((!comp.approvedByAdmin && !reviewer) || comp.programmeCode !== session.programme))
    ) {
      return NextResponse.json(
        { error: "Comprehension not found" },
        { status: 404 }
      );
    }

    // A locked difficulty must not be reachable by guessing the id either.
    if (!canAccessLevel(await allowedLevels(session), comp.stage)) {
      return NextResponse.json(
        { error: "Comprehension not found" },
        { status: 404 }
      );
    }

    // Drawn only once the comprehension is known to be open to this student,
    // so a locked passage never costs a query.
    // `?type=` narrows the round to one question type, for a focus topic.
    const questionType = request.nextUrl.searchParams.get("type");
    const ids = await randomCompQuestionIds(
      Number(comp.id),
      undefined,
      questionType
    );

    const questions = await prisma.gsEnglishQuestion.findMany({
      where: { id: { in: ids } },
      select: questionPublicSelect,
      // gsQuestionsEnglish has no explicit order column; ids ascend in the
      // sequence the questions were added, which follows the passage.
      orderBy: { id: "asc" },
    });

    // The approval flag is admin business; undefined drops it from the JSON.
    return NextResponse.json(
      { ...comp, approvedByAdmin: undefined, questions },
      { status: 200 }
    );
  } catch (error) {
    console.error("Get comprehension error:", error);
    // Only a genuine auth failure is reported as one. Returning 401 for every
    // error made a schema mismatch look like an expired session, which sends
    // you hunting through the login code for a bug that is not there.
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
