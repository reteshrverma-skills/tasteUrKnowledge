"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  MAX_BREAK,
  MAX_MINUTES,
  MAX_QUESTIONS,
  numberSections,
  SET_MODE_NAMES,
  SET_MODES,
  setTotals,
  shortages,
  stageProblem,
  SUBJECT_NAMES,
  SUBJECTS,
  type BankStock,
  type SectionInput,
  type SetMode,
  type Stage,
  type StageInput,
  type Subject,
} from "@/lib/internal-structure-rules";
import { difficultyStyle } from "@/lib/level-style";
import { messageOf, postStructure } from "./save";

type StageData = StageInput & { stage: Stage; version: string };

const numberFrom = (value: string) => (value === "" ? NaN : Number(value));
const shown = (n: number) => (Number.isNaN(n) ? "" : n);

/** A tab per stage. Every form stays mounted, so switching tabs keeps unsaved edits. */
export function StageEditor({
  patternCode,
  patternName,
  stages,
  stock,
}: {
  patternCode: string;
  patternName: string;
  stages: StageData[];
  stock: Record<string, BankStock>;
}) {
  const [open, setOpen] = useState<string>(stages[0]?.stage ?? "");
  return (
    <section className="card p-5 space-y-4">
      <h2 className="font-display text-lg font-semibold text-ink">{patternName}: stages</h2>
      <div className="flex flex-wrap gap-2">
        {stages.map((s) => (
          <button
            key={s.stage}
            type="button"
            aria-pressed={open === s.stage}
            onClick={() => setOpen(s.stage)}
            className={`chip chip-lg ${open === s.stage ? difficultyStyle(s.stage) : "bg-ground text-ink-soft hover:text-ink"}`}
          >
            {s.stage}
          </button>
        ))}
      </div>
      {stages.map((s) => (
        <div key={s.stage} hidden={open !== s.stage}>
          <StageForm patternCode={patternCode} initial={s} stock={stock[s.stage]} />
        </div>
      ))}
    </section>
  );
}

