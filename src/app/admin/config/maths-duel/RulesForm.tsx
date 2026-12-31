"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  KIND_NAMES,
  LIMITS,
  planTotal,
  QUESTION_KINDS,
  RANGE_MIN,
  rulesProblem,
  type MathsDuelRules,
  type MathsDuelStage,
} from "@/lib/maths-duel-config";

const COLUMNS = [
  { key: "tableMax", label: "Times tables up to" },
  { key: "squareMax", label: "Squares and roots up to" },
  { key: "cubeMax", label: "Cubes up to" },
  { key: "seconds", label: "Seconds per question" },
] as const;

/** A whole-number box; empty while the admin is typing. */
function NumberBox({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <input
      type="number"
      aria-label={label}
      min={min}
      max={max}
      value={Number.isNaN(value) ? "" : value}
      onChange={(e) => onChange(e.target.value === "" ? NaN : Number(e.target.value))}
      className="field min-w-16 tabular"
    />
  );
}

/** The question plan and every stage's settings, saved together as one new version. */
export function RulesForm({ initial, version }: { initial: MathsDuelRules; version: number }) {
  const router = useRouter();
  const [rules, setRules] = useState(initial);
  const [saved, setSaved] = useState({ rules: JSON.stringify(initial), version });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [justSaved, setJustSaved] = useState(false);

  const changed = JSON.stringify(rules) !== saved.rules;
  const problem = rulesProblem(rules);
  const total = planTotal(rules.plan);

  function change(next: Partial<MathsDuelRules>) {
    setJustSaved(false);
    setRules((r) => ({ ...r, ...next }));
  }
  const changeStage = (index: number, next: Partial<MathsDuelStage>) =>
    change({ stages: rules.stages.map((s, i) => (i === index ? { ...s, ...next } : s)) });

  async function save() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/maths-duel-rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: saved.version, ...rules }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not save the settings");
      setSaved({ rules: JSON.stringify(rules), version: data.version });
      setJustSaved(true);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the settings");
    } finally {
      setBusy(false);
    }
  }

  return (
    <fieldset disabled={busy} className="min-w-0 space-y-4">
      <section className="card p-5 space-y-3">
        <h2 className="font-display text-lg font-semibold text-ink">Questions in a duel</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {QUESTION_KINDS.map((kind) => (
            <label key={kind}>
              <span className="label">{KIND_NAMES[kind]}</span>
              <NumberBox
                label={KIND_NAMES[kind]}
                min={0}
                max={LIMITS.perKind}
                value={rules.plan[kind]}
                onChange={(n) => change({ plan: { ...rules.plan, [kind]: n } })}
              />
            </label>
          ))}
        </div>
        <p className="text-sm text-ink">
          Total: <strong className="tabular">{Number.isNaN(total) ? "-" : total}</strong> questions, the same at every stage
        </p>
      </section>

      <section className="card p-5 space-y-3">
        <h2 className="font-display text-lg font-semibold text-ink">Stages</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left align-bottom text-xs text-ink-faint">
                <th className="py-2 pr-3 font-medium">Stage</th>
                {COLUMNS.map((c) => <th key={c.key} className="py-2 pr-3 font-medium">{c.label}</th>)}
                {[5, 4, 3, 2].map((n) => <th key={n} className="py-2 pr-3 font-medium">+{n} within (sec)</th>)}
              </tr>
            </thead>
            <tbody>
              {rules.stages.map((s, i) => (
                <tr key={s.stage} className="border-t border-line">
                  <td className="py-2 pr-3 font-semibold text-ink">{s.stage}</td>
                  {COLUMNS.map((c) => (
                    <td key={c.key} className="py-2 pr-3">
                      <NumberBox
                        label={`${s.stage}: ${c.label}`}
                        min={LIMITS[c.key][0]}
                        max={LIMITS[c.key][1]}
                        value={s[c.key]}
                        onChange={(n) => changeStage(i, { [c.key]: n })}
                      />
                    </td>
                  ))}
                  {s.bonusWithin.map((t, j) => (
                    <td key={j} className="py-2 pr-3">
                      <NumberBox
                        label={`${s.stage}: +${5 - j} within`}
                        min={1}
                        max={LIMITS.seconds[1]}
                        value={t}
                        onChange={(n) => {
                          const [a, b, c, d] = s.bonusWithin.map((x, k) => (k === j ? n : x));
                          changeStage(i, { bonusWithin: [a, b, c, d] });
                        }}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-ink-faint">Every range starts at {RANGE_MIN}. A right answer after the last bonus time gets no bonus.</p>
      </section>

      {problem && <p className="text-sm text-poor">{problem}</p>}
      {error && <p className="text-sm text-poor" role="alert">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={busy || !changed || Boolean(problem)} className="btn-primary px-4 py-2 text-sm">
          {busy ? "Saving…" : "Save"}
        </button>
        {changed && !busy && <span className="text-sm text-warm">Unsaved changes</span>}
        {justSaved && !changed && <span className="text-sm font-semibold text-good" role="status">✓ Saved</span>}
      </div>
    </fieldset>
  );
}
