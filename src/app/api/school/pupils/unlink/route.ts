import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { endClassroomTurn, guardStatus, idFrom, pupilFor, requireSchoolStaff } from "@/lib/school";

/**
 * School Admin only: unlink a pupil from the school or academy. The pupil
 * moves to their linked parent's account, as a home student - the parent can
 * then edit them and their subscription applies. Nothing is deleted: the
 * pupil keeps their progress, and the school gets the seat back.
 *
 * A pupil with no parent linked cannot be unlinked: no one could manage or
 * sign in to the account afterwards. Link the parent first.
 */
export async function POST(request: NextRequest) {
  try {
    const staff = await requireSchoolStaff(["SCHOOL_ADMIN"]);
    const body = await request.json().catch(() => ({}));

    const studentId = idFrom(body.studentId);
    if (studentId === null || !(await pupilFor(staff, studentId, { includeInactive: true }))) {
      return NextResponse.json({ error: "That pupil is not in your school" }, { status: 404 });
    }

    const details = await prisma.userStudentDetails.findUnique({
      where: { studentId },
      select: { parentId: true },
    });
    if (!details?.parentId) {
      return NextResponse.json(
        { error: "Link this pupil's parent first, so their account has someone to look after it." },
        { status: 400 }
      );
    }

    // A pupil open on a classroom device is signed out of it first.
    const open = await prisma.classroomSession.findMany({
      where: { studentId, endedAt: null },
      select: { id: true },
    });
    for (const turn of open) {
      await endClassroomTurn(Number(turn.id), Number(studentId), "unlinked_from_school");
    }

    await prisma.userProfile.update({ where: { id: studentId }, data: { schoolId: null } });
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    const guard = guardStatus(error);
    if (guard) return NextResponse.json({ error: guard.error }, { status: guard.status });
    console.error("Unlink pupil from school error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
