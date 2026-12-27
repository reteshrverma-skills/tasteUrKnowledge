import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { programmeOf } from "@/lib/programme";
import { REPORT_SUBJECTS, reportSubjectFrom, type ReportSubject } from "@/lib/reported-questions";
import {
  REVIEW_PAGE_SIZE,
  REVIEW_STATUSES,
  NVR_ONLY_STATUSES,
  PUBLISHED_BANKS,
  reviewStatusFrom,
  reviewCounts,
  difficultyCounts,
  reviewFilterOptions,
  reviewQuestions,
  type BankQuestion,
  type ReviewFilter,
} from "@/lib/question-review";
import { ReportedQuestionBody } from "@/components/ReportedQuestionBody";
import { AnswerGif } from "@/app/dashboard/subject/AnswerGif";
import { QuestionReviewActions } from "./QuestionReviewActions";

type Params = { subject?: string; status?: string; stage?: string; topic?: string; subTopic?: string; id?: string; page?: string };

function pageHref(subject: ReportSubject, f: ReviewFilter, page = 1) {
  const q = new URLSearchParams({ subject });
  if (f.status !== "todo") q.set("status", f.status);
  if (f.id) q.set("id", String(f.id));
  if (f.stage) q.set("stage", f.stage);
  if (f.topic) q.set("topic", f.topic);
  if (f.subTopic) q.set("subTopic", f.subTopic);
  if (page > 1) q.set("page", String(page));
  return `/admin/review?${q}`;
}

const day = (date: Date) =>
  date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/**
 * Admin: go through the question banks one subject at a time and approve or
 * reject each question, with a reason for a rejection. To review / Approved /
 * Rejected split the bank; stage, topic and subtopic narrow it. A reviewed question
 * shows which admin reviewed it and when.
 */
