import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  codeFrom,
  numberSections,
  STAGES,
  type BankStock,
  type SetMode,
  type Stage,
  type StageInput,
  type Subject,
} from "@/lib/internal-structure-rules";

/**
 * Reading and saving the structure of internal tests (migration 091). Nothing
 * is ever deleted: a removed section is switched off. Tests copy the
 * structure when they are made, so saving here never alters an existing test.
 */

/** A problem to show the admin, with its HTTP status. */
export class StructureError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

/** Approved, or approved and published. */
const USABLE = { in: ["A", "P"] };

export interface StageView extends StageInput {
  stage: Stage;
  /** When it was last saved; sent back on save so two admins cannot overwrite each other. */
  version: string;
}

export async function listPatterns() {
  return prisma.gsInternalPattern.findMany({
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    select: { code: true, name: true, isActive: true, programmeCode: true },
  });
}

export async function listCounties() {
  return prisma.gsInternalCounty.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { code: true, name: true, patternCode: true, isActive: true },
  });
}

/** Every stage of a pattern, in ladder order. */
export async function loadStages(patternCode: string): Promise<StageView[]> {
  const rows = await prisma.gsInternalPatternStage.findMany({
    where: { patternCode },
    include: { sections: { where: { isActive: true }, orderBy: [{ setNo: "asc" }, { sectionOrder: "asc" }] } },
  });
  return STAGES.flatMap((stage) => {
    const row = rows.find((r) => r.stage === stage);
    if (!row) return [];
    return [{
      stage,
      version: row.updatedAt.toISOString(),
      setCount: row.setCount,
      setMode: row.setMode as SetMode,
      breakMinutes: row.breakMinutes,
      sets: Array.from({ length: row.setCount }, (_, i) =>
        row.sections
          .filter((s) => s.setNo === i + 1)
          .map((s) => ({ subject: s.subject as Subject, questionCount: s.questionCount, durationMinutes: s.durationMinutes }))
      ),
    }];
  });
}

/** What the banks can supply per stage. */
export async function bankStock(programmeCode: string): Promise<Record<string, BankStock>> {
  const where = { programmeCode, status: USABLE };
  const [maths, vr, nvr, comps] = await Promise.all([
    prisma.gsMathsQuestion.groupBy({ by: ["stage"], where, _count: { _all: true } }),
    prisma.gsVrQuestion.groupBy({ by: ["stage"], where, _count: { _all: true } }),
    prisma.gsNvrQuestion.groupBy({ by: ["stage"], where, _count: { _all: true } }),
    prisma.gsEnglishComp.findMany({ where, select: { stage: true, _count: { select: { questions: true } } } }),
  ]);
  const count = (rows: { stage: string | null; _count: { _all: number } }[], stage: string) =>
    rows.find((r) => r.stage === stage)?._count._all ?? 0;
  return Object.fromEntries(
    STAGES.map((stage) => [stage, {
      MATHS: count(maths, stage),
      VERBAL: count(vr, stage),
      NON_VERBAL: count(nvr, stage),
      passages: comps.filter((c) => c.stage === stage).map((c) => c._count.questions),
    }])
  );
}

