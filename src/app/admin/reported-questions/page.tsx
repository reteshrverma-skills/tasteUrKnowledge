import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { programmeOf } from "@/lib/programme";
import {
  REPORT_SUBJECTS,
  REPORTS_PAGE_SIZE,
  openReportCounts,
  reportSubjectFrom,
  reportedQuestions,
  type ReportSubject,
  type ReportedQuestion,
} from "@/lib/reported-questions";
import { ReportedQuestionBody } from "@/components/ReportedQuestionBody";
import { AnswerGif } from "@/app/dashboard/subject/AnswerGif";
import { MAX_RESPONSE_LENGTH, reportEmailParts, reportEmailQuestion, reportEmailSubject } from "@/lib/report-email";
import { EmailParent } from "./EmailParent";
import { ReviewButton } from "./ReviewButton";

function pageHref(subject: ReportSubject, reviewed: boolean) {
  return `/admin/reported-questions?subject=${subject}${reviewed ? "&status=reviewed" : ""}`;
}

/**
 * Admin: the questions students reported as unclear from their answer sheets,
 * one subject at a time, latest first. Each shows the question with its answer
 * and explanation, and who reported it, with Email parent to send a response;
 * Mark as reviewed takes it off the list.
 */
export default async function ReportedQuestionsPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string; status?: string }>;
}) {
  const session = await getSession();
  if (!session || session.userType !== "ADMIN") redirect("/login");

  const params = await searchParams;
  const reviewed = params.status === "reviewed";
  const programme = programmeOf(session);
  const counts = await openReportCounts(programme);
  // With no subject chosen, open the first one that has something waiting.
  const subject =
    reportSubjectFrom(params.subject) ?? REPORT_SUBJECTS.find((s) => counts[s.key] > 0)?.key ?? "maths";
  const { total, questions } = await reportedQuestions(subject, programme, reviewed);

  const chip = (active: boolean) =>
    `chip chip-lg border transition ${
      active ? "bg-brand text-white border-brand" : "bg-surface text-ink border-line-strong hover:border-brand"
    }`;

  return (
    <>
      <div className="card p-5 space-y-4">
        <div>
          <h1 className="font-display text-xl font-semibold text-ink">Reported questions</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Questions students reported as unclear from their answer sheets, latest first.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Subject" className="flex flex-wrap gap-2">
            {REPORT_SUBJECTS.map((s) => (
              <Link
                key={s.key}
                href={pageHref(s.key, reviewed)}
                aria-current={s.key === subject ? "page" : undefined}
                className={chip(s.key === subject)}
              >
                {s.label}
                {counts[s.key] > 0 && ` · ${counts[s.key]} to review`}
              </Link>
            ))}
          </nav>
          <nav aria-label="Status" className="flex flex-wrap gap-2">
            <Link
              href={pageHref(subject, false)}
              aria-current={!reviewed ? "page" : undefined}
              className={chip(!reviewed)}
            >
              To review
            </Link>
            <Link
              href={pageHref(subject, true)}
              aria-current={reviewed ? "page" : undefined}
              className={chip(reviewed)}
            >
              Reviewed
            </Link>
          </nav>
        </div>
      </div>

      {questions.length === 0 ? (
        <div className="card p-12 text-center text-ink-soft">
          {reviewed ? "No reviewed questions yet." : "Nothing to review in this subject."}
        </div>
      ) : (
        questions.map((q) => <QuestionCard key={`${subject}-${q.id}`} q={q} subject={subject} reviewed={reviewed} />)
      )}

      {total > REPORTS_PAGE_SIZE && (
        <p className="text-sm text-ink-soft">
          Showing the latest {REPORTS_PAGE_SIZE} of {total}.
        </p>
      )}
    </>
  );
}

function QuestionCard({
  q,
  subject,
  reviewed,
}: {
  q: ReportedQuestion;
  subject: ReportSubject;
  reviewed: boolean;
}) {
  return (
    <article className="card p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-ink-soft">{[q.topic, q.subTopic, q.stage].filter(Boolean).join(" · ")}</p>
        <span className="chip shrink-0 bg-ground text-ink border-line-strong">ID {q.id}</span>
      </div>

      <ReportedQuestionBody q={q} subject={subject} />

      <div className="pt-4 border-t border-line text-sm">
        <p className="font-semibold text-fair">
          ⚑ {q.reports.length} {q.reports.length === 1 ? "report" : "reports"}
        </p>
        <ul className="mt-1 space-y-1.5 text-ink-soft">
          {q.reports.map((r) => (
            <li key={r.rowId} className="flex flex-wrap items-center gap-x-3">
              <span>
                {r.student} · {r.chosen ? `chose ${r.chosen}` : "not answered"}
                {r.at &&
                  ` · ${r.at.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`}
              </span>
              {!r.parent && <span className="text-ink-faint">No parent email</span>}
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <ReviewButton subject={subject} questionId={q.id} reviewed={reviewed} />
        {subject === "nvr" && (
          <Link href={`/admin/nvr/question?id=${q.id}`} className="btn-quiet px-4 py-2 text-sm">
            Change stage or answer
          </Link>
        )}
        {q.hasGif && <AnswerGif src={`/api/admin/${subject}/${q.id}/gif`} />}
        <div className="ml-auto flex flex-wrap items-center justify-end gap-3">
          {q.reports.map(
            (r) =>
              r.parent && (
                <EmailParent
                  key={r.rowId}
                  // With several reports, each button says whose parent it is for.
                  label={q.reports.length > 1 ? `Email ${r.child}'s parent` : "Email parent"}
                  subject={subject}
                  rowId={r.rowId}
                  parent={r.parent}
                  mailSubject={reportEmailSubject(subject, q.id)}
                  {...reportEmailParts(r.parent.name, r.child, reportEmailQuestion(subject, q, r.chosen))}
                  maxLength={MAX_RESPONSE_LENGTH}
                />
              )
          )}
        </div>
      </div>
    </article>
  );
}
