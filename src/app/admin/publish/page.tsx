import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { programmeOf } from "@/lib/programme";
import { WelcomeCard } from "@/app/dashboard/StudentHome";
import { ReportedQuestionBody } from "@/components/ReportedQuestionBody";
import {
  PUBLISH_PAGE_SIZE,
  PUBLISH_SUBJECTS,
  publishCounts,
  publishItems,
  publishStages,
  publishSubjectFrom,
  readyCounts,
  type PublishItem,
  type PublishSubject,
  type PublishView,
} from "@/lib/publish";
import { PublishActions } from "./PublishActions";

type Params = { subject?: string; view?: string; stage?: string; id?: string; page?: string };

const VIEWS: { key: PublishView; label: string }[] = [
  { key: "ready", label: "Ready to publish" },
  { key: "published", label: "Published" },
];

function pageHref(subject: PublishSubject, view: PublishView, stage: string | null, page = 1, id: number | null = null) {
  const q = new URLSearchParams({ subject });
  if (view !== "ready") q.set("view", view);
  if (id) q.set("id", String(id));
  if (stage) q.set("stage", stage);
  if (page > 1) q.set("page", String(page));
  return `/admin/publish?${q}`;
}

/**
 * Admin: approved Non-Verbal and Verbal questions, comprehensions and Story Cloze
 * stories, one subject at a time. Publish shows an approved item to students;
 * Return (with a reason) sends an approved or published item back to review.
 */