export default async function AdminReviewPage({ searchParams }: { searchParams: Promise<Params> }) {
  const session = await getSession();
  if (!session || session.userType !== "ADMIN") redirect("/login");

  const params = await searchParams;
  const programme = programmeOf(session);
  const subject = reportSubjectFrom(params.subject) ?? "maths";

  // A question id searches that one question, whatever its stage, topic or status.
  const idText = params.id?.trim() ?? "";
  const id = /^\d{1,15}$/.test(idText) ? Number(idText) : null;

  const { stages, topics: allTopics } = await reviewFilterOptions(subject, programme, null);
  const stage = !id && params.stage && stages.includes(params.stage) ? params.stage : null;
  const { topics } = stage ? await reviewFilterOptions(subject, programme, stage) : { topics: allTopics };
  const topic = !id && params.topic && topics.includes(params.topic) ? params.topic : null;
  const { subTopics } = await reviewFilterOptions(subject, programme, stage, topic);
  const subTopic = !id && params.subTopic && subTopics.includes(params.subTopic) ? params.subTopic : null;

  const [counts, levels] = await Promise.all([
    reviewCounts(subject, programme, { stage, topic, subTopic, id }),
    difficultyCounts(subject, programme, { stage, topic, subTopic, id }),
  ]);
  // "reviewed" is the old address of the Approved tab. A searched id opens on its own tab.
  const asked = reviewStatusFrom(params.status) ?? (params.status === "reviewed" ? "approved" : "todo");
  const found = id ? REVIEW_STATUSES.find((st) => counts[st.key] > 0)?.key : undefined;
  const status = found ?? asked;
  const filter: ReviewFilter = { status, stage, topic, subTopic, id };

  const total = counts[status];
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
      <Link href="/admin/subjects" className="inline-block text-sm font-medium text-ink-soft hover:text-brand transition">
        ← Subjects
      </Link>
      <div className="card p-5 space-y-4">
        <div>
          <h1 className="font-display text-xl font-semibold text-ink">
            Review questions · {REPORT_SUBJECTS.find((s) => s.key === subject)?.label}
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            Check each question, its answer and explanation, then approve it or reject it with a reason.
          </p>
        </div>

        {/* One subject at a time, chosen on Subjects (/admin/subjects). */}
        <div className="flex flex-wrap items-end justify-between gap-4">
        {/* A plain GET form: choosing a stage or topic reloads the lists below it. */}
        <form action="/admin/review" method="get" className="flex flex-wrap items-end gap-3 mr-auto">
          <input type="hidden" name="subject" value={subject} />
          {status !== "todo" && <input type="hidden" name="status" value={status} />}
          <label className="text-sm">
            <span className="label">Question ID</span>
            <input
              type="search"
              name="id"
              inputMode="numeric"
              pattern="[0-9]*"
              defaultValue={idText}
              placeholder="e.g. 1234"
              className="field mt-1.5 w-32 tabular"
            />
          </label>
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
          <label className="text-sm">
            <span className="label">Subtopic</span>
            <select name="subTopic" defaultValue={subTopic ?? ""} className="field mt-1.5 min-w-56">
              <option value="">All subtopics</option>
              {subTopics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn-quiet px-4 py-2 text-sm">
            Show
          </button>
          {(stage || topic || subTopic || idText) && (
            <Link
              href={pageHref(subject, { status: id ? "todo" : status, stage: null, topic: null, subTopic: null })}
              className="text-sm font-medium text-brand hover:underline pb-2"
            >
              Clear
            </Link>
          )}
        </form>
          <div className="flex flex-col items-end gap-2">
            <nav aria-label="Status" className="flex flex-wrap gap-2">
              {REVIEW_STATUSES.filter((st) => PUBLISHED_BANKS.includes(subject) || !NVR_ONLY_STATUSES.includes(st.key)).map((st) => (
                <Link
                  key={st.key}
                  href={pageHref(subject, { ...filter, status: st.key })}
                  aria-current={st.key === status ? "page" : undefined}
                  className={chip(st.key === status)}
                >
                  {st.label} ({counts[st.key]})
                </Link>
              ))}
            </nav>
            <div aria-label="Difficulty" className="flex flex-wrap justify-end gap-2">
              {[
                { label: "Easy", n: levels.Easy, cls: "bg-good-tint text-good border-good/30" },
                { label: "Medium", n: levels.Medium, cls: "bg-fair-tint text-fair border-fair/30" },
                { label: "Hard", n: levels.Hard, cls: "bg-poor-tint text-poor border-poor/30" },
                { label: "Remain", n: levels.none, cls: "bg-ground text-ink-soft border-line-strong" },
              ]
                .filter((d) => d.label !== "Remain" || d.n > 0)
                .map((d) => (
                <span key={d.label} className={`chip chip-lg border tabular ${d.cls}`}>
                  {d.label} ({d.n})
                </span>
              ))}
            </div>
          </div>
        </div>

      </div>

      {questions.length === 0 ? (
        <div className="card p-12 text-center text-ink-soft">
          {idText
            ? `No ${REPORT_SUBJECTS.find((s) => s.key === subject)?.label} question with ID ${idText}.`
            : status === "todo"
            ? "Every question here has been reviewed."
            : `No ${status} questions here yet.`}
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
  return (
    <article className="card p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-ink-soft">{[q.topic, q.subTopic, q.stage].filter(Boolean).join(" · ")}</p>
        <span className="flex shrink-0 flex-wrap gap-2">
          <span className="chip bg-ground text-ink border-line-strong">ID {q.id}</span>
          {q.difficultyLevel && (
            <span className="chip bg-brand-tint text-brand">{q.difficultyLevel}</span>
          )}
          {q.status === "approved" && <span className="chip bg-good-tint text-good">✓ Approved</span>}
          {q.status === "published" && <span className="chip bg-good text-white">● Published</span>}
          {q.status === "rejected" && <span className="chip bg-poor-tint text-poor">✗ Rejected</span>}
        </span>
      </div>

      <ReportedQuestionBody q={q} subject={subject} />

      {q.rejectReason && (
        <div className="rounded-lg border border-poor/30 bg-poor-tint px-4 py-3 text-sm">
          <p className="font-semibold text-poor">Reason for rejecting</p>
          <p className="mt-1 text-ink whitespace-pre-line">{q.rejectReason}</p>
        </div>
      )}

      <div className="pt-4 border-t border-line space-y-3">
        {q.reviewedAt && (
          <p className="text-sm text-ink-soft">
            {q.status === "rejected" ? "Rejected" : "Approved"} by {q.reviewedBy ?? "a removed account"} ·{" "}
            {day(q.reviewedAt)}
          </p>
        )}
        <QuestionReviewActions
          subject={subject}
          questionId={q.id}
          status={q.status}
          rejectReason={q.rejectReason}
          difficulty={q.difficultyLevel}
          stage={q.stage}
          gif={q.hasGif ? <AnswerGif small src={`/api/admin/${subject}/${q.id}/gif`} /> : null}
        />
      </div>
    </article>
  );
}
