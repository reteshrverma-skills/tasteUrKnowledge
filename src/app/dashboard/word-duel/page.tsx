import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import {
  BASE_POINTS,
  DAILY_DUEL_LIMIT,
  MAX_BONUS,
  DUEL_QUESTIONS,
  QUESTION_SECONDS,
  SPEED_BONUS,
  duelStages,
  myDuels,
  waitingByStage,
  type DuelListState,
} from "@/lib/word-duel";
import { DuelStart } from "./DuelStart";
import { ReleaseButton } from "./ReleaseButton";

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
 * Word Duel home: pick a stage, then a player to duel; the student's won / lost / drawn record and their
 * duels. Results are private to the two players.
 */
export default async function WordDuelPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  if (session.userType !== "STUDENT") {
    return (
      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6">
        <div className="card p-6 text-sm text-ink-soft">Word Duel is for students.</div>
      </main>
    );
  }

  const [stages, waiting, { record, duels }] = await Promise.all([
    duelStages(session.programme),
    waitingByStage(session.programme, session.userId),
    myDuels(session.userId),
  ]);

  return (
    <div className="min-h-screen bg-ground">
      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 space-y-5">
        <div className="card p-5">
          <h1 className="font-display text-xl font-semibold text-ink">Word Duel</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Challenge another student to {DUEL_QUESTIONS} synonym and antonym questions. You each play in your own
            time, with {QUESTION_SECONDS} seconds a question. Faster right answers score more points.
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-2 items-start">
          <section className="card p-5 space-y-4">
            <h2 className="font-display text-lg font-semibold text-ink">Play</h2>
            {stages.length === 0 ? (
              <p className="text-sm text-ink-soft">Word Duel questions are on their way - check back soon.</p>
            ) : (
              <DuelStart stages={stages} waiting={waiting} />
            )}
            <p className="text-xs text-ink-faint">
              Up to {DAILY_DUEL_LIMIT} duels a day. Only you and your opponent see the result.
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
                Best possible score: <strong className="text-ink">{DUEL_QUESTIONS * (BASE_POINTS + MAX_BONUS)}</strong>.
                Highest points wins; if points are equal, the faster total time wins.
              </li>
            </ul>
            <div className="flex flex-wrap gap-2 text-xs tabular">
              {[
                ...SPEED_BONUS.map((b) => ({ t: `Within ${b.withinSeconds}s`, p: BASE_POINTS + b.bonus })),
                { t: `Over ${SPEED_BONUS.at(-1)!.withinSeconds}s`, p: BASE_POINTS },
              ].map((r) => (
                <span key={r.t} className="rounded-lg border border-line bg-ground px-3 py-1.5 text-ink-soft">
                  {r.t}: <strong className="text-ink">{r.p} pts</strong>
                </span>
              ))}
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
            <p className="text-sm text-ink-soft">No duels yet. Start one above!</p>
          ) : (
            <ul className="divide-y divide-line">
              {duels.map((d) => (
                <li key={d.id} className="flex items-center gap-2">
                  <Link
                    href={`/dashboard/word-duel/${d.id}`}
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
                  {d.canRelease && <ReleaseButton duelId={d.id} opponent={d.opponent} />}
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