export default async function AdminPublishPage({ searchParams }: { searchParams: Promise<Params> }) {
  const session = await getSession();
  if (!session || session.userType !== "ADMIN") redirect("/login");

  const params = await searchParams;
  const programme = programmeOf(session);
  const subject = publishSubjectFrom(params.subject) ?? "nvr";
  // An id searches that one item, whatever its stage, and opens on its own tab.
  const idText = params.id?.trim() ?? "";
  const id = /^\d{1,15}$/.test(idText) ? Number(idText) : null;
  const stages = await publishStages(subject, programme);
  const stage = !id && params.stage && stages.includes(params.stage) ? params.stage : null;

  const [ready, counts] = await Promise.all([readyCounts(programme), publishCounts(subject, programme, stage, id)]);
  const asked: PublishView = params.view === "published" ? "published" : "ready";
  const view: PublishView = id && !counts[asked] ? (counts.ready ? "ready" : counts.published ? "published" : asked) : asked;
  const total = counts[view];
  const pages = Math.max(1, Math.ceil(total / PUBLISH_PAGE_SIZE));
  const page = Math.min(Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1), pages);
  const items = await publishItems(subject, programme, view, stage, page, id);
  const subjectLabel = PUBLISH_SUBJECTS.find((s) => s.key === subject)?.label;
  const first = (page - 1) * PUBLISH_PAGE_SIZE + 1;

  const chip = (active: boolean) =>
    `chip chip-lg border transition ${
      active ? "bg-brand text-white border-brand" : "bg-surface text-ink border-line-strong hover:border-brand"
    }`;

  return (
    <>
      <WelcomeCard eyebrow="CONTENT" title="Publish">
        Approved content waits here. Publish it to show it to students, or return it to review with a reason.
      </WelcomeCard>

      <div className="card p-5 space-y-4">
        <nav aria-label="Subject" className="flex flex-wrap gap-2">
          {PUBLISH_SUBJECTS.map((s) => (
            <Link
              key={s.key}
              href={pageHref(s.key, "ready", null)}
              aria-current={s.key === subject ? "page" : undefined}
              className={chip(s.key === subject)}
            >
              {s.label} ({ready[s.key]})
            </Link>
          ))}
        </nav>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <form action="/admin/publish" method="get" className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="subject" value={subject} />
            {view !== "ready" && <input type="hidden" name="view" value={view} />}
            <label className="sr-only" htmlFor="publish-id">
              {subjectLabel} ID
            </label>
            <input
              id="publish-id"
              type="search"
              name="id"
              inputMode="numeric"
              pattern="[0-9]*"
              defaultValue={idText}
              placeholder={`${subjectLabel} ID`}
              className="field w-40 tabular"
            />
            <button type="submit" className="btn-quiet px-4 py-2 text-sm">
              Search
            </button>
            {idText && (
              <Link href={pageHref(subject, "ready", null)} className="text-sm font-medium text-brand hover:underline">
                Clear
              </Link>
            )}
          </form>
          <nav aria-label="Status" className="flex flex-wrap gap-2">
            {VIEWS.map((v) => (
              <Link
                key={v.key}
                href={pageHref(subject, v.key, stage, 1, id)}
                aria-current={v.key === view ? "page" : undefined}
                className={chip(v.key === view)}
              >
                {v.label} ({counts[v.key]})
              </Link>
            ))}
          </nav>
          {stages.length > 0 && !id && (
            <nav aria-label="Stage" className="flex flex-wrap gap-2">
              <Link href={pageHref(subject, view, null)} className={chip(!stage)}>
                All stages
              </Link>
              {stages.map((s) => (
                <Link key={s} href={pageHref(subject, view, s)} className={chip(s === stage)}>
                  {s}
                </Link>
              ))}
            </nav>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="card p-12 text-center text-ink-soft">
          {idText
            ? `No approved or published ${subjectLabel} item with ID ${idText}. Items still in review are on the review pages.`
            : view === "ready" ? "Nothing is waiting to be published here." : "Nothing is published here yet."}
        </div>
      ) : (
        <>
          <p className="text-sm text-ink-soft">
            Showing {first}–{first + items.length - 1} of {total}
          </p>
          {items.map((item) => (
            <ItemCard key={`${item.kind}-${item.id}`} item={item} subject={subject} view={view} />
          ))}
        </>
      )}

      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between gap-3">
          {page > 1 ? (
            <Link href={pageHref(subject, view, stage, page - 1)} className="btn-quiet px-4 py-2 text-sm">
              ← Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-ink-soft tabular">
            Page {page} of {pages}
          </span>
          {page < pages ? (
            <Link href={pageHref(subject, view, stage, page + 1)} className="btn-quiet px-4 py-2 text-sm">
              Next →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}

/** A story with each blank's answer shown highlighted in place. */
function StoryWithAnswers({ markup }: { markup: string }) {
  return (
    <p className="text-sm text-ink whitespace-pre-line leading-relaxed">
      {markup.split(/(\[\[[^\]]*\]\])/).map((part, i) =>
        part.startsWith("[[") ? (
          <mark key={i} className="rounded bg-brand-tint px-1 font-semibold text-brand">
            {part.slice(2, -2)}
          </mark>
        ) : (
          part
        )
      )}
    </p>
  );
}

function ItemCard({ item, subject, view }: { item: PublishItem; subject: PublishSubject; view: PublishView }) {
  return (
    <article className="card p-5 space-y-4">
      {item.kind === "nvr" || item.kind === "vr" ? (
        <>
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm text-ink-soft">
              {[item.question.topic, item.question.subTopic, item.question.stage].filter(Boolean).join(" · ")}
            </p>
            <span className="chip bg-ground text-ink border-line-strong">ID {item.id}</span>
          </div>
          <ReportedQuestionBody q={item.question} subject={item.kind} />
        </>
      ) : (
        <>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold text-ink">{item.title}</h2>
              <p className="text-sm text-ink-soft">
                {item.stage ?? "No stage"} ·{" "}
                {item.kind === "comp"
                  ? `${item.questionCount} question${item.questionCount === 1 ? "" : "s"}`
                  : `${item.blankCount} blank${item.blankCount === 1 ? "" : "s"}`}
              </p>
            </div>
            <span className="flex shrink-0 flex-wrap gap-2">
              <span className="chip bg-ground text-ink border-line-strong">ID {item.id}</span>
              <Link
                href={item.kind === "story" ? `/admin/story-cloze/${item.id}` : "/admin/english"}
                className="text-sm font-medium text-brand hover:underline"
              >
                Open
              </Link>
            </span>
          </div>
          <details className="rounded-xl border border-line bg-ground/50 p-4">
            <summary className="cursor-pointer text-sm font-medium text-ink">Read the {item.kind === "comp" ? "passage" : "story"}</summary>
            <div className="mt-3">
              {item.kind === "comp" ? (
                <p className="text-sm text-ink whitespace-pre-line leading-relaxed">{item.story}</p>
              ) : (
                <StoryWithAnswers markup={item.markup} />
              )}
            </div>
          </details>
        </>
      )}
      <div className="pt-4 border-t border-line">
        <PublishActions subject={subject} id={item.id} view={view} />
      </div>
    </article>
  );
}
