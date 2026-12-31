"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MAX_NAME } from "@/lib/internal-structure-rules";
import { messageOf, postStructure } from "./save";

interface County {
  code: string;
  name: string;
  patternCode: string;
  isActive: boolean;
}

/** Every county with the pattern it follows; add one, move one, switch one off. */
export function CountyPanel({
  counties,
  patterns,
  currentPattern,
}: {
  counties: County[];
  patterns: { code: string; name: string; isActive: boolean }[];
  currentPattern: string;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send(body: Record<string, unknown>, done?: () => void) {
    setBusy(true);
    setError("");
    try {
      await postStructure(body);
      done?.();
      router.refresh();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  const save = (county: County, change: Partial<County>) => {
    const next = { ...county, ...change };
    return send({ action: "saveCounty", code: next.code, patternCode: next.patternCode, isActive: next.isActive });
  };

  return (
    <section className="card p-5 space-y-4">
      <h2 className="font-display text-lg font-semibold text-ink">Counties</h2>
      <ul className="divide-y divide-line">
        {counties.map((c) => (
          <li key={c.code} className="flex flex-wrap items-center gap-2 py-2">
            <span className={`min-w-0 flex-1 text-sm font-semibold ${c.isActive ? "text-ink" : "text-ink-faint"}`}>
              {c.name}
              {!c.isActive && " (off)"}
            </span>
            <select
              aria-label={`Pattern for ${c.name}`}
              value={c.patternCode}
              disabled={busy}
              onChange={(e) => save(c, { patternCode: e.target.value })}
              className="field w-auto text-sm"
            >
              {patterns
                .filter((p) => p.isActive || p.code === c.patternCode)
                .map((p) => (
                  <option key={p.code} value={p.code}>{p.name}</option>
                ))}
            </select>
            <button type="button" disabled={busy} onClick={() => save(c, { isActive: !c.isActive })} className="btn-quiet px-3 py-2 text-sm">
              {c.isActive ? "Switch off" : "Switch on"}
            </button>
          </li>
        ))}
      </ul>
      <div>
        <label htmlFor="county-name" className="label">Add a county to the pattern shown</label>
        <div className="flex flex-wrap gap-2">
          <input id="county-name" value={name} maxLength={MAX_NAME} placeholder="e.g. Shropshire" onChange={(e) => setName(e.target.value)} className="field min-w-0 flex-1" />
          <button
            type="button"
            disabled={busy || !name.trim()}
            onClick={() => send({ action: "addCounty", name, patternCode: currentPattern }, () => setName(""))}
            className="btn-primary px-3 py-2 text-sm"
          >
            Add
          </button>
        </div>
      </div>
      {error && <p className="text-sm text-poor" role="alert">{error}</p>}
    </section>
  );
}
