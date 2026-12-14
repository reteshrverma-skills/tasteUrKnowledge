import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { programmeOf } from "@/lib/programme";
import { WelcomeCard } from "@/app/dashboard/StudentHome";
import { STORY_STAGES, adminStories, type StoryStatus } from "@/lib/story-cloze";

const STATUS: Record<StoryStatus, { label: string; cls: string }> = {
  draft: { label: "Draft", cls: "bg-fair-tint text-fair" },
  approved: { label: "Approved", cls: "bg-good-tint text-good" },
  rejected: { label: "Rejected", cls: "bg-poor-tint text-poor" },
};

function href(stage?: string | null, status?: string | null) {
  const q = new URLSearchParams();
  if (stage) q.set("stage", stage);
  if (status) q.set("status", status);
  const s = q.toString();
  return s ? `/admin/story-cloze?${s}` : "/admin/story-cloze";
}

/** Admin: the Story Fill-in stories, by stage and status, with New / Generate. */
export default async function AdminStoryClozePage({
  searchParams,
}: {
  searchParams: Promise<{ stage?: string; status?: string }>;
}) {
  const session = await getSession();
  if (!session || session.userType !== "ADMIN") redirect("/login");
  const params = await searchParams;
  const stage = STORY_STAGES.find((s) => s === params.stage) ?? null;
  const status = (["draft", "approved", "rejected"] as const).find((s) => s === params.status) ?? null;
  const stories = await adminStories(programmeOf(session), stage, status);

  const chip = (active: boolean) =>
    `chip chip-lg border transition ${active ? "bg-brand text-white border-brand" : "bg-surface text-ink border-line-strong hover:border-brand"}`;

  return (
    <>
      <Link href="/admin" className="inline-block text-sm font-medium text-ink-soft hover:text-brand transition">
        ← Back to dashboard
      </Link>
      <WelcomeCard eyebrow="CONTENT" title="Story Fill-in">
        Short stories with blanks and a word bank. Write one, or draft one with Claude, then approve it so students see it.
      </WelcomeCard>

      <div className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <Link href={href(null, status)} className={chip(!stage)}>All stages</Link>
            {STORY_STAGES.map((s) => (
              <Link key={s} href={href(s, status)} className={chip(s === stage)}>{s}</Link>
            ))}
          </div>
          <Link href="/admin/story-cloze/new" className="btn-primary px-4 py-2 text-sm">+ New story</Link>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={href(stage, null)} className={chip(!status)}>All</Link>
          {(Object.keys(STATUS) as StoryStatus[]).map((s) => (
            <Link key={s} href={href(stage, s)} className={chip(s === status)}>{STATUS[s].label}</Link>
          ))}
        </div>
      </div>

      <div className="card p-5">
        {stories.length === 0 ? (
          <p className="text-sm text-ink-soft">No stories here yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {stories.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/admin/story-cloze/${s.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 px-2 -mx-2 rounded-lg hover:bg-ground/60"
                >
                  <span className="min-w-0">
                    <span className="font-medium text-ink">{s.title}</span>
                    <span className="ml-2 text-xs text-ink-faint">
                      ID {s.id} · {s.stage} · {s._count.blanks} blanks · {s._count.attempts} goes
                      {s.source === "ai" ? " · drafted by Claude" : ""}
                    </span>
                  </span>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS[s.status as StoryStatus].cls}`}>
                    {STATUS[s.status as StoryStatus].label}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
