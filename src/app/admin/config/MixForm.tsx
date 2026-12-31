"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MIX_MAX_PER_LEVEL, MIX_MAX_TOTAL, type MixKey, type QuestionMix } from "@/lib/question-mix-rules";

const LEVELS = [
  { key: "easy", label: "Easy", cls: "bg-good-tint text-good" },
  { key: "medium", label: "Medium", cls: "bg-fair-tint text-fair" },
  { key: "hard", label: "Hard", cls: "bg-poor-tint text-poor" },
] as const;

/** One series' Easy / Medium / Hard numbers, with its share of the round and Save. */
export function MixForm({
  mixKey,
  title,
  detail,
  initial,
}: {
  mixKey: MixKey;
  title: string;
  detail: string;
  initial: QuestionMix;
}) {
  const router = useRouter();
  const [mix, setMix] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const total = mix.easy + mix.medium + mix.hard;
  const changed = mix.easy !== initial.easy || mix.medium !== initial.medium || mix.hard !== initial.hard;
  const problem =
    [mix.easy, mix.medium, mix.hard].some((n) => !Number.isInteger(n) || n < 0 || n > MIX_MAX_PER_LEVEL)
      ? `Each number must be 0 to ${MIX_MAX_PER_LEVEL}`
      : total < 1 || total > MIX_MAX_TOTAL
      ? `A round must have 1 to ${MIX_MAX_TOTAL} questions`
      : "";

  async function save() {
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const res = await fetch("/api/admin/question-mix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: mixKey, ...mix }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not save the numbers");
      setSaved(true);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the numbers");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card p-5 space-y-4">
      <div>
        <h2 className="font-display text-lg font-semibold text-ink">{title}</h2>
        <p className="text-sm text-ink-soft">{detail}</p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {LEVELS.map((l) => (
          <label key={l.key} className="text-sm">
            <span className={`chip ${l.cls}`}>{l.label}</span>
            <input
              type="number"
              min={0}
              max={MIX_MAX_PER_LEVEL}
              value={Number.isNaN(mix[l.key]) ? "" : mix[l.key]}
              onChange={(e) => {
                setSaved(false);
                setMix({ ...mix, [l.key]: e.target.value === "" ? NaN : Math.floor(Number(e.target.value)) });
              }}
              className="field mt-1.5 w-full tabular"
            />
            <span className="mt-1 block text-xs text-ink-faint tabular">
              {total > 0 && !Number.isNaN(mix[l.key]) ? `${Math.round((mix[l.key] / total) * 100)}%` : "-"}
            </span>
          </label>
        ))}
      </div>

      <p className="text-sm text-ink">
        Round length: <strong className="tabular">{Number.isNaN(total) ? "-" : total}</strong> questions
      </p>

      {problem && <p className="text-sm text-poor">{problem}</p>}
      {error && <p className="text-sm text-poor" role="alert">{error}</p>}
      {saved && !changed && <p className="text-sm text-good font-semibold" role="status">✓ Saved</p>}

      <button type="button" onClick={save} disabled={busy || !changed || Boolean(problem)} className="btn-primary px-4 py-2 text-sm">
        {busy ? "Saving…" : "Save"}
      </button>
    </section>
  );
}
