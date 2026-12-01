import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { answerCounts } from "@/lib/answer-counts";
import { dailyProgress } from "@/app/dashboard/progress/daily";
import { DailyChart } from "@/app/dashboard/progress/DailyChart";
import { mockResults } from "@/app/dashboard/progress/mock-results";
import { MockResults } from "@/app/dashboard/progress/MockResults";
import { ProgressTabs } from "@/app/dashboard/progress/ProgressTabs";
import { childrenOf } from "../parent-home";

const SUBJECTS = ["English", "Maths", "Verbal", "Non-Verbal"] as const;

/**
 * Progress for one of the parent's children, picked with ?child=: questions
 * attempted and accuracy per subject, then the same two tabs the child sees -
 * Practice Progress (the last 30 days per subject) and Mock Test Progress.
 * Only the parent's own children can be shown.
 */
export default async function ParentProgressPage({
  searchParams,
}: {
  searchParams: Promise<{ child?: string; tab?: string }>;
}) {
  const session = await getSession();
  if (!session || session.userType !== "PARENT") redirect("/login");

  const { child: childParam, tab } = await searchParams;
  const kids = await childrenOf(session.userId);

  if (kids.length === 0) {
    return (
      <Frame>
        <div className="card p-10 text-center">
          <p className="font-display text-lg font-semibold text-ink">No children on your account yet</p>
          <Link href="/parent/children" className="btn-primary inline-block mt-6 px-5 py-2.5">
            Add a child
          </Link>
        </div>
      </Frame>
    );
  }

  const child = kids.find((k) => String(k.studentId) === childParam) ?? kids[0];
  const initialTab = tab === "mock" ? "mock" : "practice";
  const [counts, daily, mocks] = await Promise.all([
    answerCounts(child.studentId),
    dailyProgress(child.studentId),
    mockResults(child.studentId),
  ]);

  return (
    <Frame>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-semibold text-ink">{child.name}&apos;s progress</h2>
        {kids.length > 1 && (
          <nav aria-label="Child" className="flex flex-wrap gap-2">
            {kids.map((k) => {
              const active = k.studentId === child.studentId;
              return (
                <Link
                  key={k.studentId}
                  href={`/parent/progress?child=${k.studentId}${initialTab === "mock" ? "&tab=mock" : ""}`}
                  aria-current={active ? "page" : undefined}
                  className={`chip chip-lg border transition ${
                    active ? "bg-brand text-white border-brand" : "bg-surface text-ink border-line-strong hover:border-brand"
                  }`}
                >
                  {k.name}
                </Link>
              );
            })}
          </nav>
        )}
      </div>

      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {SUBJECTS.map((name) => {
          const { total, correct } = counts[name];
          return (
            <div key={name} className="card px-4 py-3">
              <dt className="text-xs text-ink-soft">{name}</dt>
              <dd className="mt-0.5 font-display text-xl font-semibold text-brand tabular">
                {total > 0 ? `${Math.round((correct / total) * 100)}%` : "—"}
              </dd>
              <dd className="text-xs text-ink-soft tabular">
                {total > 0 ? `${total.toLocaleString()} attempted` : "Not started"}
              </dd>
            </div>
          );
        })}
      </dl>

      {/* Keyed by child so switching children starts on the chosen tab afresh. */}
      <ProgressTabs
        key={child.studentId}
        initial={initialTab}
        practice={
          <div className="grid gap-5 md:grid-cols-2">
            {daily.map((d) => (
              <DailyChart key={d.subject} subject={d.subject} points={d.points} />
            ))}
          </div>
        }
        mock={<MockResults results={mocks} links={false} />}
      />
    </Frame>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-ground">
      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 space-y-5">{children}</main>
    </div>
  );
}
