import { sanitiseFigure } from "@/lib/nvr";
import type { QuestionContent, ReportSubject } from "@/lib/reported-questions";
import { FigureScale, OptionFigure, StemFigure } from "@/components/NvrFigures";
import { QuotedText } from "@/components/QuotedText";
import { presentOptions } from "@/app/dashboard/subject/TestReview";

/**
 * A reported question with its options, correct answer and explanation, for
 * the admin's list and the student's Review page. With `chosen` (the student's
 * own answer, null when skipped) that option is marked, and only it gets a
 * "why not"; without it every wrong option does.
 */
export function ReportedQuestionBody({
  q,
  subject,
  chosen,
}: {
  q: QuestionContent;
  subject: ReportSubject;
  chosen?: string | null;
}) {
  const figures = subject === "nvr";
  // Figures become live markup, so they are stripped here as everywhere else.
  const stem = sanitiseFigure(q.figure);
  const options = presentOptions(q.options).map((o) => ({
    ...o,
    content: figures ? sanitiseFigure(o.content) : o.content,
  }));
  const whyWrong = chosen === undefined ? q.whyWrong : q.whyWrong.filter((w) => w.letter === chosen);

  return (
    <>
      <p className="font-semibold text-ink">
        <QuotedText text={q.quest} />
      </p>

      <FigureScale>
        {stem && <StemFigure markup={stem} />}
        <ul className={figures ? "grid grid-cols-2 sm:grid-cols-4 gap-2.5" : "space-y-1.5"}>
          {options.map((o) => {
            const isRight = o.label === q.answer;
            const isChosen = o.label === chosen;
            const tone = isRight
              ? "border-green-500 bg-green-50 text-green-900"
              : isChosen
              ? "border-red-400 bg-red-50 text-red-900"
              : "border-line text-ink-soft";
            const tag = isRight ? "Correct answer" : isChosen ? "Your answer" : null;
            return figures ? (
              <li key={o.label} className={`flex flex-col items-center gap-2 p-3 rounded-xl border ${tone}`}>
                <OptionFigure markup={o.content} />
                <span className="text-xs font-semibold">
                  {o.label}
                  {tag && ` · ${tag}`}
                </span>
              </li>
            ) : (
              <li key={o.label} className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${tone}`}>
                <strong>{o.label}:</strong>
                <span className="flex-1">{o.content}</span>
                {tag && <span className="text-xs font-semibold">{tag}</span>}
              </li>
            );
          })}
        </ul>
      </FigureScale>

      <div className="text-sm text-ink-soft space-y-2">
        <p>
          <strong className="text-ink">Why{q.answer ? ` ${q.answer}` : ""}:</strong>{" "}
          {q.explanation?.trim() || "No explanation for this question."}
        </p>
        {whyWrong.map((w) => (
          <p key={w.letter}>
            <strong className="text-ink">Why not {w.letter}:</strong> {w.text}
          </p>
        ))}
      </div>
    </>
  );
}
