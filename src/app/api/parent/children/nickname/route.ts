import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { ownsManagedChild } from "@/lib/parent";
import { NICKNAME_HINT, nicknameTaken, normaliseNickname } from "@/lib/nickname";

/**
 * Parent-only: is this nickname free? ?name=... and, when editing, ?child=id
 * (that child's own nickname counts as free). Answers { ok, message }.
 */
export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session || session.userType !== "PARENT") {
    return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  }

  const params = request.nextUrl.searchParams;
  const name = normaliseNickname(params.get("name") ?? "");
  if (name === null) return NextResponse.json({ ok: false, message: NICKNAME_HINT });
  if (name === "") return NextResponse.json({ ok: true, message: "" });

  const childParam = params.get("child");
  const child = childParam && /^\d{1,18}$/.test(childParam) ? Number(childParam) : undefined;
  // Only the parent's own child may be excluded from the check.
  const except = child !== undefined && (await ownsManagedChild(session.userId, child)) ? child : undefined;

  const taken = await nicknameTaken(name, except);
  return NextResponse.json(
    taken ? { ok: false, message: "That nickname is already taken" } : { ok: true, message: "Available" }
  );
}
