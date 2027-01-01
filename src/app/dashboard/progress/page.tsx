import Link from "next/link";
import { LIVE_TEST } from "@/lib/student-papers";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { mockMenuOpen } from "@/lib/mock-menu";
import { prisma } from "@/lib/prisma";
import { isSeniorStudent } from "@/lib/student-account";
import { DEFAULT_PROGRAMME, programmeOf } from "@/lib/programme";
import { canonicalCode, studentChoices, subjectsFor } from "@/lib/senior-subjects";
import { scoreStyle } from "@/lib/level-style";
import { loadSeniorHome } from "../SeniorHome";
import { ProfileCard, WelcomeCard } from "../StudentHome";
import { dailyProgress } from "./daily";
import { DailyChart } from "./DailyChart";
import { mockResults } from "./mock-results";
import { MockResults } from "./MockResults";
import { ProgressTabs } from "./ProgressTabs";
import { percent } from "../subjects/marks";

/**
 * Progress.
 *
 * Grammar School: under the layout's profile banner, two tabs. Practice
 * Progress has one panel per subject charting
 * the last month day by day - questions attempted and questions right.
 *
 * GCSE and A-Level: each subject chosen on My Profile with its exam board and
 * a summary of the tests loaded for it (testLoadALevel); "View details" opens
 * the subject's tests.
 */
export default async function ProgressPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.userType === "STUDENT" && programmeOf(session) === DEFAULT_PROGRAMME) {
    const { tab } = await searchParams;
    return <GrammarProgress session={session} tab={tab === "mock" ? "mock" : "practice"} />;
  }
  if (!isSeniorStudent(session)) redirect("/dashboard");

  const [{ card, programmeName }, choices, tests] = await Promise.all([
    loadSeniorHome(session),
    studentChoices(session.userId, session.programme),
    prisma.testLoadALevel.findMany({
      where: { studentId: session.userId, ...LIVE_TEST },
      select: { subject: true, testName: true, testDate: true, awardedMarks: true, totalMarks: true, uploadDate: true },
      orderBy: [{ testDate: "desc" }, { uploadDate: "desc" }],
    }),
  ]);

  const chosen = subjectsFor(session.programme).flatMap((subject) => {
    const choice = choices.find((c) => c.subjectCode === subject.code);
    const board = subject.boards.find((b) => b.code === choice?.boardCode);
    if (!board) return [];
    const own = tests.filter((t) => canonicalCode(session.programme, t.subject) === subject.code);
    const awarded = own.reduce((n, t) => n + t.awardedMarks, 0);
    const total = own.reduce((n, t) => n + t.totalMarks, 0);
    return [{ subject, board, tests: own, latest: own[0], overall: total ? percent(awarded, total) : null }];
  });

  return (
    <div className="min-h-screen bg-ground">
      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-6 items-start">
        <ProfileCard {...card} />
        <section className="space-y-4 min-w-0">
          <WelcomeCard eyebrow={`${programmeName.toUpperCase()} PROGRESS`} title="Your progress">
            How you are doing in each subject you chose on My Profile. Open one to see your test
            papers, marks question by question and how you are doing in each topic.
          </WelcomeCard>

          {chosen.length === 0 && (
            <div className="card p-5 text-sm text-ink-soft">
              You have not chosen any subjects yet.{" "}
              <Link href="/dashboard/profile" className="font-medium text-brand hover:underline">
                Choose them on My Profile
              </Link>
              .
            </div>
          )}

          {chosen.map(({ subject, board, tests: own, latest, overall }) => (
            <article key={subject.code} className="card p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="font-semibold text-ink">{subject.name}</h4>
                <span className="rounded-full bg-brand-tint px-2 py-0.5 text-xs font-medium text-brand">
                  {board.name} · {board.specCode}
                </span>
                {overall !== null && (
                  <span className={`rounded-full border px-2 py-0.5 text-xs font-medium tabular ${scoreStyle(overall)}`}>
                    Overall {overall}%
                  </span>
                )}
              </div>
              <dl className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                <div>
                  <dt className="text-ink-faint text-xs">Tests loaded</dt>
                  <dd className="font-semibold text-ink tabular">{own.length}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-ink-faint text-xs">Latest test</dt>
                  <dd className="text-ink truncate">
                    {!latest
                      ? "None yet"
                      : latest.totalMarks > 0
                        ? `${latest.testName} · ${latest.awardedMarks}/${latest.totalMarks} (${percent(latest.awardedMarks, latest.totalMarks)}%)`
                        : `${latest.testName} · marks not loaded yet`}
                  </dd>
                </div>
              </dl>
              <Link
                href={`/dashboard/subjects/${subject.code}`}
                className="mt-4 inline-block btn-primary px-3.5 py-1.5 text-sm"
              >
                View details
              </Link>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}

async function GrammarProgress({
  session,
  tab,
}: {
  session: NonNullable<Awaited<ReturnType<typeof getSession>>>;
  tab: "practice" | "mock";
}) {
  const [daily, mocks, menuOpen] = await Promise.all([
    dailyProgress(session.userId),
    mockResults(session.userId),
    mockMenuOpen(session),
  ]);
  return (
    <div className="min-h-screen bg-ground">
      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6">
        <ProgressTabs
          initial={tab}
          practice={
            <div className="grid gap-5 md:grid-cols-2">
              {daily.map((d) => (
                <DailyChart key={d.subject} subject={d.subject} points={d.points} />
              ))}
            </div>
          }
          mock={<MockResults results={mocks} menuOpen={menuOpen} />}
        />
      </main>
    </div>
  );
}
