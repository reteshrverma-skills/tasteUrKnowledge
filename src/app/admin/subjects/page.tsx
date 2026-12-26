import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { programmeOf } from "@/lib/programme";
import { prisma } from "@/lib/prisma";
import { WelcomeCard } from "@/app/dashboard/StudentHome";
import { reviewCounts } from "@/lib/question-review";
import type { ReportSubject } from "@/lib/reported-questions";
import { storyStatusOf, type StoryStatus } from "@/lib/story-cloze";

/** The same mark and colour per subject as the student dashboard. */
const STYLE = {
  English: { tile: "bg-master-tint text-master", mark: "Aa" },
  Maths: { tile: "bg-explorer-tint text-explorer", mark: "7+3" },
  Verbal: { tile: "bg-starter-tint text-starter", mark: "“”" },
  "Non-Verbal": { tile: "bg-challenger-tint text-challenger", mark: "◧" },
} as const;

type Count = { label: string; value: number; cls: string };
type Action = { href: string; label: string; primary?: boolean };

const ALL = { stage: null, topic: null, subTopic: null };

/**
 * Admin: every subject as a card, laid out like the student dashboard, with
 * where its review stands and the way in to review it. Maths, Verbal and
 * Non-Verbal open Review questions on that bank; English has its
 * comprehensions and its Story Cloze.
 */
export default async function AdminSubjectsPage() {
  const session = await getSession();
  if (!session || session.userType !== "ADMIN") redirect("/login");
  const programme = programmeOf(session);

  const [maths, vr, nvr, comps, stories] = await Promise.all([
    reviewCounts("maths", programme, ALL),
    reviewCounts("vr", programme, ALL),
    reviewCounts("nvr", programme, ALL),
    prisma.gsEnglishComp.groupBy({
      by: ["status"],
      where: { programmeCode: programme, subjectName: { equals: "English", mode: "insensitive" } },
      _count: { _all: true },
    }),
    prisma.gsStoryCloze.groupBy({ by: ["status"], where: { programmeCode: programme }, _count: { _all: true } }),
  ]);

  const comp = (...letters: string[]) =>
    comps.filter((c) => letters.includes(c.status)).reduce((n, c) => n + c._count._all, 0);
  const compPublished = comp("P");
  const compApproved = comp("A");
  const compToReview = comp("N", "R");
  const story = (s: StoryStatus) =>
    stories.filter((r) => storyStatusOf(r.status) === s).reduce((n, r) => n + r._count._all, 0);

  const bank = (
    key: ReportSubject,
    c: { todo: number; approved: number; rejected: number; published: number }
  ) => ({
    counts: [
      { label: "To review", value: c.todo, cls: "bg-ground text-ink-soft" },
      { label: "Approved", value: c.approved, cls: "bg-good-tint text-good" },
      ...(key !== "maths" ? [{ label: "Published", value: c.published, cls: "bg-good text-white" }] : []),
      { label: "Rejected", value: c.rejected, cls: "bg-poor-tint text-poor" },
    ] as Count[],
    actions: [
      { href: `/admin/review?subject=${key}`, label: "Review questions", primary: true },
      { href: `/admin/review?subject=${key}&status=rejected`, label: "Rejected" },
    ] as Action[],
  });

  const subjects: { name: keyof typeof STYLE; blurb: string; counts: Count[]; actions: Action[] }[] = [
    {
      name: "English",
      blurb: "Comprehension passages and Story Cloze.",
      counts: [
        { label: "Comprehensions to approve", value: compToReview, cls: "bg-ground text-ink-soft" },
        { label: "Approved", value: compApproved, cls: "bg-good-tint text-good" },
        { label: "Published", value: compPublished, cls: "bg-good text-white" },
        { label: "Stories in draft", value: story("draft"), cls: "bg-fair-tint text-fair" },
        { label: "Stories approved", value: story("approved"), cls: "bg-good-tint text-good" },
        { label: "Stories published", value: story("published"), cls: "bg-good text-white" },
      ],
      actions: [
        { href: "/admin/english", label: "Comprehension", primary: true },
        { href: "/admin/story-cloze?status=draft", label: "Story Cloze", primary: true },
      ],
    },
    { name: "Maths", blurb: "Arithmetic, problem solving, fractions, shapes and data.", ...bank("maths", maths) },
    { name: "Verbal", blurb: "Word puzzles, codes, analogies and letter sequences.", ...bank("vr", vr) },
    { name: "Non-Verbal", blurb: "Shapes, patterns, rotations and spatial reasoning.", ...bank("nvr", nvr) },
  ];

  return (
    <>
      <WelcomeCard eyebrow="REVIEW" title="Subjects">
        Pick a subject to review its content. The counts show where each one stands.
      </WelcomeCard>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {subjects.map((s) => (
          <article key={s.name} className="card p-5 flex flex-col">
            <span
              className={`w-12 h-12 rounded-xl grid place-items-center font-display text-base font-semibold ${STYLE[s.name].tile}`}
              aria-hidden="true"
            >
              {STYLE[s.name].mark}
            </span>
            <h3 className="mt-3 font-semibold text-ink">{s.name}</h3>
            <p className="mt-1 text-sm text-ink-soft">{s.blurb}</p>
            <ul className="mt-3 flex-1 space-y-1.5">
              {s.counts.map((c) => (
                <li key={c.label} className="flex items-center justify-between gap-2 text-sm">
                  <span className="text-ink-soft">{c.label}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium tabular ${c.cls}`}>
                    {c.value.toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-col gap-2">
              {s.actions.map((a) => (
                <Link
                  key={a.href}
                  href={a.href}
                  className={`${a.primary ? "btn-primary" : "btn-quiet"} px-3.5 py-2 text-sm text-center`}
                >
                  {a.label}
                </Link>
              ))}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