function StageForm({ patternCode, initial, stock }: { patternCode: string; initial: StageData; stock?: BankStock }) {
  const router = useRouter();
  const start: StageInput = {
    setCount: initial.setCount,
    setMode: initial.setMode,
    breakMinutes: initial.breakMinutes,
    sets: initial.sets,
  };
  const [form, setForm] = useState(start);
  // What was last saved from here, to compare against and to send with the next save.
  const [saved, setSaved] = useState({ form: JSON.stringify(start), version: initial.version });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [justSaved, setJustSaved] = useState(false);

  const changed = JSON.stringify(form) !== saved.form;
  const problem = stageProblem(form);
  const short = stock && !problem ? shortages(form.sets, stock) : [];

  function change(next: Partial<StageInput>) {
    setJustSaved(false);
    setForm((f) => ({ ...f, ...next }));
  }
  const changeSet = (index: number, sections: SectionInput[]) =>
    change({ sets: form.sets.map((s, i) => (i === index ? sections : s)) });

  async function save() {
    setBusy(true);
    setError("");
    try {
      const { version } = await postStructure({
        action: "saveStage",
        patternCode,
        stage: initial.stage,
        version: saved.version,
        ...form,
      });
      setSaved({ form: JSON.stringify(form), version: version ?? saved.version });
      setJustSaved(true);
      router.refresh();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <fieldset disabled={busy} className="min-w-0 space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <label>
          <span className="label">Sets</span>
          <select
            value={form.setCount}
            onChange={(e) =>
              e.target.value === "1"
                ? change({ setCount: 1, sets: form.sets.slice(0, 1) })
                : change({ setCount: 2, sets: [form.sets[0], form.sets[0].map((s) => ({ ...s }))] })
            }
            className="field"
          >
            <option value={1}>1 set</option>
            <option value={2}>2 sets</option>
          </select>
        </label>
        {form.setCount === 2 && (
          <>
            <label>
              <span className="label">How the sets are sat</span>
              <select value={form.setMode} onChange={(e) => change({ setMode: e.target.value as SetMode })} className="field">
                {SET_MODES.map((m) => (
                  <option key={m} value={m}>{SET_MODE_NAMES[m]}</option>
                ))}
              </select>
            </label>
            <label>
              <span className="label">Break (minutes)</span>
              <input
                type="number"
                min={0}
                max={MAX_BREAK}
                value={shown(form.breakMinutes)}
                onChange={(e) => change({ breakMinutes: numberFrom(e.target.value) })}
                className="field tabular"
              />
            </label>
          </>
        )}
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        {form.sets.map((sections, i) => (
          <SetEditor
            key={i}
            setNo={i + 1}
            sections={sections}
            onChange={(next) => changeSet(i, next)}
            onCopyFirst={i === 1 ? () => changeSet(1, form.sets[0].map((s) => ({ ...s }))) : undefined}
          />
        ))}
      </div>

      {stock && (
        <p className="text-sm text-ink-soft">
          Approved in the bank for {initial.stage}: {stock.passages.length} English passages, {stock.MATHS} Maths,{" "}
          {stock.VERBAL} Verbal and {stock.NON_VERBAL} Non-Verbal questions.
        </p>
      )}
      {short.length > 0 && (
        <div className="rounded-xl bg-warm-tint p-3 text-sm text-warm">
          <p className="font-semibold">The bank cannot fill one test yet. You can still save.</p>
          <ul className="list-disc pl-5">{short.map((s) => <li key={s}>{s}</li>)}</ul>
        </div>
      )}
      {problem && <p className="text-sm text-poor">{problem}</p>}
      {error && <p className="text-sm text-poor" role="alert">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={busy || !changed || Boolean(problem)} className="btn-primary px-4 py-2 text-sm">
          {busy ? "Saving…" : `Save ${initial.stage}`}
        </button>
        {changed && !busy && <span className="text-sm text-warm">Unsaved changes</span>}
        {justSaved && !changed && <span className="text-sm font-semibold text-good" role="status">✓ Saved</span>}
      </div>
    </fieldset>
  );
}

/** One set: its sections in order, each with a subject, questions and minutes. */
function SetEditor({
  setNo,
  sections,
  onChange,
  onCopyFirst,
}: {
  setNo: number;
  sections: SectionInput[];
  onChange: (sections: SectionInput[]) => void;
  onCopyFirst?: () => void;
}) {
  const totals = setTotals(sections);
  const numbered = numberSections(sections);
  const update = (index: number, next: Partial<SectionInput>) =>
    onChange(sections.map((s, i) => (i === index ? { ...s, ...next } : s)));
  const moveUp = (index: number) => {
    const next = [...sections];
    [next[index - 1], next[index]] = [next[index], next[index - 1]];
    onChange(next);
  };

  return (
    <div className="min-w-0 rounded-xl border border-line p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-ink">Set {setNo}</h3>
        {onCopyFirst && (
          <button type="button" onClick={onCopyFirst} className="btn-quiet px-3 py-1.5 text-xs">Copy from Set 1</button>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-ink-faint">
              <th className="pb-1 font-medium">Section</th>
              <th className="pb-1 font-medium">Questions</th>
              <th className="pb-1 font-medium">Minutes</th>
              <th className="pb-1"><span className="sr-only">Move or remove</span></th>
            </tr>
          </thead>
          <tbody>
            {numbered.map((s, i) => {
              const split = sections.filter((x) => x.subject === s.subject).length > 1;
              const label = `Set ${setNo} section ${i + 1}`;
              return (
                <tr key={i}>
                  <td className="py-1 pr-2">
                    <select
                      aria-label={`${label} subject`}
                      value={s.subject}
                      onChange={(e) => update(i, { subject: e.target.value as Subject })}
                      className="field min-w-36"
                    >
                      {SUBJECTS.map((x) => (
                        <option key={x} value={x}>{SUBJECT_NAMES[x]}</option>
                      ))}
                    </select>
                    {split && <span className="text-xs text-ink-faint">Part {s.part}</span>}
                  </td>
                  <td className="py-1 pr-2 align-top">
                    <input
                      type="number"
                      aria-label={`${label} questions`}
                      min={1}
                      max={MAX_QUESTIONS}
                      value={shown(s.questionCount)}
                      onChange={(e) => update(i, { questionCount: numberFrom(e.target.value) })}
                      className="field min-w-16 tabular"
                    />
                  </td>
                  <td className="py-1 pr-2 align-top">
                    <input
                      type="number"
                      aria-label={`${label} minutes`}
                      min={1}
                      max={MAX_MINUTES}
                      value={shown(s.durationMinutes)}
                      onChange={(e) => update(i, { durationMinutes: numberFrom(e.target.value) })}
                      className="field min-w-16 tabular"
                    />
                  </td>
                  <td className="py-1 align-top whitespace-nowrap">
                    <button type="button" aria-label={`Move ${label} up`} disabled={i === 0} onClick={() => moveUp(i)} className="btn-quiet px-2 py-2">↑</button>{" "}
                    <button type="button" aria-label={`Remove ${label}`} disabled={sections.length === 1} onClick={() => onChange(sections.filter((_, x) => x !== i))} className="btn-quiet px-2 py-2">✕</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onChange([...sections, { subject: "NON_VERBAL", questionCount: 5, durationMinutes: 5 }])}
          className="btn-quiet px-3 py-1.5 text-xs"
        >
          + Add section
        </button>
        <p className="text-sm text-ink tabular">
          <strong>{Number.isNaN(totals.questions) ? "-" : totals.questions}</strong> questions ·{" "}
          <strong>{Number.isNaN(totals.minutes) ? "-" : totals.minutes}</strong> min
          {totals.pace !== null && !Number.isNaN(totals.pace) && ` · ${totals.pace} sec each`}
        </p>
      </div>
    </div>
  );
}
