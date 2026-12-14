import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { scoreStyle } from "@/lib/level-style";
import { storyAttemptReview } from "@/lib/story-cloze";

const when = (d: Date) =>
  d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });

/** A finished Story Fill-in: the story with the student's words, and every answer with its reason. */
export default async function StoryReviewPage({ params }: { params: Promise<{ attemptId: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login");
  const { attemptId } = await params;
  if (!/^\d{1,18}$/.test(attemptId)) notFound();
  const r = await storyAttemptReview(BigInt(attemptId), session.userId);
  if (!r) notFound();

  const pct = Math.round((r.score / Math.max(1, r.total)) * 100);
  const byNo = new Map(r.blanks.map((b) => [b.blankNo, b]));

  return (
    <div className="min-h-screen bg-ground">
      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 space-y-4">
        <Link
          href={`/dashboard/stories?level=${encodeURIComponent(r.stage)}`}
          className="inline-block btn-quiet px-3.5 py-2 text-sm"
        >
          ← Story Fill-in
        </Link>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem] items-start">
          <section className="card p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="font-display text-xl font-semibold text-ink">{r.title}</h1>
              <span className="rounded-full bg-brand-tint px-2.5 py-0.5 text-xs font-medium text-brand">{r.stage}</span>
            </div>
            <p className="text-xs text-ink-faint">Played {when(r.submittedAt)}</p>
            <p className="text-base leading-9 text-ink whitespace-pre-line">
              {r.segments.map((seg, i) => {
                if ("text" in seg) return <span key={i}>{seg.text}</span>;
                const b = byNo.get(seg.blank);
                return (
                  <span
                    key={i}
                    className={`inline-flex items-center gap-1 align-baseline mx-0.5 rounded-md border px-2 py-0.5 font-medium ${
                      b?.right ? "border-good bg-good-tint text-good" : "border-poor bg-poor-tint text-poor"
                    }`}
                  >
                    <span className="text-xs opacity-70">({seg.blank})</span>
                    {b?.right ? (
                      b.yourWord
                    ) : (
                      <>
                        <s className="opacity-70">{b?.yourWord ?? "—"}</s> <span className="text-good">{b?.answer}</span>
                      </>
                    )}
                  </span>
                );
              })}
            </p>
          </section>

          <aside className="card p-5 space-y-4 lg:sticky lg:top-20">
            <div className="text-center space-y-1">
              <span className={`inline-block rounded-full border px-4 py-1 text-lg font-semibold tabular ${scoreStyle(pct)}`}>
                {r.score}/{r.total} · {pct}%
              </span>
              {r.retried && r.firstScore !== r.score && (
                <p className="text-xs text-ink-faint">
                  First try: {r.firstScore}/{r.total}
                </p>
              )}
            </div>
            <ol className="space-y-2 text-sm">
              {r.blanks.map((b) => (
                <li key={b.blankNo} className="rounded-lg border border-line p-2.5">
                  <p>
                    <span className="text-ink-faint">({b.blankNo})</span>{" "}
                    <strong className={b.right ? "text-good" : "text-poor"}>{b.answer}</strong>
                    {!b.right && <span className="text-ink-faint"> - you put {b.yourWord ?? "nothing"}</span>}
                    {b.right && !b.rightFirst && <span className="text-ink-faint"> - right on the second try</span>}
                  </p>
                  {b.explanation && <p className="mt-0.5 text-ink-soft">{b.explanation}</p>}
                </li>
              ))}
            </ol>
            <Link href={`/dashboard/stories/${r.storyId}`} className="btn-primary block w-full py-2.5 text-sm text-center">
              Play again
            </Link>
          </aside>
        </div>
      </main>
    </div>
  );
}
