import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionOrThrow, hashPassword } from "@/lib/auth";
import { normaliseProfileName, passcodeProblem, passwordProblem } from "@/lib/parent";
import { defaultEntitlementsForYear } from "@/lib/student";
import { validCountryCode } from "@/lib/countries";
import { DEFAULT_PROGRAMME, validProgrammeCode } from "@/lib/programme";
import { NICKNAME_HINT, NICKNAME_TAKEN, isNicknameClash, nicknameTaken, normaliseNickname } from "@/lib/nickname";

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/**
 * A parent creating a child.
 *
 * The child gets a STUDENT profile of their own - they log in and practise as
 * themselves - and a userStudentDetails row carrying parentId, which is what
 * makes them appear on this parent's Children Profile and nobody else's.
 *
 * Starter is unlocked on creation. Without at least one level a new child sees
 * an empty dashboard in every subject, which reads as the app being broken;
 * the levels above it stay locked.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getSessionOrThrow();
    if (session.userType !== "PARENT") {
      return NextResponse.json({ error: "Not allowed" }, { status: 403 });
    }

    const body = await request.json();
    const fName = text(body.fName);
    const lName = text(body.lName);

    if (!fName || !lName) {
      return NextResponse.json(
        { error: "First name and last name are required" },
        { status: 400 }
      );
    }

    const nickName = normaliseNickname(body.nickName);
    if (nickName === null) {
      return NextResponse.json({ error: `Nickname: ${NICKNAME_HINT}` }, { status: 400 });
    }
    if (nickName && (await nicknameTaken(nickName))) {
      return NextResponse.json({ error: NICKNAME_TAKEN }, { status: 400 });
    }

    const loginId = normaliseProfileName(body.profileName);
    if (!loginId) {
      return NextResponse.json(
        {
          error:
            "Login id must be 3-30 characters, using letters, numbers, dot, dash or underscore",
        },
        { status: 400 }
      );
    }

    const problem = passwordProblem(body.password, body.confirmPassword);
    if (problem) {
      return NextResponse.json({ error: problem }, { status: 400 });
    }

    // Optional 6-digit Pin, checked the same way as setting it later.
    const wantsPasscode =
      (typeof body.passcode === "string" && body.passcode !== "") ||
      (typeof body.confirmPasscode === "string" && body.confirmPasscode !== "");
    if (wantsPasscode) {
      const pinProblem = passcodeProblem(body.passcode, body.confirmPasscode);
      if (pinProblem) {
        return NextResponse.json({ error: pinProblem }, { status: 400 });
      }
    }

    const studentYear = text(body.studentYear);
    if (!studentYear) {
      return NextResponse.json(
        { error: "Please choose a school year" },
        { status: 400 }
      );
    }

    // A country from the country table; the form starts on the parent's own.
    const countryCode = await validCountryCode(body.countryCode);
    if (!countryCode) {
      return NextResponse.json(
        { error: "Please choose a country" },
        { status: 400 }
      );
    }

    // Grammar School, GCSE or A-Level. The form leaves it out while only one
    // programme is offered, so a missing value means the default one.
    const programmeCode = await validProgrammeCode(
      body.programmeCode ?? DEFAULT_PROGRAMME
    );
    if (!programmeCode) {
      return NextResponse.json(
        { error: "Please choose a programme" },
        { status: 400 }
      );
    }

    const year = await prisma.year.findUnique({
      where: { id: studentYear },
      select: { id: true, name: true },
    });
    if (!year) {
      return NextResponse.json(
        { error: "That school year does not exist" },
        { status: 400 }
      );
    }

    const taken = await prisma.userProfile.findUnique({
      where: { profileName: loginId },
      select: { id: true },
    });
    if (taken) {
      return NextResponse.json(
        { error: "That login id is already taken" },
        { status: 400 }
      );
    }

    const profilePassword = await hashPassword(body.password);

    const child = await prisma.userProfile.create({
      data: {
        fName,
        mName: text(body.mName),
        lName,
        nickName: nickName || null,
        profileName: loginId,
        profilePassword,
        ...(wantsPasscode ? { profilePasscode: await hashPassword(body.passcode) } : {}),
        userType: "STUDENT",
        isActive: true,
        countryCode,
        programmeCode,
        studentDetails: {
          create: {
            parentId: session.userId,
            studentYear: year.id,
            // Levels scale with the school year; harder rungs open as the
            // child moves up, so the parent need not grant them by hand.
            ...defaultEntitlementsForYear(year.name),
          },
        },
      },
      select: { id: true, profileName: true },
    });

    return NextResponse.json({ success: true, child }, { status: 201 });
  } catch (error) {
    if (isNicknameClash(error)) {
      return NextResponse.json({ error: NICKNAME_TAKEN }, { status: 400 });
    }
    console.error("Create child profile error:", error);
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