/** Saves one stage. `input` must already have passed stageProblem. Returns the new version. */
export async function saveStage(
  patternCode: string,
  stage: Stage,
  version: string,
  input: StageInput,
  adminId: number
): Promise<string> {
  const savedAt = new Date();
  const seen = new Date(version);
  if (Number.isNaN(seen.getTime())) throw new StructureError("Reload the page and try again");
  await prisma.$transaction(async (tx) => {
    // Matching on the version also locks the row, so parallel saves queue here.
    const claimed = await tx.gsInternalPatternStage.updateMany({
      where: { patternCode, stage, updatedAt: seen },
      data: {
        setCount: input.setCount,
        setMode: input.setMode,
        breakMinutes: input.breakMinutes,
        updatedAt: savedAt,
        updatedBy: adminId,
      },
    });
    if (claimed.count === 0) {
      throw new StructureError("Someone else changed this stage. Reload the page to see the latest version.", 409);
    }
    const row = await tx.gsInternalPatternStage.findUniqueOrThrow({
      where: { patternCode_stage: { patternCode, stage } },
      select: { id: true },
    });
    // Switch everything off, then switch on (or add) what the admin listed.
    await tx.gsInternalPatternSection.updateMany({
      where: { patternStageId: row.id, isActive: true },
      data: { isActive: false, updatedBy: adminId },
    });
    for (const [i, sections] of input.sets.entries()) {
      for (const s of numberSections(sections)) {
        const values = {
          sectionOrder: s.sectionOrder,
          questionCount: s.questionCount,
          durationMinutes: s.durationMinutes,
          isActive: true,
          updatedBy: adminId,
        };
        const key = { patternStageId: row.id, setNo: i + 1, subject: s.subject, part: s.part };
        await tx.gsInternalPatternSection.upsert({
          where: { patternStageId_setNo_subject_part: key },
          create: { ...key, ...values },
          update: values,
        });
      }
    }
  }, { timeout: 20000 });
  return savedAt.toISOString();
}

const isDuplicate = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

/** A new pattern that starts as a copy of another. Returns its code. */
export async function copyPattern(name: string, fromCode: string, adminId: number): Promise<string> {
  const code = codeFrom(name);
  if (!code) throw new StructureError("The name needs at least one letter");
  const from = await prisma.gsInternalPattern.findUnique({
    where: { code: fromCode },
    include: { stages: { include: { sections: { where: { isActive: true } } } } },
  });
  if (!from) throw new StructureError("Unknown pattern to copy", 404);
  try {
    await prisma.gsInternalPattern.create({
      data: {
        code,
        name,
        programmeCode: from.programmeCode,
        updatedBy: adminId,
        stages: {
          create: from.stages.map((st) => ({
            stage: st.stage,
            setCount: st.setCount,
            setMode: st.setMode,
            breakMinutes: st.breakMinutes,
            updatedBy: adminId,
            sections: {
              create: st.sections.map((s) => ({
                setNo: s.setNo,
                subject: s.subject,
                part: s.part,
                sectionOrder: s.sectionOrder,
                questionCount: s.questionCount,
                durationMinutes: s.durationMinutes,
                updatedBy: adminId,
              })),
            },
          })),
        },
      },
    });
  } catch (e) {
    if (isDuplicate(e)) throw new StructureError("There is already a pattern with that name", 409);
    throw e;
  }
  return code;
}

/** Renames a pattern, or switches it on or off. */
export async function savePattern(code: string, name: string, isActive: boolean, adminId: number) {
  if (!isActive) {
    const counties = await prisma.gsInternalCounty.count({ where: { patternCode: code, isActive: true } });
    if (counties > 0) throw new StructureError("Move or switch off the counties that use this pattern first", 409);
  }
  const done = await prisma.gsInternalPattern.updateMany({ where: { code }, data: { name, isActive, updatedBy: adminId } });
  if (done.count === 0) throw new StructureError("Unknown pattern", 404);
}

async function requireActivePattern(code: string) {
  const pattern = await prisma.gsInternalPattern.findUnique({ where: { code }, select: { isActive: true } });
  if (!pattern) throw new StructureError("Unknown pattern", 404);
  if (!pattern.isActive) throw new StructureError("That pattern is switched off", 409);
}

export async function addCounty(name: string, patternCode: string, adminId: number) {
  const code = codeFrom(name);
  if (!code) throw new StructureError("The name needs at least one letter");
  await requireActivePattern(patternCode);
  try {
    await prisma.gsInternalCounty.create({ data: { code, name, patternCode, updatedBy: adminId } });
  } catch (e) {
    if (isDuplicate(e)) throw new StructureError("That county is already in the list", 409);
    throw e;
  }
}

/** Changes a county's pattern, or switches it on or off. */
export async function saveCounty(code: string, patternCode: string, isActive: boolean, adminId: number) {
  if (isActive) await requireActivePattern(patternCode);
  const done = await prisma.gsInternalCounty.updateMany({ where: { code }, data: { patternCode, isActive, updatedBy: adminId } });
  if (done.count === 0) throw new StructureError("Unknown county", 404);
}
