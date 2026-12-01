import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { deleteChild, parseDeleteMode } from "@/lib/child-delete";

/**
 * Admin-only: delete any student's profile, either completely ("full") or
 * keeping their test history ("keep-tests") - see deleteChild. The body must
 * repeat the student's login id, the same check the page asks for.
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ studentId: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.userType !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { studentId: raw } = await params;
  const studentId = Number(raw);
  if (!Number.isSafeInteger(studentId) || studentId <= 0) {
    return NextResponse.json({ error: "Invalid student" }, { status: 400 });
  }

  const body = (await request.json().catch(() => ({}))) as { mode?: unknown; confirm?: unknown };
  const mode = parseDeleteMode(body.mode);
  if (!mode) return NextResponse.json({ error: "Choose how to delete the profile" }, { status: 400 });

  // Students only: this must never remove a parent, teacher or admin.
  const student = await prisma.userProfile.findFirst({
    where: { id: studentId, userType: "STUDENT" },
    select: { profileName: true },
  });
  if (!student) return NextResponse.json({ error: "Student not found" }, { status: 404 });

  const confirm = typeof body.confirm === "string" ? body.confirm.trim().toLowerCase() : "";
  if (confirm !== student.profileName.toLowerCase()) {
    return NextResponse.json({ error: "Type the student's login id exactly to confirm" }, { status: 400 });
  }

  try {
    await deleteChild(studentId, mode);
    console.info(`Admin ${session.userId} deleted student ${studentId} (${student.profileName}), mode ${mode}`);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Admin delete student error:", error);
    return NextResponse.json({ error: "Could not delete the profile. Nothing was removed." }, { status: 500 });
  }
}
