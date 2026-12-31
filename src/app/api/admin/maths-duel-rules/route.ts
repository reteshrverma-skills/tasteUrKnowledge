import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { rulesProblem, type MathsDuelRules } from "@/lib/maths-duel-config";
import { saveRules } from "@/lib/maths-duel-rules";

/** Admin: save the Maths Duel settings as a new version ({ version, plan, stages }). */
export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.userType !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = (await request.json().catch(() => null)) ?? {};
  const rules: MathsDuelRules = { plan: body.plan, stages: body.stages };
  const problem = rulesProblem(rules);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });

  try {
    const version = await saveRules(rules, Number(body.version), session.userId);
    if (version === null) {
      return NextResponse.json(
        { error: "Someone else changed these settings. Reload the page to see the latest version." },
        { status: 409 }
      );
    }
    return NextResponse.json({ success: true, version });
  } catch (error) {
    console.error("Save Maths Duel rules error:", error);
    return NextResponse.json({ error: "Could not save the settings" }, { status: 500 });
  }
}
