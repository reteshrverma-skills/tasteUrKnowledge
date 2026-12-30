"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { DuelBase } from "../duel-base";
import { QuotedText } from "@/components/QuotedText";

interface Question {
  order: number;
  total: number;
  quest: string;
  options: { label: string; text: string }[];
  msLeft: number;
  score: number;
}

type Feedback = { isCorrect: boolean; timedOut: boolean; points: number; chosen: string | null };

/**
 * A Word Duel turn: one question at a time, each against a visible timer.
 * The server times every question and grades it, so this only shows the
 * clock and says right / wrong; the right answers appear once the duel ends.
 */
export function DuelPlay({
  duelId,
  total,
  seconds,
  base = "word-duel",
}: {
  duelId: number;
  total: number;
  seconds: number;
  base?: DuelBase;
}) {
  const router = useRouter();
  const [started, setStarted] = useState(false);
  const [question, setQuestion] = useState<Question | null>(null);
  const [deadline, setDeadline] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sending = useRef(false);

  const loadNext = useCallback(async () => {
    setFeedback(null);
    setError(null);
    try {
      const res = await fetch(`/api/${base}/${duelId}/next`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load the question");
      if (data.state === "finished") {
        router.refresh();
        return;
      }
      const q: Question = data.question;
      setQuestion(q);
      setScore(q.score);
      setDeadline(Date.now() + q.msLeft);
      setNow(Date.now());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the question");
    }
  }, [duelId, router, base]);

  const answer = useCallback(
    async (option: string | null) => {
      if (!question || sending.current || feedback) return;
      sending.current = true;
      try {
        const res = await fetch(`/api/${base}/${duelId}/answer`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ order: question.order, option }),
        });
        const data = await res.json();
        if (!res.ok) {
          // Already answered or timed out on the server: just move on.
          if (res.status === 409) {
            await loadNext();
            return;
          }
          throw new Error(data.error || "Could not save the answer");
        }
        setScore(data.score);
        setFeedback({ isCorrect: data.isCorrect, timedOut: data.timedOut || option === null, points: data.points, chosen: option });
        setTimeout(loadNext, 1100);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not save the answer");
      } finally {
        sending.current = false;
      }
    },
    [duelId, question, feedback, loadNext, base]
  );

  // The visible clock; at zero the question is sent unanswered.
  const answerRef = useRef(answer);
  useEffect(() => {
    answerRef.current = answer;
  }, [answer]);
  useEffect(() => {
    if (!question || feedback) return;
    const tick = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= deadline) {
        clearInterval(tick);
        answerRef.current(null);
      }
    }, 100);
    return () => clearInterval(tick);
  }, [question, feedback, deadline]);

  const msLeft = Math.max(0, deadline - now);

  if (!started) {
    return (
      <section className="card p-6 text-center space-y-3">
        <p className="font-semibold text-ink">Ready for your turn?</p>
        <p className="text-sm text-ink-soft">
          {total} questions, {seconds} seconds each. Once a question appears its clock keeps running, even if you
          leave - so play it in one go!
        </p>
        <button
          type="button"
          onClick={() => {
            setStarted(true);
            loadNext();
          }}
          className="btn-primary px-6 py-2.5 text-sm"
        >
          Start
        </button>
      </section>
    );
  }

  if (error) {
    return (
      <section className="card p-6 text-center space-y-3">
        <p className="text-sm text-poor">{error}</p>
        <button type="button" onClick={loadNext} className="btn-quiet px-4 py-2 text-sm">
          Try again
        </button>
      </section>
    );
  }

  if (!question) {
    return <section className="card p-12 text-center text-sm text-ink-soft">Loading…</section>;
  }

  const fraction = msLeft / (seconds * 1000);
  const barColour = fraction > 0.5 ? "bg-good" : fraction > 0.2 ? "bg-fair" : "bg-poor";

  return (
    <section className="card overflow-hidden">
      <header className="px-5 py-3 border-b border-line space-y-2">
        <div className="flex justify-between items-center text-sm tabular">
          <span className="font-medium text-ink">
            Question {question.order} of {question.total}
          </span>
          <span className="text-ink-soft">
            Score <strong className="text-brand">{score}</strong>
          </span>
        </div>
        <div className="w-full bg-line rounded-full h-2" aria-label={`${Math.ceil(msLeft / 1000)} seconds left`}>
          <div className={`${barColour} h-2 rounded-full transition-[width] duration-100`} style={{ width: `${fraction * 100}%` }} />
        </div>
      </header>

      <div className="px-5 py-6 space-y-5">
        <h3 className="question-text">
          <QuotedText text={question.quest} />
        </h3>
        <div className="space-y-2">
          {question.options.map((o) => {
            const chosen = feedback?.chosen === o.label;
            const cls = chosen
              ? feedback!.isCorrect
                ? "border-good bg-good-tint"
                : "border-poor bg-poor-tint"
              : "border-line hover:border-line-strong hover:bg-ground/60";
            return (
              <button
                key={o.label}
                type="button"
                disabled={feedback !== null}
                onClick={() => answer(o.label)}
                className={`w-full flex items-start gap-3 p-3 rounded-lg border text-left transition ${cls}`}
              >
                <span className="w-6 h-6 shrink-0 rounded-md grid place-items-center text-xs font-semibold bg-ground text-ink-soft">
                  {o.label}
                </span>
                <span className="text-sm leading-relaxed text-ink">{o.text}</span>
              </button>
            );
          })}
        </div>
        <p className="h-5 text-center text-sm font-medium" aria-live="polite">
          {feedback &&
            (feedback.isCorrect ? (
              <span className="text-good">Correct! +{feedback.points}</span>
            ) : feedback.timedOut ? (
              <span className="text-poor">Time&apos;s up!</span>
            ) : (
              <span className="text-poor">Not this time</span>
            ))}
        </p>
      </div>
    </section>
  );
}

/** A new duel against the same opponent, at the same stage. */
export function RematchButton({ duelId, base = "word-duel" }: { duelId: number; base?: DuelBase }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="text-center space-y-2">
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          const res = await fetch(`/api/${base}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mode: "rematch", duelId: String(duelId) }),
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok) router.push(`/dashboard/${base}/${data.id}`);
          else {
            setError(data.error || "Could not start a rematch");
            setBusy(false);
          }
        }}
        className="btn-primary px-5 py-2 text-sm"
      >
        {busy ? "Starting…" : "Rematch"}
      </button>
      {error && <p className="text-sm text-poor">{error}</p>}
    </div>
  );
}
