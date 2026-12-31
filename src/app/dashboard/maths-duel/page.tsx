import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { BASE_POINTS, DAILY_DUEL_LIMIT, MAX_BONUS, mathsDuelStages, myDuels, waitingByStage, type DuelListState } from "@/lib/maths-duel";
import { KIND_NAMES, planTotal, QUESTION_KINDS } from "@/lib/maths-duel-config";
import { latestRules } from "@/lib/maths-duel-rules";
import { DuelStart } from "../word-duel/DuelStart";
import { ReleaseButton } from "../word-duel/ReleaseButton";

const STATE: Record<DuelListState, { label: string; cls: string }> = {
  your_turn: { label: "Your turn", cls: "bg-brand text-white" },
  waiting: { label: "Waiting for opponent", cls: "bg-ground text-ink-soft" },
  won: { label: "Won", cls: "bg-good-tint text-good" },
  lost: { label: "Lost", cls: "bg-poor-tint text-poor" },
  drawn: { label: "Draw", cls: "bg-fair-tint text-fair" },
  expired: { label: "Expired", cls: "bg-ground text-ink-faint" },
};

const day = (date: Date) => date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/**
 * Maths Duel home: pick a stage, then a way to play; the student's won /
 * lost / drawn record and their duels. Results are private to the two players.
 */
export default async function MathsDuelPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  if (session.userType !== "STUDENT") {
    return (
      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6">
        <div className="card p-6 text-sm text-ink-soft">Maths Duel is for students.</div>
      </main>
    );
  }

  const [waiting, { record, duels }, { rules }] = await Promise.all([
    waitingByStage(session.programme, session.userId),
    myDuels(session.userId),
    latestRules(),
  ]);
  const questionCount = planTotal(rules.plan);
  const kinds = QUESTION_KINDS.filter((k) => rules.plan[k] > 0).map((k) => `${KIND_NAMES[k].toLowerCase()} (${rules.plan[k]})`);

  return (
    <div className="min-h-screen bg-ground">
      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 space-y-5">
        <div className="card p-5">
          <h1 className="font-display text-xl font-semibold text-ink">Maths Duel</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Challenge another student to {questionCount} quick-fire {questionCount === 1 ? "question" : "questions"}: {kinds.join(", ")}. You each play in your
            own time. Faster right answers score more points.
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-2 items-start">
          <section className="card p-5 space-y-4">
            <h2 className="font-display text-lg font-semibold text-ink">Play</h2>
            <DuelStart stages={mathsDuelStages()} waiting={waiting} base="maths-duel" />
            <p className="text-xs text-ink-faint">
              Up to {DAILY_DUEL_LIMIT} Maths Duels a day. Only you and your opponent see the result.
            </p>
          </section>

          <section className="card p-5 space-y-3">
            <h2 className="font-display text-lg font-semibold text-ink">How points work</h2>
            <ul className="space-y-1.5 text-sm text-ink-soft">
              <li>
                <strong className="text-good">Right answer: {BASE_POINTS} points</strong>, plus a speed bonus of up to{" "}
                {MAX_BONUS} - the quicker you answer, the bigger the bonus.
              </li>
              <li>
                <strong className="text-poor">Wrong answer or time&apos;s up: 0 points.</strong>
              </li>
              <li>
                Best possible score: <strong className="text-ink">{questionCount * (BASE_POINTS + MAX_BONUS)}</strong>.
                Highest points wins; if points are equal, the faster total time wins.
              </li>
            </ul>
            <div className="overflow-x-auto">
              <table className="w-full text-xs tabular">
                <thead>
                  <tr className="text-left text-ink-faint">
                    <th className="py-1 pr-3 font-medium">Stage</th>
                    <th className="py-1 pr-3 font-medium">Tables</th>
                    <th className="py-1 pr-3 font-medium">Time</th>
                    <th className="py-1 font-medium">Bonus (+5 / +4 / +3 / +2 within)</th>
                  </tr>
                </thead>
                <tbody className="text-ink-soft">
                  {rules.stages.map((s) => (
                    <tr key={s.stage} className="border-t border-line">
                      <td className="py-1 pr-3 text-ink">{s.stage}</td>
                      <td className="py-1 pr-3">2 – {s.tableMax}</td>
                      <td className="py-1 pr-3">{s.seconds}s</td>
                      <td className="py-1">{s.bonusWithin.map((t) => `${t}s`).join(" / ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <section className="card p-5 space-y-4">
          <h2 className="font-display text-lg font-semibold text-ink">My record</h2>
          <div className="flex flex-wrap gap-2">
            <span className="chip chip-lg border bg-good-tint text-good border-good/30 tabular">Won ({record.won})</span>
            <span className="chip chip-lg border bg-poor-tint text-poor border-poor/30 tabular">Lost ({record.lost})</span>
            <span className="chip chip-lg border bg-fair-tint text-fair border-fair/30 tabular">Drawn ({record.drawn})</span>
          </div>

          {duels.length === 0 ? (
            <p className="text-sm text-ink-soft">No Maths Duels yet. Start one above!</p>
          ) : (
            <ul className="divide-y divide-line">
              {duels.map((d) => (
                <li key={d.id} className="flex items-center gap-2">
                  <Link
                    href={`/dashboard/maths-duel/${d.id}`}
                    className="flex flex-1 min-w-0 flex-wrap items-center justify-between gap-3 py-3 hover:bg-ground/60 rounded-lg px-2 -mx-2"
                  >
                    <span className="min-w-0">
                      <span className="font-medium text-ink">
                        {d.opponent ? `vs ${d.opponent}` : d.kind === "friend" ? `Code ${d.code}` : "Finding an opponent"}
                      </span>
                      <span className="ml-2 text-xs text-ink-faint">
                        {d.stage} · {day(d.createdAt)}
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      {d.theirScore !== null && (
                        <span className="text-sm text-ink tabular">
                          {d.myScore} – {d.theirScore}
                        </span>
                      )}
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATE[d.state].cls}`}>
                        {STATE[d.state].label}
                      </span>
                    </span>
                  </Link>
                  {d.canRelease && <ReleaseButton duelId={d.id} opponent={d.opponent} base="maths-duel" />}
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
