import { NextResponse } from "next/server";
import { getSession, type Session } from "@/lib/auth";
import { programmeOf } from "@/lib/programme";
import { wordList, type StoryDraft } from "@/lib/story-cloze";

/** The signed-in admin, or the response to send back. */
export async function adminOrError(): Promise<{ session: Session; programme: string } | NextResponse> {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.userType !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return { session, programme: programmeOf(session) };
}

/** The editor's fields from a request body. */
export function draftFrom(body: Record<string, unknown>): StoryDraft {
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  return {
    title: str(body.title).slice(0, 200),
    stage: str(body.stage),
    markup: str(body.markup),
    explanations: Array.isArray(body.explanations) ? body.explanations.map((e) => str(e).slice(0, 500)) : [],
    distractors: Array.isArray(body.distractors)
      ? body.distractors.map((d) => str(d).trim()).filter(Boolean)
      : wordList(str(body.distractors)),
  };
}
