import Link from "next/link";
import { WelcomeCard } from "@/app/dashboard/StudentHome";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { programmeOf } from "@/lib/programme";
import { difficultyStyle } from "@/lib/level-style";
import { availableNvrLevels, nvrTopicsForLevel } from "@/lib/nvr";
import { LevelLabel } from "@/app/dashboard/subject/LevelIcon";
import { NvrIdSearch } from "./NvrIdSearch";

/**
 * Admin view of the Non-Verbal bank: difficulty chips at the top, then each
 * topic at that level. A topic opens its questions with the answer key.
 */
export default async function AdminNvrPage({
  searchParams,
}: {
  searchParams: Promise<{ level?: string }>;
}) {
  const session = await getSession();
  // Only this programme's content: Grammar School, GCSE or A-Level.
  const programme = programmeOf(session);
  if (!session || session.userType !== "ADMIN") redirect("/login");

  const { level: requestedLevel } = await searchParams;

  // Every level with questions behind it - the admin is not gated by level.
  // Admins browse every question, approved or not.
  const levels = await availableNvrLevels(programme, true);
  const activeLevel =
    levels.find((l) => l.toLowerCase() === requestedLevel?.toLowerCase()) ??
    levels[0];

  const topics = activeLevel ? await nvrTopicsForLevel(programme, activeLevel, true) : [];

  return (
    <>
      <Link href="/admin" className="inline-block text-sm font-medium text-ink-soft hover:text-brand transition">
        ← Back to dashboard
      </Link>
      <WelcomeCard eyebrow="CONTENT" title="Non-Verbal Reasoning">
        Browse questions by stage and topic, with their database IDs.
      </WelcomeCard>

      <div className="space-y-6">
        <div className="card p-5">
          <NvrIdSearch />
        </div>
        {levels.length === 0 ? (
          <div className="card p-12 text-center text-ink-soft">
            No Non-Verbal questions in the bank yet.
          </div>
        ) : (
          <>
            <div>
              <h2 className="eyebrow mb-2.5">Stage</h2>
              <div className="flex flex-wrap gap-2">
                {levels.map((level) => {
                  const isActive = level === activeLevel;
                  return (
                    <Link
                      key={level}
                      href={`/admin/nvr?level=${encodeURIComponent(level)}`}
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

            <div>
              <h2 className="eyebrow mb-2.5">Topic</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {topics.map((topic) => (
                  <Link
                    key={topic.topic}
                    href={`/admin/nvr/topic?${new URLSearchParams({
                      level: activeLevel,
                      topic: topic.topic,
                    })}`}
                    className="card group p-5 transition hover:-translate-y-0.5 hover:shadow-lg"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-display text-lg font-semibold text-ink group-hover:text-brand transition">
                        {topic.topic}
                      </h3>
                      <span className="text-xs text-ink-faint tabular shrink-0">
                        {topic.count} question{topic.count === 1 ? "" : "s"}
                      </span>
                    </div>
                    <p className="text-ink-soft text-sm mt-1.5">
                      {topic.subTopics.map((s) => s.subTopic).join(" · ")}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
