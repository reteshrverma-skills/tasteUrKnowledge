"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { scoreStyle } from "@/lib/level-style";
import type { PlayableStory, RevealedBlank } from "@/lib/story-cloze";

type Phase = "play" | "retry" | "done";

/**
 * Plays a Story Fill-in. Words move from the bank into blanks by dragging,
 * or by tapping a word and then a blank (phones, tablets, keyboards). The
 * first Check marks which blanks are wrong; the student fixes those and
 * checks once more, then sees every answer with its reason.
 */
export function StoryPlay({ story, canCheck }: { story: PlayableStory; canCheck: boolean }) {
  const router = useRouter();
  const [placed, setPlaced] = useState<Record<number, string | null>>({});
  const [picked, setPicked] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("play");
  const [right, setRight] = useState<Record<number, boolean>>({});
  const [attemptId, setAttemptId] = useState<number | null>(null);
  const [result, setResult] = useState<{ score: number; firstScore: number; total: number; blanks: RevealedBlank[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [over, setOver] = useState<number | null>(null);

  const used = new Set(Object.values(placed).filter(Boolean) as string[]);
  const filled = story.blanks.filter((n) => placed[n]).length;
  const locked = (n: number) => phase === "done" || (phase === "retry" && right[n]);

  function put(n: number, word: string) {
    if (locked(n)) return;
    setPlaced((prev) => {
      const next = { ...prev };
      // A word lives in one blank at a time: moving it empties where it was.
      for (const k of Object.keys(next)) if (next[Number(k)] === word) next[Number(k)] = null;
      next[n] = word;
      return next;
    });
    setPicked(null);
  }

  function clear(n: number) {
    if (locked(n)) return;
    setPlaced((prev) => ({ ...prev, [n]: null }));
  }

  async function check() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/stories/${story.id}/check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ placed, attemptId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not check the story");
      setAttemptId(data.attemptId);
      if (data.final) {
        setResult(data);
        setPhase("done");
      } else {
        setRight(data.right);
        setPhase("retry");
        // Wrong words go back to the bank so they can be tried elsewhere.
        setPlaced((prev) => Object.fromEntries(Object.entries(prev).map(([k, v]) => [k, data.right[k] ? v : null])));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not check the story");
    } finally {
      setBusy(false);
    }
  }

  const revealed = new Map(result?.blanks.map((b) => [b.blankNo, b]) ?? []);

  const blank = (n: number) => {
    const word = placed[n];
    const r = revealed.get(n);
    let cls = "border-dashed border-line-strong bg-surface text-ink-faint";
    if (phase === "done" && r) cls = r.right ? "border-good bg-good-tint text-good" : "border-poor bg-poor-tint text-poor";
    else if (phase === "retry" && right[n]) cls = "border-good bg-good-tint text-good";
    else if (phase === "retry" && !right[n]) cls = word ? "border-brand bg-brand-tint text-brand" : "border-dashed border-poor bg-poor-tint/50 text-poor";
    else if (word) cls = "border-brand bg-brand-tint text-brand";
    if (over === n && !locked(n)) cls += " ring-2 ring-brand";

    return (
      <span
        role="button"
        tabIndex={locked(n) ? -1 : 0}
        aria-label={`Blank ${n}${word ? `: ${word}` : ", empty"}`}
        onClick={() => (picked ? put(n, picked) : word ? clear(n) : undefined)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (picked) put(n, picked);
            else if (word) clear(n);
          }
        }}
        onDragOver={(e) => {
          if (locked(n)) return;
          e.preventDefault();
          setOver(n);
        }}
        onDragLeave={() => setOver(null)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(null);
          const w = e.dataTransfer.getData("text/plain");
          if (w) put(n, w);
        }}
        className={`inline-flex items-center gap-1 align-baseline mx-0.5 min-w-24 justify-center rounded-md border px-2 py-0.5 font-medium transition ${cls} ${
          locked(n) ? "" : "cursor-pointer"
        }`}
      >
        <span className="text-xs opacity-70">({n})</span>
        {phase === "done" && r ? (
          r.right ? (
            r.yourWord
          ) : (
            <>
              <s className="opacity-70">{r.yourWord ?? "—"}</s> <span className="text-good">{r.answer}</span>
            </>
          )
        ) : (
          word ?? "______"
        )}
        {word && !locked(n) && <span aria-hidden="true" className="text-xs opacity-60">✕</span>}
      </span>
    );
  }

  const pct = result ? Math.round((result.score / result.total) * 100) : 0;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem] items-start">
      <section className="card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display text-xl font-semibold text-ink">{story.title}</h1>
          <span className="rounded-full bg-brand-tint px-2.5 py-0.5 text-xs font-medium text-brand">{story.stage}</span>
        </div>
        <p className="text-base leading-9 text-ink whitespace-pre-line">
          {story.segments.map((seg, i) => ("text" in seg ? <span key={i}>{seg.text}</span> : <span key={i}>{blank(seg.blank)}</span>))}
        </p>
      </section>

      <aside className="card p-5 space-y-4 lg:sticky lg:top-20">
        {phase !== "done" ? (
          <>
            <div>
              <p className="label">Word bank</p>
              <p className="text-xs text-ink-faint mt-0.5">
                {picked ? `Now tap a blank for "${picked}".` : "Drag a word into a blank, or tap a word then a blank."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {story.bank.map((w) => {
                const isUsed = used.has(w);
                return (
                  <button
                    key={w}
                    type="button"
                    draggable={!isUsed}
                    disabled={isUsed}
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", w);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    onClick={() => setPicked((p) => (p === w ? null : w))}
                    aria-pressed={picked === w}
                    className={`chip chip-lg border transition ${
                      isUsed
                        ? "bg-ground text-ink-faint border-line line-through opacity-60"
                        : picked === w
                        ? "bg-brand text-white border-brand"
                        : "bg-surface text-ink border-line-strong hover:border-brand cursor-grab"
                    }`}
                  >
                    {w}
                  </button>
                );
              })}
            </div>

            {phase === "retry" && (
              <p className="text-sm text-ink">
                <strong className="text-good">{Object.values(right).filter(Boolean).length}</strong> of {story.blanks.length} right.
                Fix the red blanks, then check again - this is your last try.
              </p>
            )}
            <p className="text-xs text-ink-faint tabular">
              {filled} of {story.blanks.length} filled
            </p>
            {canCheck ? (
              <button
                type="button"
                onClick={check}
                disabled={busy || filled < story.blanks.length}
                className="btn-primary w-full py-2.5 text-sm"
              >
                {busy ? "Checking…" : phase === "retry" ? "Check again" : "Check"}
              </button>
            ) : (
              <p className="text-xs text-ink-faint">Preview only - students check their answers here.</p>
            )}
            {error && <p className="text-sm text-poor">{error}</p>}
          </>
        ) : (
          result && (
            <>
              <div className="text-center space-y-1">
                <span className={`inline-block rounded-full border px-4 py-1 text-lg font-semibold tabular ${scoreStyle(pct)}`}>
                  {result.score}/{result.total} · {pct}%
                </span>
                {result.firstScore !== result.score && (
                  <p className="text-xs text-ink-faint">First try: {result.firstScore}/{result.total}</p>
                )}
              </div>
              <ol className="space-y-2 text-sm">
                {result.blanks.map((b) => (
                  <li key={b.blankNo} className="rounded-lg border border-line p-2.5">
                    <p>
                      <span className="text-ink-faint">({b.blankNo})</span>{" "}
                      <strong className={b.right ? "text-good" : "text-poor"}>{b.answer}</strong>
                      {!b.right && <span className="text-ink-faint"> - you put {b.yourWord ?? "nothing"}</span>}
                    </p>
                    {b.explanation && <p className="mt-0.5 text-ink-soft">{b.explanation}</p>}
                  </li>
                ))}
              </ol>
              <button
                type="button"
                onClick={() => {
                  setPlaced({});
                  setRight({});
                  setAttemptId(null);
                  setResult(null);
                  setPhase("play");
                  router.refresh();
                }}
                className="btn-primary w-full py-2.5 text-sm"
              >
                Play again
              </button>
            </>
          )
        )}
      </aside>
    </div>
  );
}
