import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionOrThrow } from "@/lib/auth";
import { asAdmin } from "@/lib/status-tracker";
import { DIFFICULTY_ORDER, canonicalLevel } from "@/lib/student";

const compInclude = {
  questions: { orderBy: { id: "asc" } },
} as const;

/** The admin's id, or null when this is not an admin. */
async function requireAdmin(): Promise<number | null> {
  const session = await getSessionOrThrow();
  return session.userType === "ADMIN" ? session.userId : null;
}

/** Returns the comprehension id, or null when the segment is not a number. */
function parseCompId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) ? id : null;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ compId: string }> }
) {
  try {
    if ((await requireAdmin()) === null) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { compId } = await params;
    const id = parseCompId(compId);
    if (id === null) {
      return NextResponse.json(
        { error: "Comprehension not found" },
        { status: 404 }
      );
    }

    const comp = await prisma.gsEnglishComp.findUnique({
      where: { id },
      include: compInclude,
    });

    if (!comp) {
      return NextResponse.json(
        { error: "Comprehension not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(comp);
  } catch (error) {
    console.error("Error loading comprehension:", error);
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

/** Updates the title, story and/or difficulty. */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ compId: string }> }
) {
  try {
    const adminId = await requireAdmin();
    if (adminId === null) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { compId } = await params;
    const id = parseCompId(compId);
    if (id === null) {
      return NextResponse.json(
        { error: "Comprehension not found" },
        { status: 404 }
      );
    }

    const existing = await prisma.gsEnglishComp.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Comprehension not found" },
        { status: 404 }
      );
    }

    const body = await request.json();
    const { title, story, stage, approved } = body as {
      title?: string;
      story?: string;
      stage?: string;
      /**
       * true approves the passage; false sends it back to draft. Publishing
       * is on /api/admin/publish, and a published passage is changed back
       * only by Return there.
       */
      approved?: boolean;
    };

    if (typeof approved === "boolean" && existing.status === "P") {
      return NextResponse.json(
        { error: "This passage is published. Return it from the Publish page first." },
        { status: 409 }
      );
    }

    const level =
      stage === undefined || !stage.trim()
        ? stage
        : canonicalLevel(stage);
    if (level === null) {
      return NextResponse.json(
        { error: `Difficulty must be one of ${DIFFICULTY_ORDER.join(", ")}` },
        { status: 400 }
      );
    }

    if (title !== undefined && !title.trim()) {
      return NextResponse.json(
        { error: "Comprehension title cannot be empty" },
        { status: 400 }
      );
    }
    if (story !== undefined && !story.trim()) {
      return NextResponse.json(
        { error: "Comprehension story cannot be empty" },
        { status: 400 }
      );
    }

    if (title !== undefined) {
      const duplicate = await prisma.gsEnglishComp.findFirst({
        where: {
          id: { not: id },
          yearName: existing.yearName,
          subjectName: existing.subjectName,
          label: { equals: title.trim(), mode: "insensitive" },
        },
        select: { id: true },
      });
      if (duplicate) {
        return NextResponse.json(
          {
            error:
              "A comprehension with this title already exists for this year",
          },
          { status: 409 }
        );
      }
    }

    // asAdmin names the admin for the status tracker (migration 083).
    const comp = await asAdmin(adminId, prisma.gsEnglishComp.update({
      where: { id },
      data: {
        ...(title !== undefined ? { label: title.trim() } : {}),
        ...(story !== undefined ? { compStory: story.trim() } : {}),
        ...(level !== undefined ? { stage: level || null } : {}),
        // The flags are kept in step with the status (migration 085).
        ...(typeof approved === "boolean"
          ? {
              status: approved ? "A" : "N",
              statusReason: null,
              approvedByAdmin: approved,
              approvedByAdminDate: approved ? new Date() : null,
              publishedByAdmin: false,
              publishedByAdminDate: null,
            }
          : {}),
      },
      include: compInclude,
    }));

    return NextResponse.json(comp);
  } catch (error) {
    console.error("Error updating comprehension:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/** Deletes the comprehension; its questions cascade away. */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ compId: string }> }
) {
  try {
    if ((await requireAdmin()) === null) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { compId } = await params;
    const id = parseCompId(compId);
    if (id === null) {
      return NextResponse.json(
        { error: "Comprehension not found" },
        { status: 404 }
      );
    }

    const existing = await prisma.gsEnglishComp.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Comprehension not found" },
        { status: 404 }
      );
    }

    await prisma.gsEnglishComp.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting comprehension:", error);
    return NextResponse.json(
      { error: "Failed to delete comprehension" },
      { status: 500 }
    );
  }
}
