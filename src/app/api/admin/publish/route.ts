import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { programmeOf } from "@/lib/programme";
import { MAX_RETURN_REASON, publishItem, publishSubjectFrom, returnItem } from "@/lib/publish";

/**
 * Admin-only: { subject: "nvr" | "comp" | "story", id, action: "publish" }
 * publishes an approved item; action "return" with a reason sends an
 * approved or published item back to review. Only the admin's own programme.
 */
export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.userType !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = (await request.json().catch(() => null)) as {
    subject?: unknown;
    id?: unknown;
    action?: unknown;
    reason?: unknown;
  } | null;
  const subject = publishSubjectFrom(body?.subject);
  const id = body?.id;
  const action = body?.action;
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  if (
    !subject ||
    typeof id !== "number" ||
    !Number.isSafeInteger(id) ||
    id <= 0 ||
    (action !== "publish" && action !== "return")
  ) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (action === "return" && !reason) {
    return NextResponse.json({ error: "Write why it is returned" }, { status: 400 });
  }
  if (reason.length > MAX_RETURN_REASON) {
    return NextResponse.json({ error: `Keep the reason under ${MAX_RETURN_REASON} characters` }, { status: 400 });
  }

  try {
    const programme = programmeOf(session);
    const count =
      action === "publish"
        ? await publishItem(subject, programme, id, session.userId)
        : await returnItem(subject, programme, id, session.userId, reason);
    if (count === 0) return NextResponse.json({ error: "Nothing to change - refresh the page" }, { status: 404 });
    return NextResponse.json({ count });
  } catch (error) {
    console.error("Error publishing or returning:", error);
    return NextResponse.json({ error: "Could not save that - please try again" }, { status: 500 });
  }
}
