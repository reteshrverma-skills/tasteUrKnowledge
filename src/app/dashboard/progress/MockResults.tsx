import Link from "next/link";
import { scoreStyle } from "@/lib/level-style";
import type { MockResult } from "./mock-results";
import { MockChart, type MockPoint } from "./MockChart";

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

/**
 * Mock test results on Progress: a line chart of the scores over time, then
 * each finished paper, newest first. `links` adds the student's own links to
 * the Mock Test page and each paper's results; a parent's view leaves them out.
 */
export function MockResults({ results, links = true, menuOpen = true }: { results: MockResult[]; links?: boolean; menuOpen?: boolean }) {
  const points: MockPoint[] = [...results].reverse().map((r) => ({
    name: r.name,
    date: r.completedAt.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }),
    scores: {
      Overall: pct(r.marks, r.total),
      ...Object.fromEntries(
        r.subjects.map((s) => [s.name, pct(s.correct, s.total)]),
      ),
    },
  }));

  return (
    <section className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="font-semibold text-ink">Mock test results</h3>
        {links && menuOpen && (
          <Link
            href="/dashboard/mock-tests"
            className="text-sm font-medium text-brand hover:underline"
          >
            All mock tests
          </Link>
        )}
      </div>

      {results.length === 0 ? (
        <p className="mt-3 rounded-lg bg-ground px-4 py-5 text-center text-sm text-ink-soft">
          No mock tests finished yet.
        </p>
      ) : (
        <>
          <MockChart points={points} />
          <ul className="mt-5 pt-4 border-t border-line divide-y divide-line">
            {results.map((r) => {
              const overall = pct(r.marks, r.total);
              return (
                <li
                  key={r.id}
                  className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 md:flex-row md:items-center"
                >
                  <div className="min-w-0 md:w-64 md:shrink-0">
                    <p className="font-medium text-ink truncate">{r.name}</p>
                    <p className="text-xs text-ink-faint">
                      {r.completedAt.toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                  </div>

                  <span
                    className={`self-start md:self-center shrink-0 rounded-full border px-3 py-1 text-sm font-semibold tabular ${scoreStyle(overall)}`}
                  >
                    {r.marks}/{r.total} · {overall}%
                  </span>

                  <dl className="flex flex-1 flex-wrap gap-x-5 gap-y-1 text-sm">
                    {r.subjects.map((s) => (
                      <div key={s.name} className="flex items-baseline gap-1.5">
                        <dt className="text-ink-soft">{s.name}</dt>
                        <dd className="font-semibold text-ink tabular">
                          {s.correct}/{s.total}
                          <span className="ml-1 font-normal text-ink-faint">
                            ({pct(s.correct, s.total)}%)
                          </span>
                        </dd>
                      </div>
                    ))}
                  </dl>

                  {links && (
                    <Link
                      href={`/quiz/mock/${r.id}`}
                      className="shrink-0 self-start md:self-center btn-quiet px-3.5 py-1.5 text-sm"
                    >
                      See results
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
