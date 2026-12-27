import { prisma } from "@/lib/prisma";
import { clearBankCache } from "@/lib/bank-cache";
import { sortDifficulties } from "@/lib/student";
import { asAdmin } from "@/lib/status-tracker";
import { questionContents, type QuestionContent } from "@/lib/reported-questions";
import { toMarkup } from "@/lib/story-cloze-rules";

/**
 * The Publish screen (/admin/publish): approved Non-Verbal and Verbal
 * questions, comprehensions and Story Cloze stories wait here until an admin publishes
 * them (status A -> P, which students see) or returns them with a reason
 * (A or P -> R, rejected, with the reason on the row). Every table keeps its own current status
 * (migration 085); the status tracker records the history through its
 * triggers and is never read here.
 */

export const PUBLISH_SUBJECTS = [
  { key: "nvr", label: "Non-Verbal" },
  { key: "vr", label: "Verbal" },
  { key: "comp", label: "Comprehension" },
  { key: "story", label: "Story Cloze" },
] as const;
export type PublishSubject = (typeof PUBLISH_SUBJECTS)[number]["key"];

export function publishSubjectFrom(value: unknown): PublishSubject | null {
  return PUBLISH_SUBJECTS.find((s) => s.key === value)?.key ?? null;
}

/** Ready: approved, waiting to be published. Published: live for students. */
export type PublishView = "ready" | "published";
const VIEW_LETTER: Record<PublishView, "A" | "P"> = { ready: "A", published: "P" };

export const PUBLISH_PAGE_SIZE = 20;
export const MAX_RETURN_REASON = 1000;

const ENGLISH = { subjectName: { equals: "English", mode: "insensitive" as const } };

/** A searched id finds that one item, whatever its stage. */
function whereOf(programme: string, letter: string, stage: string | null, id: number | null = null) {
  if (id) return { programmeCode: programme, status: letter, id: BigInt(id) };
  return { programmeCode: programme, status: letter, ...(stage ? { stage } : {}) };
}

/** How many items are ready and published, at the stage chosen. */
export async function publishCounts(
  subject: PublishSubject,
  programme: string,
  stage: string | null,
  id: number | null = null
): Promise<Record<PublishView, number>> {
  const count = (view: PublishView) => {
    const where = whereOf(programme, VIEW_LETTER[view], stage, id);
    return subject === "nvr"
      ? prisma.gsNvrQuestion.count({ where })
      : subject === "vr"
      ? prisma.gsVrQuestion.count({ where })
      : subject === "comp"
      ? prisma.gsEnglishComp.count({ where: { ...where, ...ENGLISH } })
      : prisma.gsStoryCloze.count({ where });
  };
  const [ready, published] = await Promise.all([count("ready"), count("published")]);
  return { ready, published };
}

/** Items ready to publish in each subject, for the subject chips. */
export async function readyCounts(programme: string): Promise<Record<PublishSubject, number>> {
  const [nvr, vr, comp, story] = await Promise.all([
    prisma.gsNvrQuestion.count({ where: whereOf(programme, "A", null) }),
    prisma.gsVrQuestion.count({ where: whereOf(programme, "A", null) }),
    prisma.gsEnglishComp.count({ where: { ...whereOf(programme, "A", null), ...ENGLISH } }),
    prisma.gsStoryCloze.count({ where: whereOf(programme, "A", null) }),
  ]);
  return { nvr, vr, comp, story };
}

/** The stages that have anything approved or published, in ladder order. */
export async function publishStages(subject: PublishSubject, programme: string): Promise<string[]> {
  const where = { programmeCode: programme, status: { in: ["A", "P"] } };
  let rows: { stage: string | null }[];
  if (subject === "nvr") {
    const r = await prisma.gsNvrQuestion.groupBy({ by: ["stage"], where });
    rows = r;
  } else if (subject === "vr") {
    const r = await prisma.gsVrQuestion.groupBy({ by: ["stage"], where });
    rows = r;
  } else if (subject === "comp") {
    const r = await prisma.gsEnglishComp.groupBy({ by: ["stage"], where: { ...where, ...ENGLISH } });
    rows = r;
  } else {
    const r = await prisma.gsStoryCloze.groupBy({ by: ["stage"], where });
    rows = r;
  }
  return sortDifficulties([...new Set(rows.flatMap((r) => (r.stage ? [r.stage] : [])))]);
}

export type PublishItem =
  | { kind: "nvr"; id: number; question: QuestionContent }
  | { kind: "vr"; id: number; question: QuestionContent }
  | { kind: "comp"; id: number; title: string; stage: string | null; story: string; questionCount: number }
  | { kind: "story"; id: number; title: string; stage: string; markup: string; blankCount: number };

