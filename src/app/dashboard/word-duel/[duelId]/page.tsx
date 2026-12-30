import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import Link from "next/link";
import { QuotedText } from "@/components/QuotedText";
import { QUESTION_SECONDS, duelView } from "@/lib/word-duel";
import { DuelPlay } from "./DuelPlay";
import { DuelResult } from "../DuelResult";

const when = (date: Date) =>
  date.toLocaleString("en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });

/**
 * One Word Duel: play your turn, or wait for the opponent, or see the
 * result and the words to learn. Only the two players can open it.
 */
export default async function DuelPage({ params }: { params: Promise<{ duelId: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.userType !== "STUDENT") redirect("/dashboard/word-duel");
  const { duelId } = await params;
  if (!/^\d{1,18}$/.test(duelId)) notFound();

  const duel = await duelView(BigInt(duelId), session.userId);
  if (!duel) notFound();

  const myTurn = duel.status === "open" && !duel.me.finished;
  const waitingForSeat = duel.status === "open" && !duel.opponent;

  return (
    <div className="min-h-screen bg-ground">
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        <Link href="/dashboard/word-duel" className="text-sm font-medium text-ink-soft hover:text-brand transition">&larr; Word Duel</Link>

        <section className="card p-5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="font-display text-xl font-semibold text-ink">
              {duel.opponent ? `You vs ${duel.opponent.name}` : "Word Duel"}
            </h1>
            <span className="rounded-full bg-brand-tint px-2.5 py-0.5 text-xs font-medium text-brand">{duel.stage}</span>
          </div>
          {duel.kind === "friend" && waitingForSeat && (
            <p className="text-sm text-ink-soft">
              Share this code with your friend:{" "}
              <span className="ml-1 rounded-md bg-warm-tint px-2 py-1 font-mono text-base font-semibold tracking-widest text-warm">
                {duel.code}
              </span>
            </p>
          )}
          {duel.kind === "random" && waitingForSeat && (
            <p className="text-sm text-ink-soft">The next student to pick a random duel at {duel.stage} will play this set.</p>
          )}
          {duel.status === "open" && (
            <p className="text-xs text-ink-faint">Open until {when(duel.expiresAt)}</p>
          )}
        </section>

        {myTurn ? (
          <DuelPlay duelId={duel.id} total={duel.total} seconds={QUESTION_SECONDS} />
        ) : duel.status === "open" ? (
          <section className="card p-6 text-center space-y-2">
            <p className="font-semibold text-ink">You scored {duel.me.score} points</p>
            <p className="text-sm text-ink-soft">
              {duel.opponent
                ? `Waiting for ${duel.opponent.name} to play. Come back later to see who won!`
                : "Waiting for an opponent to join."}{" "}
              Your words to learn appear here when the duel ends.
            </p>
          </section>
        ) : duel.status === "expired" ? (
          <section className="card p-6 text-center space-y-1">
            <p className="font-semibold text-ink">This duel expired</p>
            <p className="text-sm text-ink-soft">Your opponent didn&apos;t play in time, so it doesn&apos;t count for anyone.</p>
          </section>
        ) : (
          <DuelResult duel={duel} />
        )}

        {duel.status !== "open" && duel.review.length > 0 && (
          <section className="card p-5 space-y-4">
            <h2 className="font-display text-lg font-semibold text-ink">Words to learn</h2>
            {duel.review.map((r) => (
              <div key={r.order} className="rounded-lg border border-line p-4 space-y-2">
                <p className="text-sm text-ink">
                  <span className="text-brand font-medium">Q{r.order}:</span> <QuotedText text={r.quest} />
                </p>
                <p className="text-sm text-ink-soft">
                  Your answer:{" "}
                  <strong className="text-poor">
                    {r.chosenOption ? `${r.chosenOption}. ${r.chosenText ?? ""}` : "Time ran out"}
                  </strong>
                </p>
                <p className="text-sm text-ink-soft">
                  Right answer:{" "}
                  <strong className="text-good">
                    {r.correctOption}. {r.correctText}
                  </strong>
                </p>
                {r.explanation && <p className="text-sm text-ink-soft whitespace-pre-line">{r.explanation}</p>}
              </div>
            ))}
          </section>
        )}
        {duel.status === "done" && duel.review.length === 0 && (
          <p className="text-center text-sm text-good">Every answer right - brilliant!</p>
        )}
      </main>
    </div>
  );
}
