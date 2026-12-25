import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { programmeOf } from "@/lib/programme";
import { WelcomeCard } from "@/app/dashboard/StudentHome";
import { difficultyStyle } from "@/lib/level-style";
import { STORY_STAGES, adminStories, adminStoryCounts, type StoryStatus } from "@/lib/story-cloze";
import { StoryRow } from "./StoryRow";

const STATUS: Record<StoryStatus, { label: string; cls: string }> = {
  draft: { label: "Draft", cls: "bg-fair-tint text-fair" },
  approved: { label: "Approved", cls: "bg-good-tint text-good" },
  published: { label: "Published", cls: "bg-good text-white" },
  rejected: { label: "Rejected", cls: "bg-poor-tint text-poor" },
};

function href(stage?: string | null, status?: string | null) {
  const q = new URLSearchParams();
  if (stage) q.set("stage", stage);
  if (status) q.set("status", status);
  const s = q.toString();
  return s ? `/admin/story-cloze?${s}` : "/admin/story-cloze";
}

/** Admin: the Story Cloze stories, by stage and status, with New / Generate. */
export default async function AdminStoryClozePage({
  searchParams,
}: {
  searchParams: Promise<{ stage?: string; status?: string }>;
}) {
  const session = await getSession();
  if (!session || session.userType !== "ADMIN") redirect("/login");
  const params = await searchParams;
  // No "All stages": one stage at a time, Starter first.
  const stage = STORY_STAGES.find((s) => s === params.stage) ?? STORY_STAGES[0];
  // No "All" status: the list always shows one status, drafts first.
  const status = (["draft", "approved", "published", "rejected"] as const).find((s) => s === params.status) ?? "draft";
  const [stories, counts] = await Promise.all([
    adminStories(programmeOf(session), stage, status),
    adminStoryCounts(programmeOf(session), stage),
  ]);

  // Stage chips in each stage's colour, as on the Comprehension page.
  const stageChip = (s: string, active: boolean) =>
    `chip chip-lg border transition ${active ? "bg-brand text-white border-brand shadow-sm" : `${difficultyStyle(s)} hover:brightness-[0.97]`}`;
  const chip = (active: boolean) =>
    `chip chip-lg border transition ${active ? "bg-brand text-white border-brand" : "bg-surface text-ink border-line-strong hover:border-brand"}`;

  return (
    <>
      <Link href="/admin/subjects" className="inline-block text-sm font-medium text-ink-soft hover:text-brand transition">
        ← Subjects
      </Link>
      <WelcomeCard eyebrow="CONTENT" title="Story Cloze">
        Short stories with blanks and a word bank. Write one, or draft one with Claude, approve it, then publish it from the Publish page so students see it.
      </WelcomeCard>

      <div className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {STORY_STAGES.map((s) => (
              <Link key={s} href={href(s, status)} className={stageChip(s, s === stage)}>
                {s} ({counts.byStage[s] ?? 0})
              </Link>
            ))}
          </div>
          <Link href="/admin/story-cloze/new" className="btn-primary px-4 py-2 text-sm">+ New story</Link>
        </div>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(STATUS) as StoryStatus[]).map((s) => (
            <Link key={s} href={href(stage, s)} className={chip(s === status)}>
              {STATUS[s].label} ({counts.byStatus[s] ?? 0})
            </Link>
          ))}
        </div>
      </div>

      <div className="card p-5">
        {stories.length === 0 ? (
          <p className="text-sm text-ink-soft">No stories here yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {stories.map((s) => (
              <StoryRow
                key={s.id}
                s={{
                  id: s.id,
                  title: s.title,
                  stage: s.stage,
                  status: s.status,
                  source: s.source,
                  story: s.story,
                  distractors: s.distractors,
                  rejectReason: s.rejectReason,
                  blanks: s.blanks,
                  blankCount: s._count.blanks,
                  attemptCount: s._count.attempts,
                }}
              />
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
