import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession, isReviewer } from "@/lib/auth";
import { programmeOf } from "@/lib/programme";
import {
  DIFFICULTY_ORDER,
  allowedLevels,
  canAccessLevel,
  difficultyStyle,
  scoreStyle,
} from "@/lib/student";
import { levelButtonStyle } from "@/lib/level-style";
import { studentStories } from "@/lib/story-cloze";
import { LevelLabel } from "../subject/LevelIcon";
import { WithProfileCard } from "../ProfileColumn";
import { SubjectHeader } from "../StudentHome";

/**
 * Story Cloze (English), laid out like the comprehension list: the header,
 * ← English with the stage chips centred, then the stories at the chosen
 * stage, each with the student's last three scores.
 */
export default async function StoriesPage({ searchParams }: { searchParams: Promise<{ level?: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login");
  const { level: requested } = await searchParams;

  const [access, reviewer] = await Promise.all([allowedLevels(session), isReviewer(session)]);
  const stories = await studentStories(programmeOf(session), access, session.userId, reviewer);
  // Every stage the student has open, so the row matches Comprehension even
  // where a stage has no stories yet.
  const levels = DIFFICULTY_ORDER.filter((l) => canAccessLevel(access, l));
  const active =
    levels.find((l) => l.toLowerCase() === requested?.toLowerCase()) ??
    levels.find((l) => stories.some((s) => s.stage === l)) ??
    levels[0];
  const shown = stories.filter((s) => s.stage === active);

  return (
    <div className="min-h-screen bg-ground">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6">
        <WithProfileCard subject="English">
          <SubjectHeader title="Story Cloze" level={active}>
            Drag the right word into each blank - or tap a word, then the blank. Some words don&apos;t fit anywhere, and
            you get one more try at any you get wrong.
          </SubjectHeader>

          {levels.length === 0 ? (
            <div className="card p-12 text-center">
              <p className="font-display text-lg font-semibold text-ink">Nothing here yet</p>
              <p className="text-ink-soft text-sm mt-1.5">Ask your teacher to unlock a stage for you.</p>
              <Link href="/dashboard/subject/English" className="btn-primary inline-block mt-6 px-5 py-2.5">
                Back to English
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-6 flex flex-col gap-3 md:grid md:grid-cols-[1fr_auto_1fr] md:items-center">
                <Link
                  href="/dashboard/subject/English"
                  className="self-start md:justify-self-start btn-quiet px-3.5 py-2 text-sm"
                >
                  ← English
                </Link>
                <div className="flex flex-wrap justify-center gap-2" aria-label="Stage">
                  {levels.map((level) => {
                    const isActive = level === active;
                    return (
                      <Link
                        key={level}
                        href={`/dashboard/stories?level=${encodeURIComponent(level)}`}
                        aria-current={isActive ? "true" : undefined}
                        className={`chip chip-lg border transition inline-flex items-center gap-1.5 ${
                          isActive
                            ? "bg-brand text-white border-brand shadow-sm"
                            : `${difficultyStyle(level)} hover:brightness-[0.97]`
                        }`}
                      >
                        <LevelLabel level={level} />
                      </Link>
                    );
                  })}
                </div>
              </div>

              <section>
                <div className="flex items-center gap-2.5 mb-3">
                  <span className="text-xs text-ink-faint tabular">
                    {shown.length} {shown.length === 1 ? "story" : "stories"} at {active}
                  </span>
                  <span className="flex-1 h-px bg-line" aria-hidden="true" />
                </div>

                {shown.length === 0 ? (
                  <div className="card p-10 text-center text-sm text-ink-soft">
                    No stories at {active} yet - check back soon.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-2">
                    {shown.map((s) => (
                      <div
                        key={s.id}
                        className="card-quiet group relative flex items-stretch gap-2 px-3 py-2.5 transition hover:border-brand/40 hover:shadow-sm"
                      >
                        <div className="flex-1 min-w-0 flex flex-col justify-center gap-1.5">
                          <Link
                            href={`/dashboard/stories/${s.id}`}
                            className="font-display font-semibold text-ink group-hover:text-brand transition truncate after:absolute after:inset-0"
                          >
                            {s.title}{" "}
                            <span className="font-sans font-normal text-sm text-ink-faint tabular">{s.blanks}</span>
                          </Link>
                          <span className="relative z-10 flex flex-wrap items-center gap-1 empty:hidden">
                            {s.recent.map((r) => (
                              <Link
                                key={r.id}
                                href={`/dashboard/stories/review/${r.id}`}
                                title="Review this go"
                                className={`relative z-10 chip ${scoreStyle(r.percentage)} hover:brightness-95 transition`}
                              >
                                {r.percentage}%
                              </Link>
                            ))}
                          </span>
                        </div>
                        <span
                          aria-hidden="true"
                          className={`btn-primary shrink-0 self-stretch flex items-center px-3 text-xs whitespace-nowrap ${levelButtonStyle(
                            s.stage
                          )}`}
                        >
                          Play
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </WithProfileCard>
      </div>
    </div>
  );
}
