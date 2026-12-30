import { RematchButton } from "./[duelId]/DuelPlay";
import type { DuelBase } from "./duel-base";

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

type Totals = { score: number; correct: number; totalMs: number };

/** What both duels' views give the result panel. */
export interface DuelResultView {
  id: number;
  total: number;
  outcome: "won" | "lost" | "drawn" | null;
  me: Totals & { finished: boolean };
  opponent: ({ name: string; finished: boolean } & Partial<Totals>) | null;
}

/** A finished duel: who won, both scores, and a rematch. */
export function DuelResult({ duel, base = "word-duel" }: { duel: DuelResultView; base?: DuelBase }) {
  const heading = duel.outcome === "won" ? "You won! 🎉" : duel.outcome === "lost" ? "Good try!" : "It's a draw!";
  const them = duel.opponent;
  return (
    <section className="card p-6 space-y-5">
      <p className="text-center font-display text-2xl font-semibold text-ink">{heading}</p>
      <div className="grid grid-cols-2 gap-3 text-center">
        <Score label="You" score={duel.me.score} correct={duel.me.correct} total={duel.total} ms={duel.me.totalMs} win={duel.outcome === "won"} />
        {them && them.score !== undefined && (
          <Score
            total={duel.total}
            label={them.name}
            score={them.score}
            correct={them.correct ?? 0}
            ms={them.totalMs ?? 0}
            win={duel.outcome === "lost"}
          />
        )}
      </div>
      {them && duel.me.score === them.score && duel.outcome !== "drawn" && (
        <p className="text-center text-xs text-ink-faint">Same points - the faster time wins.</p>
      )}
      <div className="flex justify-center">
        <RematchButton duelId={duel.id} base={base} />
      </div>
    </section>
  );
}

function Score({
  label,
  score,
  correct,
  total,
  ms,
  win,
}: {
  label: string;
  score: number;
  correct: number;
  total: number;
  ms: number;
  win: boolean;
}) {
  return (
    <div className={`rounded-xl border p-4 ${win ? "border-good/40 bg-good-tint" : "border-line bg-surface"}`}>
      <p className="text-sm text-ink-soft truncate">{label}</p>
      <p className="font-display text-3xl font-semibold text-ink tabular">{score}</p>
      <p className="text-xs text-ink-faint tabular">
        {correct}/{total} right · {seconds(ms)}
      </p>
    </div>
  );
}
