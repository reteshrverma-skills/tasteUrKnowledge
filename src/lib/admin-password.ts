import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { endAllSessions, getSessionOrThrow, hashPassword } from "@/lib/auth";
import { displayName } from "@/lib/english";
import { normaliseProfileName, passwordProblem } from "@/lib/parent";
import type { UserType } from "@/lib/auth";

/**
 * Admin password-reset, shared by the parent and admin reset endpoints.
 *
 * Each endpoint is pinned to a single target role and passes it here, so one
 * endpoint can only ever touch parents and the other only admins - the role is
 * never taken from the request. That keeps the two surfaces separately
 * auditable while the logic lives in one place.
 *
 * The proxy keeps non-admins out of /admin pages, but NOT out of /api/admin,
 * so the admin check here is the real guard on these endpoints.
 */
async function requireAdmin() {
  const session = await getSessionOrThrow();
  if (session.userType !== "ADMIN") throw new Error("Forbidden");
}

/** The accounts of one role an admin may pick from. */
export async function listAccounts(role: UserType) {
  await requireAdmin();
  const rows = await prisma.userProfile.findMany({
    where: { userType: role },
    orderBy: { profileName: "asc" },
    select: {
      id: true,
      profileName: true,
      fName: true,
      mName: true,
      lName: true,
      isActive: true,
    },
  });
  return rows.map((r) => ({
    id: Number(r.id),
    profileName: r.profileName,
    name: displayName(r),
    isActive: r.isActive,
  }));
}

export async function resetAccountPassword(
  request: NextRequest,
  role: UserType
): Promise<NextResponse> {
  try {
    await requireAdmin();

    const body = await request.json();
    const accountId = Number(body.accountId);

    if (!Number.isInteger(accountId)) {
      return NextResponse.json({ error: "Choose an account" }, { status: 400 });
    }

    const problem = passwordProblem(body.password, body.confirmPassword);
    if (problem) {
      return NextResponse.json({ error: problem }, { status: 400 });
    }

    // Pinned to the role this endpoint serves. An id of another role is "not
    // found", so the parent endpoint can never be turned on an admin, or back.
    const account = await prisma.userProfile.findFirst({
      where: { id: accountId, userType: role },
      select: { id: true, profileName: true },
    });

    if (!account) {
      return NextResponse.json(
        { error: `No ${role.toLowerCase()} account with that id` },
        { status: 404 }
      );
    }

    const profilePassword = await hashPassword(body.password);

    await prisma.$transaction([
      prisma.userProfile.update({
        where: { id: account.id },
        data: { profilePassword },
      }),
      // Any outstanding reset link for this account dies with the change.
      prisma.passwordResetToken.updateMany({
        where: { userId: account.id, usedAt: null },
        data: { usedAt: new Date() },
      }),
    ]);

    // The old password's session ends everywhere.
    await endAllSessions(Number(account.id));

    return NextResponse.json(
      { success: true, profileName: account.profileName },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof Error && error.message === "Forbidden") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Account password reset error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * Creates a login of one role (name, login ID, password), for the admin
 * pages that make Product Director and admin accounts. As with password
 * resets, each endpoint pins the role; it is never read from the request.
 * `programme`, when given, is the one the account belongs to.
 */
export async function createAccount(
  request: NextRequest,
  role: Extract<UserType, "ADMIN" | "PRODUCT_DIRECTOR">,
  programme?: string
): Promise<NextResponse> {
  try {
    await requireAdmin();

    const body = await request.json().catch(() => ({}));
    const text = (value: unknown) =>
      typeof value === "string" && value.trim() ? value.trim().slice(0, 100) : null;
    const fName = text(body.fName);
    const lName = text(body.lName);
    if (!fName || !lName) {
      return NextResponse.json(
        { error: "First name and last name are required" },
        { status: 400 }
      );
    }

    const loginId = normaliseProfileName(body.profileName);
    if (!loginId) {
      return NextResponse.json(
        {
          error:
            "Login ID must be 3-30 characters, using letters, numbers, dot, dash or underscore",
        },
        { status: 400 }
      );
    }

    const problem = passwordProblem(body.password, body.confirmPassword);
    if (problem) {
      return NextResponse.json({ error: problem }, { status: 400 });
    }

    const taken = await prisma.userProfile.findUnique({
      where: { profileName: loginId },
      select: { id: true },
    });
    if (taken) {
      return NextResponse.json(
        { error: "That login ID is already taken" },
        { status: 400 }
      );
    }

    const created = await prisma.userProfile.create({
      data: {
        fName,
        lName,
        profileName: loginId,
        profilePassword: await hashPassword(body.password),
        userType: role,
        isActive: true,
        ...(programme ? { programmeCode: programme } : {}),
      },
      select: { profileName: true },
    });

    return NextResponse.json({ profileName: created.profileName }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "Forbidden") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error(`Create ${role} account error:`, error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
