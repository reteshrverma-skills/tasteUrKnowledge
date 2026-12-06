import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { programmeOf } from "@/lib/programme";
import { REPORT_SUBJECTS, reportSubjectFrom, type ReportSubject } from "@/lib/reported-questions";
import {
  REVIEW_PAGE_SIZE,
  reviewCounts,
  reviewFilterOptions,
  reviewQuestions,
  type BankQuestion,
  type ReviewFilter,
} from "@/lib/question-review";
import { ReportedQuestionBody } from "@/components/ReportedQuestionBody";
import { AnswerGif } from "@/app/dashboard/subject/AnswerGif";
import { QuestionReviewButton } from "./QuestionReviewButton";

type Params = { subject?: string; status?: string; stage?: string; topic?: string; page?: string };

function pageHref(subject: ReportSubject, f: ReviewFilter, page = 1) {
  const q = new URLSearchParams({ subject });
  if (f.reviewed) q.set("status", "reviewed");
  if (f.stage) q.set("stage", f.stage);
  if (f.topic) q.set("topic", f.topic);
  if (page > 1) q.set("page", String(page));
  return `/admin/review?${q}`;
}

const day = (date: Date) =>
  date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/**
 * Admin: go through the question banks one subject at a time and mark each
 * question reviewed. To review / Reviewed split the bank; stage and topic
 * narrow it. A reviewed question shows which admin reviewed it and when.
 */
export default async function AdminReviewPage({ searchParams }: { searchParams: Promise<Params> }) {
  const session = await getSession();
  if (!session || session.userType !== "ADMIN") redirect("/login");

  const params = await searchParams;
  const programme = programmeOf(session);
  const subject = reportSubjectFrom(params.subject) ?? "maths";

  const { stages, topics: allTopics } = await reviewFilterOptions(subject, programme, null);
  const stage = params.stage && stages.includes(params.stage) ? params.stage : null;
  const { topics } = stage ? await reviewFilterOptions(subject, programme, stage) : { topics: allTopics };
  const topic = params.topic && topics.includes(params.topic) ? params.topic : null;
  const filter: ReviewFilter = { reviewed: params.status === "reviewed", stage, topic };

  const counts = await reviewCounts(subject, programme, { stage, topic });
  const total = filter.reviewed ? counts.reviewed : counts.toReview;
  const pages = Math.max(1, Math.ceil(total / REVIEW_PAGE_SIZE));
  const page = Math.min(Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1), pages);
  const questions = await reviewQuestions(subject, programme, filter, page);

  const chip = (active: boolean) =>
    `chip chip-lg border transition ${
      active ? "bg-brand text-white border-brand" : "bg-surface text-ink border-line-strong hover:border-brand"
    }`;
  const first = (page - 1) * REVIEW_PAGE_SIZE + 1;

  return (
    <>
      <div className="card p-5 space-y-4">
        <div>
          <h1 className="font-display text-xl font-semibold text-ink">Review questions</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Check each question, its answer and explanation, then mark it reviewed.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Subject" className="flex flex-wrap gap-2">
            {REPORT_SUBJECTS.map((s) => (
              <Link
                key={s.key}
                href={pageHref(s.key, { reviewed: filter.reviewed, stage: null, topic: null })}
                aria-current={s.key === subject ? "page" : undefined}
                className={chip(s.key === subject)}
              >
                {s.label}
              </Link>
            ))}
          </nav>
          <nav aria-label="Status" className="flex flex-wrap gap-2">
            <Link
              href={pageHref(subject, { ...filter, reviewed: false })}
              aria-current={!filter.reviewed ? "page" : undefined}
              className={chip(!filter.reviewed)}
            >
              To review ({counts.toReview})
            </Link>
            <Link
              href={pageHref(subject, { ...filter, reviewed: true })}
              aria-current={filter.reviewed ? "page" : undefined}
              className={chip(filter.reviewed)}
            >
              Reviewed ({counts.reviewed})
            </Link>
          </nav>
        </div>

        {/* A plain GET form: choosing a stage reloads the topics for it. */}
        <form action="/admin/review" method="get" className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="subject" value={subject} />
          {filter.reviewed && <input type="hidden" name="status" value="reviewed" />}
          <label className="text-sm">
            <span className="label">Stage</span>
            <select name="stage" defaultValue={stage ?? ""} className="field mt-1.5 min-w-40">
              <option value="">All stages</option>
              {stages.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="label">Topic</span>
            <select name="topic" defaultValue={topic ?? ""} className="field mt-1.5 min-w-56">
              <option value="">All topics</option>
              {topics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn-quiet px-4 py-2 text-sm">
            Show
          </button>
          {(stage || topic) && (
            <Link
              href={pageHref(subject, { reviewed: filter.reviewed, stage: null, topic: null })}
              className="text-sm font-medium text-brand hover:underline pb-2"
            >
              Clear
            </Link>
          )}
        </form>
      </div>

      {questions.length === 0 ? (
        <div className="card p-12 text-center text-ink-soft">
          {filter.reviewed ? "No reviewed questions here yet." : "Every question here has been reviewed."}
        </div>
      ) : (
        <>
          <p className="text-sm text-ink-soft">
            Showing {first}–{first + questions.length - 1} of {total}
          </p>
          {questions.map((q) => (
            <QuestionCard key={`${subject}-${q.id}`} q={q} subject={subject} />
          ))}
        </>
      )}

      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between gap-3">
          {page > 1 ? (
            <Link href={pageHref(subject, filter, page - 1)} className="btn-quiet px-4 py-2 text-sm">
              ← Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-ink-soft tabular">
            Page {page} of {pages}
          </span>
          {page < pages ? (
            <Link href={pageHref(subject, filter, page + 1)} className="btn-quiet px-4 py-2 text-sm">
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

function QuestionCard({ q, subject }: { q: BankQuestion; subject: ReportSubject }) {
  const reviewed = q.reviewedAt !== null;
  return (
    <article className="card p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-ink-soft">{[q.topic, q.subTopic, q.stage].filter(Boolean).join(" · ")}</p>
        <span className="flex shrink-0 flex-wrap gap-2">
          <span className="chip bg-ground text-ink border-line-strong">ID {q.id}</span>
          {reviewed && <span className="chip bg-good-tint text-good">✓ Reviewed</span>}
        </span>
      </div>

      <ReportedQuestionBody q={q} subject={subject} />

      <div className="pt-4 border-t border-line flex flex-wrap items-center gap-3">
        <QuestionReviewButton subject={subject} questionId={q.id} reviewed={reviewed} />
        {q.hasGif && <AnswerGif src={`/api/admin/${subject}/${q.id}/gif`} />}
        {q.reviewedAt && (
          <span className="ml-auto text-sm text-ink-soft">
            Reviewed by {q.reviewedBy ?? "a removed account"} · {day(q.reviewedAt)}
          </span>
        )}
      </div>
    </article>
  );
}
