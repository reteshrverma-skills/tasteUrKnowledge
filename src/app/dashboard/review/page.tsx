import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { DEFAULT_PROGRAMME, programmeOf } from "@/lib/programme";
import {
  REPORT_SUBJECTS,
  reportSubjectFrom,
  studentReports,
  type ReportSubject,
} from "@/lib/reported-questions";
import { ReportedQuestionBody } from "@/components/ReportedQuestionBody";
import { AnswerGif } from "../subject/AnswerGif";

/** Where each subject's answer sheets are. */
const SHEETS: Record<ReportSubject, string> = {
  maths: "/dashboard/subject/maths/review",
  vr: "/dashboard/subject/verbal/review",
  nvr: "/dashboard/subject/non-verbal/review",
};

const day = (date: Date) =>
  date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

function pageHref(reviewed: boolean, subject: ReportSubject) {
  return `/dashboard/review?${reviewed ? "tab=reviewed&" : ""}subject=${subject}`;
}

/**
 * Review (Grammar School): the questions this student reported as unclear from
 * their answer sheets. They wait under Request for Review, and move to
 * Reviewed (?tab=reviewed) once an admin marks them reviewed. Under
 * each, the subjects are tabs too (?subject=), latest report first.
 */
export default async function StudentReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; subject?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (programmeOf(session) !== DEFAULT_PROGRAMME) redirect("/dashboard");

  const params = await searchParams;
  const showReviewed = params.tab === "reviewed";
  const reports = await studentReports(session.userId);
  const requested = reports.filter((r) => !r.reviewed);
  const reviewed = reports.filter((r) => r.reviewed);
  const inTab = showReviewed ? reviewed : requested;
  const subjects = REPORT_SUBJECTS.map((s) => ({
    ...s,
    count: inTab.filter((r) => r.subject === s.key).length,
  }));
  // With no subject chosen, open the first one that has something in it.
  const subject = reportSubjectFrom(params.subject) ?? subjects.find((s) => s.count > 0)?.key ?? "maths";
  const subjectLabel = subjects.find((s) => s.key === subject)?.label;
  const shown = inTab.filter((r) => r.subject === subject);

  const tabs = [
    { label: "Request for Review", count: requested.length, href: pageHref(false, subject), active: !showReviewed },
    { label: "Reviewed", count: reviewed.length, href: pageHref(true, subject), active: showReviewed },
  ];

  return (
    <div className="min-h-screen bg-ground">
      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 space-y-5">
        <nav aria-label="Review" className="flex gap-1 border-b border-line">
          {tabs.map((t) => (
            <Link
              key={t.label}
              href={t.href}
              scroll={false}
              aria-current={t.active ? "page" : undefined}
              className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
                t.active ? "border-brand text-brand" : "border-transparent text-ink-soft hover:text-ink"
              }`}
            >
              {t.label} ({t.count})
            </Link>
          ))}
        </nav>

        <nav aria-label="Subject" className="flex flex-wrap gap-2">
          {subjects.map((s) => (
            <Link
              key={s.key}
              href={pageHref(showReviewed, s.key)}
              scroll={false}
              aria-current={s.key === subject ? "page" : undefined}
              className={`chip chip-lg border transition ${
                s.key === subject
                  ? "bg-brand text-white border-brand"
                  : "bg-surface text-ink border-line-strong hover:border-brand"
              }`}
            >
              {s.label} ({s.count})
            </Link>
          ))}
        </nav>

        {shown.length === 0 ? (
          <div className="card p-10 text-center">
            <p className="font-display text-lg font-semibold text-ink">
              {showReviewed
                ? `No reviewed ${subjectLabel} questions yet`
                : `No ${subjectLabel} questions waiting for review`}
            </p>
            <p className="text-ink-soft text-sm mt-1.5 max-w-md mx-auto">
              {showReviewed
                ? "Questions you reported move here once they have been checked."
                : "If an answer does not make sense, open your answer sheet and press “Answer not clear? Report it”."}
            </p>
          </div>
        ) : (
          shown.map((r) => (
            <article key={`${r.subject}-${r.rowId}`} className="card p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <p className="text-sm text-ink-soft">
                  {[r.question.topic, r.question.subTopic, r.question.stage].filter(Boolean).join(" · ")}
                </p>
                <span className="flex shrink-0 flex-wrap gap-2">
                  <span className="chip bg-ground text-ink border-line-strong">Question ID {r.question.id}</span>
                  <span className={`chip ${r.reviewed ? "bg-good-tint text-good" : "bg-fair-tint text-fair"}`}>
                    {r.reviewed ? "✓ Reviewed" : "⚑ Waiting for review"}
                  </span>
                </span>
              </div>

              <ReportedQuestionBody q={r.question} subject={r.subject} chosen={r.chosen} />

              <div className="pt-4 border-t border-line flex flex-wrap items-center justify-between gap-3 text-sm">
                <span className="text-ink-faint">Reported {day(r.at)}</span>
                <span className="flex flex-wrap items-center gap-4">
                  {r.testId !== null && (
                    <Link
                      href={`${SHEETS[r.subject]}/${r.testId}`}
                      className="font-medium text-brand hover:underline"
                    >
                      Open answer sheet
                    </Link>
                  )}
                  {/* Served by answer-sheet row, only to the student it belongs to. */}
                  {r.question.hasGif && <AnswerGif src={`/api/${r.subject}/gif/${r.rowId}`} />}
                </span>
              </div>
            </article>
          ))
        )}
      </main>
    </div>
  );
}