/** One page of items in the view chosen, oldest first. */
export async function publishItems(
  subject: PublishSubject,
  programme: string,
  view: PublishView,
  stage: string | null,
  page: number,
  id: number | null = null
): Promise<PublishItem[]> {
  const where = whereOf(programme, VIEW_LETTER[view], stage, id);
  const paging = { orderBy: { id: "asc" as const }, skip: (page - 1) * PUBLISH_PAGE_SIZE, take: PUBLISH_PAGE_SIZE };

  if (subject === "nvr" || subject === "vr") {
    const rows =
      subject === "nvr"
        ? await prisma.gsNvrQuestion.findMany({ where, ...paging, select: { id: true } })
        : await prisma.gsVrQuestion.findMany({ where, ...paging, select: { id: true } });
    const contents = await questionContents(subject, rows.map((r) => r.id));
    return contents.map((q): PublishItem => (subject === "nvr" ? { kind: "nvr", id: q.id, question: q } : { kind: "vr", id: q.id, question: q }));
  }
  if (subject === "comp") {
    const rows = await prisma.gsEnglishComp.findMany({
      where: { ...where, ...ENGLISH },
      ...paging,
      select: { id: true, label: true, stage: true, compStory: true, _count: { select: { questions: true } } },
    });
    return rows.map((c) => ({
      kind: "comp",
      id: Number(c.id),
      title: c.label?.trim() || "Untitled",
      stage: c.stage,
      story: c.compStory ?? "",
      questionCount: c._count.questions,
    }));
  }
  const rows = await prisma.gsStoryCloze.findMany({
    where,
    ...paging,
    select: { id: true, title: true, stage: true, story: true, blanks: { select: { blankNo: true, answer: true } } },
  });
  return rows.map((s) => ({
    kind: "story",
    id: Number(s.id),
    title: s.title,
    stage: s.stage,
    markup: toMarkup(s.story, Object.fromEntries(s.blanks.map((b) => [b.blankNo, b.answer]))),
    blankCount: s.blanks.length,
  }));
}

/** Students' cached Non-Verbal / Verbal levels and topics must see the change now. */
function afterChange(subject: PublishSubject, count: number) {
  if (count && (subject === "nvr" || subject === "vr")) clearBankCache(`${subject}-`);
}

/**
 * Publishes one approved item in the admin's programme, as this admin.
 * Returns how many rows changed: 0 when it is not there or not approved.
 */
export async function publishItem(
  subject: PublishSubject,
  programme: string,
  id: number,
  adminId: number
): Promise<number> {
  const where = { id: BigInt(id), programmeCode: programme, status: "A" };
  const { count } = await asAdmin(
    adminId,
    subject === "nvr"
      ? prisma.gsNvrQuestion.updateMany({ where, data: { status: "P" } })
      : subject === "vr"
      ? prisma.gsVrQuestion.updateMany({ where, data: { status: "P" } })
      : subject === "comp"
      ? prisma.gsEnglishComp.updateMany({
          where,
          data: { status: "P", publishedByAdmin: true, publishedByAdminDate: new Date() },
        })
      : prisma.gsStoryCloze.updateMany({ where, data: { status: "P" } })
  );
  afterChange(subject, count);
  return count;
}

/**
 * Returns one approved or published item in the admin's programme, as this
 * admin, with a reason: it is rejected (R) with that reason, and students no
 * longer see it. It can be approved again from the review pages. Returns how many rows changed: 0 when it is not
 * there or not approved / published.
 */
export async function returnItem(
  subject: PublishSubject,
  programme: string,
  id: number,
  adminId: number,
  reason: string
): Promise<number> {
  const where = { id: BigInt(id), programmeCode: programme, status: { in: ["A", "P"] } };
  const bankReject = { status: "R", adminRejectReason: reason, adminReviewedAt: new Date(), adminReviewedBy: BigInt(adminId) };
  const { count } = await asAdmin(
    adminId,
    subject === "nvr"
      ? prisma.gsNvrQuestion.updateMany({ where, data: bankReject })
      : subject === "vr"
      ? prisma.gsVrQuestion.updateMany({ where, data: bankReject })
      : subject === "comp"
      ? prisma.gsEnglishComp.updateMany({
          where,
          data: {
            status: "R",
            statusReason: reason,
            approvedByAdmin: false,
            approvedByAdminDate: null,
            publishedByAdmin: false,
            publishedByAdminDate: null,
          },
        })
      : prisma.gsStoryCloze.updateMany({
          where,
          data: { status: "R", rejectReason: reason, reviewedAt: new Date(), reviewedBy: BigInt(adminId) },
        })
  );
  afterChange(subject, count);
  return count;
}
