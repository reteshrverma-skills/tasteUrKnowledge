import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { addCounty, copyPattern, saveCounty, savePattern, saveStage, StructureError } from "@/lib/internal-structure";
import { MAX_NAME, stageProblem, STAGES, type SectionInput, type Stage, type StageInput } from "@/lib/internal-structure-rules";

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

function nameFrom(value: unknown): string {
  const name = text(value).replace(/\s+/g, " ");
  if (!name || name.length > MAX_NAME) throw new StructureError(`Enter a name of up to ${MAX_NAME} characters`);
  return name;
}

/**
 * Admin: maintain the structure of internal tests. POST body:
 *   { action: "saveStage", patternCode, stage, version, setCount, setMode, breakMinutes, sets }
 *   { action: "copyPattern", name, from }
 *   { action: "savePattern", code, name, isActive }
 *   { action: "addCounty", name, patternCode }
 *   { action: "saveCounty", code, patternCode, isActive }
 */
export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.userType !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = (await request.json().catch(() => null)) ?? {};
  const admin = session.userId;
  try {
    switch (body.action) {
      case "saveStage": {
        if (!(STAGES as readonly unknown[]).includes(body.stage)) throw new StructureError("Unknown stage");
        const input: StageInput = {
          setCount: body.setCount,
          setMode: body.setMode,
          breakMinutes: body.breakMinutes,
          sets: Array.isArray(body.sets)
            ? body.sets.map((set: unknown) => (Array.isArray(set) ? (set as SectionInput[]) : []))
            : [],
        };
        const problem = stageProblem(input);
        if (problem) throw new StructureError(problem);
        const version = await saveStage(text(body.patternCode), body.stage as Stage, text(body.version), input, admin);
        return NextResponse.json({ success: true, version });
      }
      case "copyPattern":
        return NextResponse.json({ success: true, code: await copyPattern(nameFrom(body.name), text(body.from), admin) });
      case "savePattern":
        await savePattern(text(body.code), nameFrom(body.name), body.isActive === true, admin);
        return NextResponse.json({ success: true });
      case "addCounty":
        await addCounty(nameFrom(body.name), text(body.patternCode), admin);
        return NextResponse.json({ success: true });
      case "saveCounty":
        await saveCounty(text(body.code), text(body.patternCode), body.isActive === true, admin);
        return NextResponse.json({ success: true });
      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (error) {
    if (error instanceof StructureError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Internal test structure error:", error);
    return NextResponse.json({ error: "Could not save the change" }, { status: 500 });
  }
}
